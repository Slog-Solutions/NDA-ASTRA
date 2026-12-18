import { Router } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, HttpError, notFound, pageQuery, paged, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { sha256 } from "../security/crypto.js";
import { withIst } from "../utils/time.js";

/**
 * Result access keys, hashed at rest, issued out of band by a Result Admin. A cadet signs in with Academy Number + DOB, then must
 * present a key before any published result is disclosed. Plaintext is shown once, at issue. Three explicit lifecycle modes:
 *  - SINGLE_USE (legacy): consumed by the first successful verification; expiry required.
 *  - REUSABLE: repeatable until a required expiry timestamp.
 *  - PERMANENT: repeatable, no expiry, valid until revoked or replaced. Belongs to the cadet (not to one publication).
 * A valid key only unlocks the signed-in cadet's session; WHAT is shown is still limited to that cadet's own published,
 * non-withheld publication snapshots.
 */
export type KeyMode = "SINGLE_USE" | "REUSABLE" | "PERMANENT";
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no look-alikes (I, L, O, 0, 1)
const KEY_LENGTH = 12;
const normalise = (raw: string) => raw.replace(/[\s-]+/g, "").toUpperCase();
export const hashKey = (raw: string) => sha256(`result-access:${normalise(raw)}`);

export function generateAccessKey(): string {
  const bytes = crypto.randomBytes(KEY_LENGTH);
  let out = "";
  for (let i = 0; i < KEY_LENGTH; i++) out += ALPHABET[bytes[i]! % ALPHABET.length];
  return out.match(/.{4}/g)!.join("-");
}

type KeyLike = { mode: string; usedAt: Date | null; revokedAt: Date | null; expiresAt: Date | null };
const isExpired = (c: { expiresAt: Date | null }, now = new Date()) => !!c.expiresAt && c.expiresAt <= now;
/** A key that can still unlock a session (used for status and for the per-request session re-check). */
export const isKeyUsable = (c: KeyLike, now = new Date()) => !c.revokedAt && !isExpired(c, now) && !(c.mode === "SINGLE_USE" && c.usedAt);
const statusOf = (c: KeyLike) => (c.revokedAt ? "REVOKED" : c.mode === "SINGLE_USE" && c.usedAt ? "REDEEMED" : isExpired(c) ? "EXPIRED" : "ACTIVE");

// ───────────────────────── Staff: issue / list / revoke ─────────────────────────
export const resultAccessRouter = Router();

const issueBody = z.object({
  cadetIds: z.array(z.string().min(1)).max(500).optional(),
  /** Entire publication scope: every cadet in the current publication of this run. */
  runId: z.string().min(1).optional(),
  /** Every cadet that holds a published result anywhere (cadet-scoped credentials). */
  allEligible: z.boolean().optional(),
  /** Omitted: PERMANENT when no validDays is given, legacy SINGLE_USE when validDays is given. */
  mode: z.enum(["SINGLE_USE", "REUSABLE", "PERMANENT"]).optional(),
  validDays: z.number().int().min(1).max(3650).optional(),
  /** Replace an existing active key. Without this flag cadets who already hold an active key are skipped. */
  replaceExisting: z.boolean().optional(),
  reason: z.string().trim().min(5).max(300).optional(),
}).refine((b) => (b.cadetIds?.length ?? 0) > 0 || !!b.runId || b.allEligible, { message: "Choose cadets, a published result scope, or all eligible cadets" });

/** Cadets that hold a row in the latest publication of a PUBLISHED run (withheld/unpublished cadets are never in it). */
async function eligibleForRun(runId: string): Promise<{ cadetId: string }[]> {
  const run = await prisma.resultCompilationRun.findUnique({ where: { id: runId }, select: { state: true } });
  if (!run || run.state !== "PUBLISHED") return [];
  const pub = await prisma.resultPublication.findFirst({ where: { runId }, orderBy: { version: "desc" }, select: { id: true } });
  if (!pub) return [];
  return prisma.resultPublicationVersion.findMany({ where: { publicationId: pub.id }, select: { cadetId: true } });
}

