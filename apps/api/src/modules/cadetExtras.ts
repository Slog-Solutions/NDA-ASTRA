import express, { Router } from "express";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, conflict, forbidden, HttpError, notFound, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { sha256 } from "../security/crypto.js";
import { assertCadetInScope } from "../policies/cadetScope.js";
import { redeemAccessKey, unlocked } from "./resultAccess.js";
import { generateTemporaryPassword, hashPassword } from "../security/password.js";

// ───────────────────────── Photos ─────────────────────────
export const cadetMediaRouter = Router();
const photoDir = () => path.resolve(env.STORAGE_DIR, "photos");

function sniff(buf: Buffer): { ext: "jpg" | "png"; mime: string } | null {
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  return null;
}

cadetMediaRouter.post(
  "/:id/photo",
  requirePermission("cadet.update"),
  express.raw({ type: ["image/jpeg", "image/png"], limit: "2mb" }),
  asyncHandler(async (req, res) => {
    const body = req.body as Buffer;
    if (!Buffer.isBuffer(body) || body.length === 0) throw badRequest("Send the image as the raw request body with Content-Type image/jpeg or image/png (max 2 MB)");
    const kind = sniff(body); // never trust the declared type: check magic bytes
    if (!kind) throw badRequest("File content is not a valid JPEG or PNG image");
    await fs.mkdir(photoDir(), { recursive: true });
    const name = `${crypto.randomUUID()}.${kind.ext}`; // server-generated name: no path traversal possible
    await fs.writeFile(path.join(photoDir(), name), body, { mode: 0o640 });
    const rec = await prisma.$transaction(async (tx) => {
      const cadet = await tx.cadet.findUnique({ where: { id: req.params.id! } });
      if (!cadet) throw notFound("Cadet not found");
      await tx.cadetPhoto.updateMany({ where: { cadetId: cadet.id, isCurrent: true }, data: { isCurrent: false } }); // old photos kept
      const p = await tx.cadetPhoto.create({ data: { cadetId: cadet.id, filePath: name, mimeType: kind.mime, sizeBytes: body.length, sha256: sha256(body), uploadedById: req.auth!.userId } });
      await audit(req, { action: "cadet.photo_updated", entityType: "Cadet", entityId: cadet.id, after: { photoId: p.id, sha256: p.sha256 } }, tx);
      return p;
    });
    res.status(201).json({ id: rec.id, sha256: rec.sha256 });
  }),
);

