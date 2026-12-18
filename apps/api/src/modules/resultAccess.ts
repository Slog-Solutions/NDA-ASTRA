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
const hashKey = (raw: string) => sha256(`result-access:${normalise(raw)}`);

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

const issueBody = z.object({ cadetIds: z.array(z.string().min(1)).min(1).max(500), validDays: z.number().int().min(1).max(60).default(7) });

resultAccessRouter.post(
  "/keys",
  requirePermission("results.issue_access_code"),
  asyncHandler(async (req, res) => {
    const b = parse(issueBody, req.body);
    const ids = [...new Set(b.cadetIds)];
    const cadets = await prisma.cadet.findMany({ where: { id: { in: ids } }, select: { id: true, academyNumber: true, fullName: true } });
    if (cadets.length !== ids.length) throw badRequest("One or more cadets were not found");
    const expiresAt = new Date(Date.now() + b.validDays * 86_400_000);
    const issued = await prisma.$transaction(async (tx) => {
      const out: { cadetId: string; academyNumber: string; fullName: string; key: string; expiresAt: Date }[] = [];
      for (const c of cadets) {
        // Reissue: any earlier unused key of this cadet stops working.
        const replaced = await tx.resultAccessCode.updateMany({ where: { cadetId: c.id, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
        const key = generateAccessKey();
        const row = await tx.resultAccessCode.create({ data: { cadetId: c.id, codeHash: hashKey(key), issuedById: req.auth!.userId, expiresAt } });
        await audit(req, { action: "result_access.issued", entityType: "ResultAccessCode", entityId: row.id, after: { cadetId: c.id, expiresAt, replacedPrevious: replaced.count } }, tx);
        out.push({ cadetId: c.id, academyNumber: c.academyNumber, fullName: c.fullName, key, expiresAt });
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
    const q = parse(pageQuery.extend({ cadetId: z.string().optional(), status: z.enum(["ACTIVE", "REDEEMED", "REVOKED", "EXPIRED"]).optional() }), req.query);
    const rows = await prisma.resultAccessCode.findMany({ where: q.cadetId ? { cadetId: q.cadetId } : {}, orderBy: { issuedAt: "desc" }, take: 2000 });
    const cadets = await prisma.cadet.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.cadetId))] } }, select: { id: true, academyNumber: true, fullName: true } });
    const by = new Map(cadets.map((c) => [c.id, c]));
    const all = rows.map((r) => ({ id: r.id, cadetId: r.cadetId, academyNumber: by.get(r.cadetId)?.academyNumber ?? null, fullName: by.get(r.cadetId)?.fullName ?? null, issuedAt: r.issuedAt, expiresAt: r.expiresAt, usedAt: r.usedAt, revokedAt: r.revokedAt, status: statusOf(r) })).filter((r) => !q.status || r.status === q.status);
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