/** Published result scopes a key can be issued for. */
resultAccessRouter.get(
  "/publications",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (_req, res) => {
    const runs = await prisma.resultCompilationRun.findMany({ where: { state: "PUBLISHED" }, orderBy: { startedAt: "desc" }, take: 200, select: { id: true, scopeLabel: true, version: true, classGroupId: true, semesterId: true } });
    const classes = await prisma.classGroup.findMany({ where: { id: { in: runs.map((r) => r.classGroupId).filter((x): x is string => !!x) } }, select: { id: true, code: true, name: true, course: { select: { code: true, name: true } } } });
    const sems = await prisma.semester.findMany({ where: { id: { in: runs.map((r) => r.semesterId).filter((x): x is string => !!x) } }, select: { id: true, label: true } });
    const out = [];
    for (const r of runs) {
      const pub = await prisma.resultPublication.findFirst({ where: { runId: r.id }, orderBy: { version: "desc" }, select: { id: true, publishedAt: true } });
      if (!pub) continue;
      const cls = classes.find((c) => c.id === r.classGroupId);
      out.push({ runId: r.id, scopeLabel: r.scopeLabel, version: r.version, publishedAt: pub.publishedAt, class: cls ? { code: cls.code, name: cls.name } : null, course: cls?.course ?? null, semester: sems.find((x) => x.id === r.semesterId)?.label ?? null, cadetCount: await prisma.resultPublicationVersion.count({ where: { publicationId: pub.id } }) });
    }
    res.json({ items: out });
  }),
);

/** Eligible cadets of a published scope with their key and portal-activation state (never key material). */
resultAccessRouter.get(
  "/eligible",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ runId: z.string().min(1), q: z.string().max(80).optional() }), req.query);
    const ids = (await eligibleForRun(q.runId)).map((e) => e.cadetId);
    const cadets = await prisma.cadet.findMany({
      where: { id: { in: ids }, ...(q.q ? { OR: [{ fullName: { contains: q.q, mode: "insensitive" } }, { academyNumber: { contains: q.q, mode: "insensitive" } }] } : {}) },
      select: { id: true, academyNumber: true, fullName: true, userId: true },
      orderBy: { academyNumber: "asc" },
    });
    const codes = await prisma.resultAccessCode.findMany({ where: { cadetId: { in: cadets.map((c) => c.id) } }, orderBy: { issuedAt: "desc" } });
    // the cadet's ACTIVE key if one exists, otherwise the most recent key
    const latest = new Map<string, (typeof codes)[number]>();
    for (const c of codes) { const cur = latest.get(c.cadetId); if (!cur || (statusOf(cur) !== "ACTIVE" && statusOf(c) === "ACTIVE")) latest.set(c.cadetId, c); }
    res.json({ items: cadets.map((c) => { const k = latest.get(c.id); return { cadetId: c.id, academyNumber: c.academyNumber, fullName: c.fullName, portalActive: !!c.userId, keyStatus: k ? statusOf(k) : "NONE", keyMode: k?.mode ?? null, keyExpiresAt: k?.expiresAt ?? null, keyLastVerifiedAt: k?.lastVerifiedAt ?? null }; }) });
  }),
);