cadetMediaRouter.get(
  "/:id/photo",
  requirePermission("cadet.read"),
  asyncHandler(async (req, res) => {
    await assertCadetInScope(req.auth!, req.params.id!);
    const p = await prisma.cadetPhoto.findFirst({ where: { cadetId: req.params.id!, isCurrent: true } });
    if (!p) throw notFound("No photograph on record");
    const data = await fs.readFile(path.join(photoDir(), path.basename(p.filePath)));
    res.setHeader("Content-Type", p.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.send(data);
  }),
);

// ───────────────────────── Bulk import ─────────────────────────
export const cadetImportRouter = Router();

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = "", inQ = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (inQ) {
      if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some((c) => c.trim() !== "")) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

const rowSchema = z.object({
  academyNumber: z.string().trim().min(1).max(30),
  fullName: z.string().trim().min(1).max(160),
  fullNameHindi: z.string().trim().max(160).optional().or(z.literal("")),
  fatherName: z.string().trim().max(160).optional().or(z.literal("")),
  dateOfBirth: z.string().trim().optional().or(z.literal("")),
  dateOfReporting: z.string().trim().optional().or(z.literal("")),
  squadronCode: z.string().trim().optional().or(z.literal("")),
  courseCode: z.string().trim().optional().or(z.literal("")),
  state: z.string().trim().max(80).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().or(z.literal("")),
  hindiStudied: z.string().trim().optional().or(z.literal("")),
  schoolName: z.string().trim().max(200).optional().or(z.literal("")),
});
const HEADERS = Object.keys(rowSchema.shape);
const importBody = z.object({ csv: z.string().min(1).max(2_000_000) });

async function validateImport(csv: string) {
  const table = parseCsv(csv);
  if (table.length < 2) throw badRequest("CSV needs a header row and at least one data row");
  const header = table[0]!.map((h) => h.trim());
  const missing = ["academyNumber", "fullName"].filter((h) => !header.includes(h));
  if (missing.length) throw badRequest(`Missing required columns: ${missing.join(", ")}. Expected columns: ${HEADERS.join(", ")}`);
  const [sq, co] = await Promise.all([prisma.squadron.findMany(), prisma.academyCourse.findMany()]);
  const sqMap = new Map(sq.map((x) => [x.code, x.id])), coMap = new Map(co.map((x) => [x.code, x.id]));
  const existing = new Set((await prisma.cadet.findMany({ where: { academyNumber: { in: table.slice(1).map((r) => (r[header.indexOf("academyNumber")] ?? "").trim()) } }, select: { academyNumber: true } })).map((c) => c.academyNumber));
  const seen = new Set<string>();
  const out = table.slice(1).map((r, i) => {
    const raw: Record<string, string> = {};
    header.forEach((h, k) => { if (HEADERS.includes(h)) raw[h] = (r[k] ?? "").trim(); });
    const errors: string[] = [];
    const p = rowSchema.safeParse(raw);
    if (!p.success) p.error.issues.forEach((x) => errors.push(`${x.path.join(".")}: ${x.message}`));
    const d = p.success ? p.data : (raw as z.infer<typeof rowSchema>);
    if (d.academyNumber) {
      if (existing.has(d.academyNumber)) errors.push("academyNumber already exists in the registry (existing records are never overwritten)");
      if (seen.has(d.academyNumber)) errors.push("duplicate academyNumber within this file");
      seen.add(d.academyNumber);
    }
    for (const f of ["dateOfBirth", "dateOfReporting"] as const) if (d[f] && Number.isNaN(Date.parse(d[f]!))) errors.push(`${f}: use YYYY-MM-DD`);
    if (d.squadronCode && !sqMap.has(d.squadronCode)) errors.push(`squadronCode "${d.squadronCode}" not found`);
    if (d.courseCode && !coMap.has(d.courseCode)) errors.push(`courseCode "${d.courseCode}" not found`);
    if (d.hindiStudied && !/^(yes|no|true|false)$/i.test(d.hindiStudied)) errors.push("hindiStudied: yes/no");
    return { line: i + 2, data: d, errors };
  });
  return { rows: out, sqMap, coMap };
}

cadetImportRouter.post(
  "/import/preview",
  requirePermission("cadet.import"),
  asyncHandler(async (req, res) => {
    const { csv } = parse(importBody, req.body);
    const v = await validateImport(csv);
    const errorCount = v.rows.filter((r) => r.errors.length).length;
    res.json({ rows: v.rows, total: v.rows.length, errorCount, validCount: v.rows.length - errorCount, canCommit: errorCount === 0, expectedColumns: HEADERS });
  }),
);

/** Re-validates server-side (the preview is advisory) and writes everything in ONE transaction or nothing. */
cadetImportRouter.post(
  "/import/commit",
  requirePermission("cadet.import"),
  asyncHandler(async (req, res) => {
    const { csv } = parse(importBody, req.body);
    const v = await validateImport(csv);
    const bad = v.rows.filter((r) => r.errors.length);
    if (bad.length) throw new HttpError(422, "IMPORT_INVALID", `${bad.length} row(s) have errors; nothing was imported`, bad.map((b) => ({ line: b.line, errors: b.errors })));
    const created = await prisma.$transaction(async (tx) => {
      for (const { data: d } of v.rows) {
        const c = await tx.cadet.create({ data: { academyNumber: d.academyNumber, fullName: d.fullName, fullNameHindi: d.fullNameHindi || null, fatherName: d.fatherName || null, dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth) : null, dateOfReporting: d.dateOfReporting ? new Date(d.dateOfReporting) : null, squadronId: d.squadronCode ? v.sqMap.get(d.squadronCode) : null, courseId: d.courseCode ? v.coMap.get(d.courseCode) : null } });
        if (d.state || d.country || d.hindiStudied) await tx.cadetPersonalDetail.create({ data: { cadetId: c.id, state: d.state || null, country: d.country || undefined, hindiStudied: d.hindiStudied ? /^(yes|true)$/i.test(d.hindiStudied) : null } });
        if (d.schoolName) await tx.cadetSchoolHistory.create({ data: { cadetId: c.id, schoolName: d.schoolName } });
        await tx.cadetStatusHistory.create({ data: { cadetId: c.id, toStatus: "ACTIVE", reason: "Bulk import", recordedById: req.auth!.userId } });
      }
      await audit(req, { action: "cadet.bulk_imported", entityType: "Cadet", after: { count: v.rows.length, academyNumbers: v.rows.map((r) => r.data.academyNumber) } }, tx);
      return v.rows.length;
    });
    res.status(201).json({ imported: created });
  }),
);

