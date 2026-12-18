import { Router } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, HttpError, notFound, pageQuery, paged, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { sha256 } from "../security/crypto.js";

/**
 * Result access keys: single-use, expiring, hashed-at-rest codes a Result Admin issues out of band. A cadet signs in with
 * Academy Number + DOB, then must redeem a key before any published result is disclosed. Plaintext is shown once, at issue.
 */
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

const statusOf = (c: { usedAt: Date | null; revokedAt: Date | null; expiresAt: Date }) =>
  c.revokedAt ? "REVOKED" : c.usedAt ? "REDEEMED" : c.expiresAt <= new Date() ? "EXPIRED" : "ACTIVE";

// ───────────────────────── Staff: issue / list / revoke ─────────────────────────
export const resultAccessRouter = Router();

const issueBody = z.object({
  cadetIds: z.array(z.string().min(1)).max(500).optional(),
  /** Entire publication scope: every cadet in the current publication of this run. */
  runId: z.string().min(1).optional(),
  validDays: z.number().int().min(1).max(60).default(7),
}).refine((b) => (b.cadetIds?.length ?? 0) > 0 || !!b.runId, { message: "Choose cadets or a published result scope" });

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
    const latest = new Map<string, (typeof codes)[number]>();
    for (const c of codes) if (!latest.has(c.cadetId)) latest.set(c.cadetId, c);
    res.json({ items: cadets.map((c) => ({ cadetId: c.id, academyNumber: c.academyNumber, fullName: c.fullName, portalActive: !!c.userId, keyStatus: latest.get(c.id) ? statusOf(latest.get(c.id)!) : "NONE", keyExpiresAt: latest.get(c.id)?.expiresAt ?? null })) });
  }),
);

resultAccessRouter.post(
  "/keys",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (req, res) => {
    const b = parse(issueBody, req.body);
    let ids = [...new Set(b.cadetIds ?? [])];
    const eligible = new Set(b.runId ? (await eligibleForRun(b.runId)).map((e) => e.cadetId) : []);
    if (b.runId && ids.length === 0) ids = [...eligible];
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
    const expiresAt = new Date(Date.now() + b.validDays * 86_400_000);
    const issued = await prisma.$transaction(async (tx) => {
      const out: { cadetId: string; academyNumber: string; fullName: string; key: string; expiresAt: Date; portalActive: boolean }[] = [];
      for (const c of cadets) {
        // Reissue: any earlier unused key of this cadet stops working.
        const replaced = await tx.resultAccessCode.updateMany({ where: { cadetId: c.id, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
        const key = generateAccessKey();
        const row = await tx.resultAccessCode.create({ data: { cadetId: c.id, codeHash: hashKey(key), issuedById: req.auth!.userId, expiresAt } });
        await audit(req, { action: "result_access.issued", entityType: "ResultAccessCode", entityId: row.id, after: { cadetId: c.id, expiresAt, replacedPrevious: replaced.count, runId: b.runId ?? null } }, tx);
        out.push({ cadetId: c.id, academyNumber: c.academyNumber, fullName: c.fullName, key, expiresAt, portalActive: !!c.userId });
      }
      return out;
    });
    res.status(201).json({ issued }); // the only time plaintext keys leave the server
  }),
);

resultAccessRouter.get(
  "/keys",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ cadetId: z.string().optional(), q: z.string().max(80).optional(), status: z.enum(["ACTIVE", "REDEEMED", "REVOKED", "EXPIRED"]).optional() }), req.query);
    const rows = await prisma.resultAccessCode.findMany({ where: q.cadetId ? { cadetId: q.cadetId } : {}, orderBy: { issuedAt: "desc" }, take: 2000 });
    const cadets = await prisma.cadet.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.cadetId))] } }, select: { id: true, academyNumber: true, fullName: true } });
    const by = new Map(cadets.map((c) => [c.id, c]));
    const issuers = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.issuedById))] } }, select: { id: true, username: true } });
    const who = new Map(issuers.map((u) => [u.id, u.username]));
    const needle = q.q?.toLowerCase();
    const all = rows.map((r) => ({ id: r.id, issuedBy: who.get(r.issuedById) ?? null, cadetId: r.cadetId, academyNumber: by.get(r.cadetId)?.academyNumber ?? null, fullName: by.get(r.cadetId)?.fullName ?? null, issuedAt: r.issuedAt, expiresAt: r.expiresAt, usedAt: r.usedAt, revokedAt: r.revokedAt, status: statusOf(r) })).filter((r) => !q.status || r.status === q.status).filter((r) => !needle || `${r.academyNumber} ${r.fullName}`.toLowerCase().includes(needle));
    res.json(paged(all.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), all.length, q.page, q.pageSize));
  }),
);

resultAccessRouter.post(
  "/keys/:id/revoke",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (req, res) => {
    const row = await prisma.resultAccessCode.findUnique({ where: { id: req.params.id! } });
    if (!row) throw notFound("Access key not found");
    if (row.usedAt || row.revokedAt) throw new HttpError(409, "KEY_NOT_ACTIVE", `This key is already ${row.usedAt ? "redeemed" : "revoked"}`);
    await prisma.$transaction(async (tx) => {
      await tx.resultAccessCode.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
      await audit(req, { action: "result_access.revoked", entityType: "ResultAccessCode", entityId: row.id, before: { cadetId: row.cadetId } }, tx);
    });
    res.json({ ok: true });
  }),
);

// ───────────────────────── Cadet: redeem ─────────────────────────
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60_000;

export async function redeemAccessKey(opts: { cadetId: string; academyNumber: string; userId: string; sessionId: string; ip: string | undefined; key: string }): Promise<void> {
  const ipHash = sha256(`ip:${opts.ip ?? "?"}`);
  const acadHash = sha256(`acad:${opts.academyNumber.toUpperCase()}`);
  const since = new Date(Date.now() - WINDOW_MS);
  const fails = await prisma.resultAccessAttempt.count({ where: { OR: [{ ipHash }, { academyNumberHash: acadHash }], outcome: "FAIL", at: { gte: since } } });
  if (fails >= MAX_FAILS) throw new HttpError(429, "RATE_LIMITED", "Too many unsuccessful attempts. Please wait and try again, or contact the Examination Branch.");
  const now = new Date();
  const hit = await prisma.$transaction(async (tx) => {
    // Atomic single use: only one concurrent redemption can flip usedAt from null.
    const r = await tx.resultAccessCode.updateMany({ where: { codeHash: hashKey(opts.key), cadetId: opts.cadetId, usedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
    if (r.count === 1) await tx.session.update({ where: { id: opts.sessionId }, data: { resultsUnlockedAt: now } });
    return r.count === 1;
  });
  await prisma.resultAccessAttempt.create({ data: { ipHash, academyNumberHash: acadHash, outcome: hit ? "OK" : "FAIL" } });
  if (!hit) throw new HttpError(400, "INVALID_ACCESS_KEY", "This access key is not valid. It may be wrong, already used, expired or withdrawn.");
}
