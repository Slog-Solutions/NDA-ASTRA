import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, forbidden, HttpError, notFound, pageQuery, paged, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { assertCadetInScope } from "../policies/cadetScope.js";
import { audit } from "../services/audit.js";

/**
 * Annexures: supporting documents attached to a cadet and/or a result run (moderation evidence, amendment evidence, …).
 * Local disk only; never cloud. The client never learns a filesystem path: files are addressed by annexure id and are
 * stored under a random server-generated name with no client-controlled extension.
 */
export const annexuresRouter = Router();

export const MAX_ANNEXURE_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  "application/pdf": { ext: "pdf", magic: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  "image/png": { ext: "png", magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/jpeg": { ext: "jpg", magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
};
const dir = () => path.resolve(env.STORAGE_DIR, "annexures");
const safe = (n: string) => path.join(dir(), path.basename(n)); // basename: defence in depth against traversal

const meta = z.object({
  title: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(60),
  cadetId: z.string().optional(),
  runId: z.string().optional(),
  /** upload a NEW VERSION of an existing annexure (same groupKey); omitted → a new annexure */
  replaces: z.string().optional(),
  filename: z.string().trim().max(200).optional(),
});

const view = (a: { id: string; groupKey: string; version: number; title: string; category: string; cadetId: string | null; runId: string | null; originalName: string; mimeType: string; sizeBytes: number; sha256: string; uploadedById: string; uploadedAt: Date }) => ({
  id: a.id, groupKey: a.groupKey, version: a.version, title: a.title, category: a.category, cadetId: a.cadetId, runId: a.runId,
  fileName: a.originalName, mimeType: a.mimeType, sizeBytes: a.sizeBytes, sha256: a.sha256, uploadedById: a.uploadedById, uploadedAt: a.uploadedAt,
});

async function assertAccess(req: express.Request, a: { cadetId: string | null }) {
  if (a.cadetId) {
    if (!req.auth!.permissions.has("cadet.read")) throw forbidden("Annexures linked to a cadet need the cadet.read permission");
    await assertCadetInScope(req.auth!, a.cadetId); // 404 outside the caller's scope
  }
}

/** Upload: raw body (application/pdf | image/png | image/jpeg); metadata in the query string. */
annexuresRouter.post(
  "/",
  requirePermission("documents.upload"),
  express.raw({ type: Object.keys(TYPES), limit: MAX_ANNEXURE_BYTES }),
  asyncHandler(async (req, res) => {
    const m = parse(meta, req.query);
    const mime = (req.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase();
    const type = TYPES[mime];
    if (!type) throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", `Allowed types: ${Object.keys(TYPES).join(", ")}`);
    const body = req.body as Buffer;
    if (!Buffer.isBuffer(body) || body.length === 0) throw badRequest("Empty file");
    if (body.length > MAX_ANNEXURE_BYTES) throw new HttpError(413, "FILE_TOO_LARGE", `Maximum ${MAX_ANNEXURE_BYTES / 1024 / 1024} MB`);
    if (!type.magic(body)) throw new HttpError(422, "FILE_CONTENT_MISMATCH", "File content does not match its declared type");

    if (m.cadetId) {
      if (!(await prisma.cadet.findUnique({ where: { id: m.cadetId }, select: { id: true } }))) throw notFound("Cadet not found");
      await assertAccess(req, { cadetId: m.cadetId });
    }
    if (m.runId && !(await prisma.resultCompilationRun.findUnique({ where: { id: m.runId }, select: { id: true } }))) throw notFound("Result run not found");

    const sha256 = crypto.createHash("sha256").update(body).digest("hex");
    const storedName = `${crypto.randomUUID()}.${type.ext}`;
    await fs.mkdir(dir(), { recursive: true });
    await fs.writeFile(safe(storedName), body, { mode: 0o640, flag: "wx" });
    try {
      const row = await prisma.$transaction(async (tx) => {
        let groupKey: string = crypto.randomUUID(), version = 1;
        if (m.replaces) {
          const prev = await tx.annexureFile.findUnique({ where: { id: m.replaces } });
          if (!prev) throw notFound("The annexure to replace was not found");
          await assertAccess(req, prev);
          if (prev.cadetId !== (m.cadetId ?? null) || prev.runId !== (m.runId ?? null)) throw new HttpError(422, "SCOPE_MISMATCH", "A new version must keep the same cadet/run association");
          const latest = await tx.annexureFile.findFirst({ where: { groupKey: prev.groupKey }, orderBy: { version: "desc" } });
          groupKey = prev.groupKey; version = (latest?.version ?? prev.version) + 1;
        }
        const a = await tx.annexureFile.create({ data: { groupKey, version, title: m.title, category: m.category, cadetId: m.cadetId ?? null, runId: m.runId ?? null, originalName: (m.filename ?? `${m.title}.${type.ext}`).replace(/[\\/\0]/g, "_").slice(0, 200), storedName, mimeType: mime, sizeBytes: body.length, sha256, uploadedById: req.auth!.userId } });
        await audit(req, { action: m.replaces ? "annexure.version_uploaded" : "annexure.uploaded", entityType: "AnnexureFile", entityId: a.id, after: { category: a.category, version: a.version, sha256, sizeBytes: a.sizeBytes, cadetId: a.cadetId, runId: a.runId } }, tx);
        return a;
      });
      res.status(201).json(view(row));
    } catch (e) {
      await fs.rm(safe(storedName), { force: true }); // no orphan file after a failed transaction
      throw e;
    }
  }),
);

annexuresRouter.get(
  "/",
  requirePermission("documents.download"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ cadetId: z.string().optional(), runId: z.string().optional(), category: z.string().optional(), latestOnly: z.enum(["true", "false"]).default("true") }), req.query);
    if (q.cadetId) await assertAccess(req, { cadetId: q.cadetId });
    const where: Record<string, unknown> = { ...(q.cadetId ? { cadetId: q.cadetId } : {}), ...(q.runId ? { runId: q.runId } : {}), ...(q.category ? { category: q.category } : {}), ...(q.q ? { title: { contains: q.q, mode: "insensitive" } } : {}) };
    // a user without cadet.read never sees cadet-linked annexures in lists
    if (!req.auth!.permissions.has("cadet.read")) where.cadetId = null;
    let items = await prisma.annexureFile.findMany({ where, orderBy: [{ uploadedAt: "desc" }], take: 1000 });
    if (q.latestOnly === "true") { const seen = new Set<string>(); items = items.filter((a) => (seen.has(a.groupKey) ? false : (seen.add(a.groupKey), true))); }
    const page = items.slice((q.page - 1) * q.pageSize, q.page * q.pageSize);
    res.json(paged(page.map(view), items.length, q.page, q.pageSize));
  }),
);