// ───────────────────────── Cadet result portal ─────────────────────────
export const portalRouter = Router();

portalRouter.use((req, _res, next) => (req.auth?.roles.includes("CADET") ? next() : next(forbidden("The result portal is for cadet accounts only"))));

const ownCadet = async (userId: string) => {
  const cadet = await prisma.cadet.findUnique({ where: { userId }, select: { id: true, academyNumber: true, fullName: true, fullNameHindi: true, status: true, squadron: { select: { name: true } }, course: { select: { name: true } }, allocations: { where: { toDate: null }, select: { classGroup: { select: { code: true, name: true } } }, take: 1 } } });
  if (!cadet) throw notFound("No cadet record is linked to this account");
  return cadet;
};

/** Own profile only: identity fields the cadet may see, never Aadhaar, family or contact data. */
portalRouter.get(
  "/profile",
  asyncHandler(async (req, res) => {
    const { allocations, squadron, course, ...c } = await ownCadet(req.auth!.userId);
    res.json({ ...c, squadron: squadron?.name ?? null, course: course?.name ?? null, currentClass: allocations[0]?.classGroup ?? null, resultsUnlocked: await unlocked(req.auth!.sessionId) });
  }),
);

/** Verify the result access key issued by the Result Admin (single-use legacy, time-limited reusable or permanent); results stay locked until this succeeds. */
portalRouter.post(
  "/redeem",
  asyncHandler(async (req, res) => {
    const { key } = parse(z.object({ key: z.string().trim().min(6).max(40) }), req.body);
    const c = await ownCadet(req.auth!.userId);
    const k = await redeemAccessKey({ cadetId: c.id, academyNumber: c.academyNumber, userId: req.auth!.userId, sessionId: req.auth!.sessionId, ip: req.ip, key });
    await audit(req, { action: "result_access.verified", entityType: "ResultAccessCode", entityId: k.keyId, after: { cadetId: c.id, mode: k.mode } }); // never the key itself
    res.json({ ok: true });
  }),
);

/** A cadet sees ONLY their own PUBLISHED results (withheld results were never published). */
portalRouter.get(
  "/results",
  asyncHandler(async (req, res) => {
    if (!(await unlocked(req.auth!.sessionId))) throw new HttpError(403, "ACCESS_KEY_REQUIRED", "Enter the result access key issued to you to view results");
    const cadet = await prisma.cadet.findUnique({ where: { userId: req.auth!.userId }, select: { id: true, academyNumber: true, fullName: true } });
    if (!cadet) throw notFound("No cadet record is linked to this account");
    const versions = await prisma.resultPublicationVersion.findMany({ where: { cadetId: cadet.id }, include: { publication: { include: { run: { select: { scopeLabel: true, state: true, version: true } } } } }, orderBy: { createdAt: "desc" } });
    const runIds = versions.map((v) => v.publication.runId);
    const sems = await prisma.semesterResult.findMany({ where: { cadetId: cadet.id, runId: { in: runIds } } }); // only runs that were actually published for this cadet
    const cums = await prisma.cumulativeResult.findMany({ where: { cadetId: cadet.id, runId: { in: runIds } } });
    const semBy = new Map(sems.map((x) => [x.runId, x]));
    const cumBy = new Map(cums.map((x) => [x.runId, x]));
    const dec = (v: unknown) => (v === null || v === undefined ? null : Number(v));
    const results = versions.map((v) => {
      const payload = v.payload as { sgpa?: number | null; cgpa?: number | null; incomplete?: boolean };
      // Payloads published before SGPA was snapshotted fall back to the stored SemesterResult of the SAME run.
      // A missing value stays null (never zero, never CGPA).
      const sgpa = payload.sgpa !== undefined ? payload.sgpa : dec(semBy.get(v.publication.runId)?.sgpa);
      const cgpa = payload.cgpa !== undefined ? payload.cgpa : dec(cumBy.get(v.publication.runId)?.cgpa);
      const incomplete = payload.incomplete ?? semBy.get(v.publication.runId)?.incomplete ?? false;
      return { examination: v.publication.run.scopeLabel, publishedAt: v.publication.publishedAt, version: v.publication.version, current: v.publication.run.state === "PUBLISHED", superseded: v.publication.run.state === "SUPERSEDED", ...(v.payload as object), sgpa, cgpa, incomplete };
    });
    // Overall CGPA = the CGPA of the most recently published, still-current result that has one.
    const latest = results.find((r) => r.current && r.cgpa !== null) ?? null; // versions are ordered newest first
    res.json({ cadet, results, cgpa: latest ? latest.cgpa : null });
  }),
);