resultAccessRouter.post(
  "/keys",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (req, res) => {
    const b = parse(issueBody, req.body);
    const mode: KeyMode = b.mode ?? (b.validDays ? "SINGLE_USE" : "PERMANENT");
    if (mode === "PERMANENT" && b.validDays) throw new HttpError(422, "INVALID_KEY_POLICY", "A permanent key has no expiry; remove validDays or choose Reusable (time-limited)");
    if (mode === "REUSABLE" && !b.validDays) throw new HttpError(422, "INVALID_KEY_POLICY", "A time-limited reusable key needs validDays");
    if (mode === "SINGLE_USE" && (b.validDays ?? 7) > 60) throw new HttpError(422, "INVALID_KEY_POLICY", "Single-use keys are valid for at most 60 days");
    if (b.replaceExisting && !b.reason) throw new HttpError(422, "REASON_REQUIRED", "Replacing existing keys needs a recorded reason (at least 5 characters)");
    const days = mode === "PERMANENT" ? null : (b.validDays ?? 7);

    let ids = [...new Set(b.cadetIds ?? [])];
    const eligible = new Set(b.runId ? (await eligibleForRun(b.runId)).map((e) => e.cadetId) : []);
    if (b.runId && ids.length === 0) ids = [...eligible];
    if (b.allEligible && ids.length === 0) {
      const rows = await prisma.resultPublicationVersion.findMany({ where: { publication: { run: { state: "PUBLISHED" } } }, select: { cadetId: true }, distinct: ["cadetId"] });
      ids = rows.map((r) => r.cadetId);
    }
    if (b.runId) {
      const bad = ids.filter((i) => !eligible.has(i));
      if (bad.length) throw new HttpError(422, "NOT_ELIGIBLE", "Keys can only be issued for cadets whose result is published in the selected scope (withheld or unpublished results are excluded)", { cadetIds: bad });
    } else {
      // Without a scope, every cadet must hold a published result somewhere.
      const have = new Set((await prisma.resultPublicationVersion.findMany({ where: { cadetId: { in: ids }, publication: { run: { state: "PUBLISHED" } } }, select: { cadetId: true } })).map((r) => r.cadetId));
      const bad = ids.filter((i) => !have.has(i));
      if (bad.length) throw new HttpError(422, "NOT_ELIGIBLE", "Keys can only be issued for cadets whose result is published (withheld or unpublished results are excluded)", { cadetIds: bad });
    }
    if (ids.length === 0) throw badRequest("No eligible cadets");
    if (ids.length > 500) throw badRequest("At most 500 keys can be issued in one request");
    const cadets = await prisma.cadet.findMany({ where: { id: { in: ids } }, select: { id: true, academyNumber: true, fullName: true, userId: true } });
    if (cadets.length !== ids.length) throw badRequest("One or more cadets were not found");
    const expiresAt = days ? new Date(Date.now() + days * 86_400_000) : null;

    const issued: { cadetId: string; academyNumber: string; fullName: string; key: string; mode: KeyMode; expiresAt: Date | null; portalActive: boolean; replaced: boolean }[] = [];
    const skipped: { cadetId: string; academyNumber: string; fullName: string; reason: string }[] = [];
    const failed: { cadetId: string; academyNumber: string; reason: string }[] = [];
    for (const c of cadets) {
      try {
        // One transaction per cadet, serialised by an advisory lock: concurrent issue/replace for the same cadet cannot create two active keys.
        const row = await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`result-access:${c.id}`}))`;
          const now = new Date();
          const active = (await tx.resultAccessCode.findMany({ where: { cadetId: c.id, revokedAt: null } })).filter((k) => isKeyUsable(k, now));
          if (active.length > 0 && !b.replaceExisting) return null;
          const key = generateAccessKey();
          const created = await tx.resultAccessCode.create({ data: { cadetId: c.id, codeHash: hashKey(key), issuedById: req.auth!.userId, mode, expiresAt } });
          for (const old of active) await tx.resultAccessCode.update({ where: { id: old.id }, data: { revokedAt: now, revokedById: req.auth!.userId, revokedReason: `Replaced: ${b.reason}`, supersededById: created.id } });
          await audit(req, { action: active.length ? "result_access.replaced" : "result_access.issued", entityType: "ResultAccessCode", entityId: created.id, after: { cadetId: c.id, mode, expiresAt, replacedKeyIds: active.map((k) => k.id), runId: b.runId ?? null }, reason: b.reason }, tx);
          return { created, key, replaced: active.length > 0 };
        });
        if (!row) skipped.push({ cadetId: c.id, academyNumber: c.academyNumber, fullName: c.fullName, reason: "Already holds an active key (not replaced; use an explicit, confirmed replacement)" });
        else issued.push({ cadetId: c.id, academyNumber: c.academyNumber, fullName: c.fullName, key: row.key, mode, expiresAt, portalActive: !!c.userId, replaced: row.replaced });
      } catch (e) { failed.push({ cadetId: c.id, academyNumber: c.academyNumber, reason: e instanceof Error ? e.message : "Issuance failed" }); }
    }
    // the only time plaintext keys leave the server
    res.status(201).json({ issued, skipped, failed, counts: { created: issued.filter((i) => !i.replaced).length, replaced: issued.filter((i) => i.replaced).length, skipped: skipped.length, failed: failed.length } });
  }),
);

resultAccessRouter.get(
  "/keys",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ cadetId: z.string().optional(), q: z.string().max(80).optional(), status: z.enum(["ACTIVE", "REDEEMED", "REVOKED", "EXPIRED"]).optional(), mode: z.enum(["SINGLE_USE", "REUSABLE", "PERMANENT"]).optional() }), req.query);
    const rows = await prisma.resultAccessCode.findMany({ where: { ...(q.cadetId ? { cadetId: q.cadetId } : {}), ...(q.mode ? { mode: q.mode } : {}) }, orderBy: { issuedAt: "desc" }, take: 2000 });
    const cadets = await prisma.cadet.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.cadetId))] } }, select: { id: true, academyNumber: true, fullName: true } });
    const by = new Map(cadets.map((c) => [c.id, c]));
    const people = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.flatMap((r) => [r.issuedById, r.revokedById]).filter((x): x is string => !!x))] } }, select: { id: true, username: true } });
    const who = new Map(people.map((u) => [u.id, u.username]));
    const needle = q.q?.toLowerCase();
    const all = rows.map((r) => withIst({ id: r.id, mode: r.mode, issuedBy: who.get(r.issuedById) ?? null, cadetId: r.cadetId, academyNumber: by.get(r.cadetId)?.academyNumber ?? null, fullName: by.get(r.cadetId)?.fullName ?? null, issuedAt: r.issuedAt, expiresAt: r.expiresAt, usedAt: r.usedAt, lastVerifiedAt: r.lastVerifiedAt, useCount: r.useCount, revokedAt: r.revokedAt, revokedBy: r.revokedById ? who.get(r.revokedById) ?? null : null, revokedReason: r.revokedReason, replacedByKeyId: r.supersededById, status: statusOf(r) }, ["issuedAt", "expiresAt", "usedAt", "lastVerifiedAt", "revokedAt"])).filter((r) => !q.status || r.status === q.status).filter((r) => !needle || `${r.academyNumber} ${r.fullName}`.toLowerCase().includes(needle));
    res.json(paged(all.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), all.length, q.page, q.pageSize));
  }),
);

resultAccessRouter.post(
  "/keys/:id/revoke",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(300).optional() }), req.body ?? {});
    const row = await prisma.resultAccessCode.findUnique({ where: { id: req.params.id! } });
    if (!row) throw notFound("Access key not found");
    // a reusable key stays revocable after successful use; only a consumed single-use key (nothing left to withdraw) or an already revoked key is refused
    if (row.revokedAt || (row.mode === "SINGLE_USE" && row.usedAt)) throw new HttpError(409, "KEY_NOT_ACTIVE", `This key is already ${row.revokedAt ? "revoked" : "redeemed"}`);
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`result-access:${row.cadetId}`}))`;
      const r = await tx.resultAccessCode.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: new Date(), revokedById: req.auth!.userId, revokedReason: reason ?? null } });
      if (r.count !== 1) throw new HttpError(409, "KEY_NOT_ACTIVE", "This key is already revoked");
      await audit(req, { action: "result_access.revoked", entityType: "ResultAccessCode", entityId: row.id, before: { cadetId: row.cadetId, mode: row.mode }, reason }, tx);
    });
    res.json({ ok: true });
  }),
);