annexuresRouter.get(
  "/:id",
  requirePermission("documents.download"),
  asyncHandler(async (req, res) => {
    const a = await prisma.annexureFile.findUnique({ where: { id: req.params.id! } });
    if (!a) throw notFound("Annexure not found");
    await assertAccess(req, a);
    const versions = await prisma.annexureFile.findMany({ where: { groupKey: a.groupKey }, orderBy: { version: "desc" } });
    res.json({ ...view(a), versions: versions.map(view) });
  }),
);

/** Authorised download with integrity verification (the stored bytes must still match the recorded SHA-256). */
annexuresRouter.get(
  "/:id/download",
  requirePermission("documents.download"),
  asyncHandler(async (req, res) => {
    const a = await prisma.annexureFile.findUnique({ where: { id: req.params.id! } });
    if (!a) throw notFound("Annexure not found");
    await assertAccess(req, a);
    let data: Buffer;
    try { data = await fs.readFile(safe(a.storedName)); } catch { throw new HttpError(410, "FILE_MISSING", "The stored file is missing; report this to the administrator"); }
    if (crypto.createHash("sha256").update(data).digest("hex") !== a.sha256) {
      await audit(req, { action: "annexure.integrity_failure", entityType: "AnnexureFile", entityId: a.id }, undefined);
      throw new HttpError(500, "INTEGRITY_FAILURE", "Stored file failed its integrity check");
    }
    await audit(req, { action: "annexure.downloaded", entityType: "AnnexureFile", entityId: a.id, after: { version: a.version } }, undefined);
    res.setHeader("Content-Type", a.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${a.originalName.replace(/[^\w.\- ]/g, "_")}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Document-Sha256", a.sha256);
    res.send(data);
  }),
);