/**
 * Cadet portal activation. The existing Cadet record is the identity: activation links a restricted CADET account
 * (unusable random password, never derived from DOB) so the cadet can sign in with Academy Number + DOB. No duplicate cadets.
 */
export const portalAdminRouter = Router();

type Why = "NO_DOB" | "NOT_ACTIVE_CADET" | null;
const unavailableReason = (c: { dateOfBirth: Date | null; status: string }): Why => (!c.dateOfBirth ? "NO_DOB" : c.status !== "ACTIVE" ? "NOT_ACTIVE_CADET" : null);
const WHY_TEXT: Record<string, string> = { NO_DOB: "No date of birth is recorded for this cadet, so the Academy Number + DOB sign-in cannot be verified. Add the DOB in the Cadet Registry first.", NOT_ACTIVE_CADET: "Only cadets with ACTIVE status can be given portal access." };

async function activateCadet(req: import("express").Request, cadetId: string): Promise<{ state: "ACTIVATED" | "REACTIVATED" | "ALREADY_ACTIVE" | "REFUSED"; reason?: string }> {
  return prisma.$transaction(async (tx) => {
    const cadet = await tx.cadet.findUnique({ where: { id: cadetId }, include: { user: true } });
    if (!cadet) throw notFound("Cadet not found");
    const why = unavailableReason(cadet);
    if (why) return { state: "REFUSED" as const, reason: WHY_TEXT[why] };
    if (cadet.user) {
      if (cadet.user.status === "DISABLED") {
        await tx.user.update({ where: { id: cadet.user.id }, data: { status: "ACTIVE" } });
        await audit(req, { action: "cadet.portal_reactivated", entityType: "Cadet", entityId: cadet.id }, tx);
        return { state: "REACTIVATED" as const };
      }
      return { state: "ALREADY_ACTIVE" as const };
    }
    const role = await tx.role.findUniqueOrThrow({ where: { code: "CADET" } });
    const u = await tx.user.create({ data: { username: cadet.academyNumber.toLowerCase(), displayName: cadet.fullName, passwordHash: await hashPassword(generateTemporaryPassword()), mustChangePassword: false, status: "ACTIVE", roleAssignments: { create: [{ roleId: role.id, createdById: req.auth!.userId }] } } });
    await tx.cadet.update({ where: { id: cadet.id }, data: { userId: u.id } });
    await audit(req, { action: "cadet.portal_account_created", entityType: "Cadet", entityId: cadet.id, after: { username: u.username } }, tx);
    return { state: "ACTIVATED" as const };
  });
}