// ───────────────────────── Cadet: redeem ─────────────────────────
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60_000;

export async function redeemAccessKey(opts: { cadetId: string; academyNumber: string; userId: string; sessionId: string; ip: string | undefined; key: string }): Promise<{ keyId: string; mode: string }> {
  const ipHash = sha256(`ip:${opts.ip ?? "?"}`);
  const acadHash = sha256(`acad:${opts.academyNumber.toUpperCase()}`);
  const since = new Date(Date.now() - WINDOW_MS);
  const fails = await prisma.resultAccessAttempt.count({ where: { OR: [{ ipHash }, { academyNumberHash: acadHash }], outcome: "FAIL", at: { gte: since } } });
  if (fails >= MAX_FAILS) throw new HttpError(429, "RATE_LIMITED", "Too many unsuccessful attempts. Please wait and try again, or contact the Examination Branch.");
  const now = new Date();
  const codeHash = hashKey(opts.key);
  const hit = await prisma.$transaction(async (tx) => {
    // The key must belong to THIS cadet (a key of another cadet never matches), be unrevoked and unexpired.
    const k = await tx.resultAccessCode.findFirst({ where: { codeHash, cadetId: opts.cadetId, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } });
    if (!k) return null;
    // SINGLE_USE: atomic consumption — only one concurrent verification can flip usedAt from null. Reusable modes: atomic counter.
    const r = await tx.resultAccessCode.updateMany({
      where: { id: k.id, revokedAt: null, ...(k.mode === "SINGLE_USE" ? { usedAt: null } : {}) },
      data: { lastVerifiedAt: now, useCount: { increment: 1 }, ...(k.usedAt === null ? { usedAt: now } : {}) },
    });
    if (r.count !== 1) return null;
    await tx.session.update({ where: { id: opts.sessionId }, data: { resultsUnlockedAt: now, resultsUnlockKeyId: k.id } });
    return { keyId: k.id, mode: k.mode };
  });
  await prisma.resultAccessAttempt.create({ data: { ipHash, academyNumberHash: acadHash, outcome: hit ? "OK" : "FAIL" } });
  if (!hit) throw new HttpError(400, "INVALID_ACCESS_KEY", "This access key is not valid. It may be wrong, already used, expired or withdrawn.");
  return hit;
}

/** Results are unlocked only while the key that unlocked this session is still valid (revocation / expiry take effect immediately). */
export const unlocked = async (sessionId: string) => {
  const s = await prisma.session.findUnique({ where: { id: sessionId }, select: { resultsUnlockedAt: true, resultsUnlockKeyId: true } });
  if (!s?.resultsUnlockedAt) return false;
  if (!s.resultsUnlockKeyId) return true; // sessions unlocked before key binding existed
  const k = await prisma.resultAccessCode.findUnique({ where: { id: s.resultsUnlockKeyId } });
  // a consumed single-use key legitimately stays valid for the session it unlocked; only revocation/expiry end it
  return !!k && !k.revokedAt && !(k.expiresAt && k.expiresAt <= new Date());
};