portalAdminRouter.post(
  "/:id/portal-account",
  requirePermission("cadet.portal_manage"),
  asyncHandler(async (req, res) => {
    const r = await activateCadet(req, req.params.id!);
    if (r.state === "REFUSED") throw new HttpError(422, "PORTAL_UNAVAILABLE", r.reason!);
    if (r.state === "ALREADY_ACTIVE") throw conflict("Cadet already has portal access");
    const c = await prisma.cadet.findUniqueOrThrow({ where: { id: req.params.id! }, select: { academyNumber: true } });
    res.status(201).json({ username: c.academyNumber.toLowerCase(), signIn: "Academy Number + date of birth at the Cadet portal" });
  }),
);

portalAdminRouter.post(
  "/portal/activate",
  requirePermission("cadet.portal_manage"),
  asyncHandler(async (req, res) => {
    const { cadetIds } = parse(z.object({ cadetIds: z.array(z.string().min(1)).min(1).max(500) }), req.body);
    const results = [];
    for (const id of [...new Set(cadetIds)]) {
      try { results.push({ cadetId: id, ...(await activateCadet(req, id)) }); } catch (e) { results.push({ cadetId: id, state: "REFUSED", reason: (e as Error).message }); }
    }
    res.json({ results, activated: results.filter((r) => r.state === "ACTIVATED" || r.state === "REACTIVATED").length });
  }),
);

portalAdminRouter.post(
  "/portal/deactivate",
  requirePermission("cadet.portal_manage"),
  asyncHandler(async (req, res) => {
    const { cadetIds, reason } = parse(z.object({ cadetIds: z.array(z.string().min(1)).min(1).max(500), reason: z.string().trim().min(3).max(300) }), req.body);
    let n = 0;
    await prisma.$transaction(async (tx) => {
      const cadets = await tx.cadet.findMany({ where: { id: { in: cadetIds }, userId: { not: null } }, select: { id: true, userId: true } });
      for (const c of cadets) {
        await tx.user.update({ where: { id: c.userId! }, data: { status: "DISABLED" } });
        await tx.session.updateMany({ where: { userId: c.userId!, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: "portal_deactivated" } });
        await audit(req, { action: "cadet.portal_deactivated", entityType: "Cadet", entityId: c.id, reason }, tx);
        n++;
      }
    });
    res.json({ deactivated: n });
  }),
);

/** Activation status for the registry (paged, searchable) with a plain-language reason when access is unavailable. */
portalAdminRouter.get(
  "/portal/status",
  requirePermission("cadet.portal_manage"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ q: z.string().max(80).optional(), state: z.enum(["ACTIVE", "DISABLED", "NOT_ACTIVATED"]).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(200).default(50) }), req.query);
    const where: any = { AND: [q.q ? { OR: [{ fullName: { contains: q.q, mode: "insensitive" } }, { academyNumber: { contains: q.q, mode: "insensitive" } }] } : {}, q.state === "NOT_ACTIVATED" ? { userId: null } : q.state === "ACTIVE" ? { user: { status: { not: "DISABLED" } } } : q.state === "DISABLED" ? { user: { status: "DISABLED" } } : {}] };
    const [rows, total] = await Promise.all([
      prisma.cadet.findMany({ where, orderBy: { academyNumber: "asc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, select: { id: true, academyNumber: true, fullName: true, status: true, dateOfBirth: true, user: { select: { status: true, lastLoginAt: true } } } }),
      prisma.cadet.count({ where }),
    ]);
    res.json({ total, page: q.page, pageSize: q.pageSize, items: rows.map((c) => { const why = unavailableReason(c); return { cadetId: c.id, academyNumber: c.academyNumber, fullName: c.fullName, cadetStatus: c.status, state: !c.user ? "NOT_ACTIVATED" : c.user.status === "DISABLED" ? "DISABLED" : "ACTIVE", lastLoginAt: c.user?.lastLoginAt ?? null, canActivate: !why, unavailableReason: why ? WHY_TEXT[why] : null }; }) });
  }),
);

portalAdminRouter.get(
  "/portal/history/:id",
  requirePermission("cadet.portal_manage"),
  asyncHandler(async (req, res) => {
    const items = await prisma.auditEvent.findMany({ where: { entityType: "Cadet", entityId: req.params.id!, action: { startsWith: "cadet.portal_" } }, orderBy: { at: "desc" }, take: 100, select: { id: true, at: true, action: true, actorUsername: true, reason: true } });
    res.json({ items });
  }),
);
