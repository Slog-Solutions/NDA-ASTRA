import crypto from "node:crypto";
import { Router, type Request } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, conflict, HttpError, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import type { Permission } from "@nda/permissions";
import { audit } from "./audit.js";
import { parseCsv } from "../modules/cadetExtras.js";

/**
 * Generic CSV bulk import: template → preview (row-level errors + signed preview token) → explicit commit.
 *
 *  - CSV only (no XLSX is offered or claimed).
 *  - The preview token is an HMAC bound to: import kind, the signed-in user, the exact CSV bytes, and a fingerprint of
 *    the database state the validation depended on. It expires after TOKEN_TTL_MS.
 *  - Commit never trusts the preview: permissions are re-checked by the route, the CSV is re-validated against the
 *    CURRENT database, and the token must still match (otherwise 409 STALE_IMPORT_PREVIEW / IMPORT_PREVIEW_EXPIRED).
 *  - All rows are written in ONE transaction or none; one audit event summarises the import.
 */
export const MAX_IMPORT_ROWS = 500;
export const TOKEN_TTL_MS = 30 * 60_000;

export interface ParsedRow<T> { line: number; data: T; errors: string[] }
export interface ValidationResult<T> { rows: ParsedRow<T>[]; fingerprint: unknown }

export interface ImportSpec<T> {
  kind: string; // e.g. "faculty"
  entityType: string;
  permission: Permission;
  headers: string[];
  required: string[];
  /** a short description per column, returned by /import/spec so the UI can render help text */
  columnHelp: Record<string, string>;
  /** validate raw string rows against the CURRENT database; must not write */
  validate(rows: Record<string, string>[]): Promise<ValidationResult<T>>;
  /** write all valid rows; runs inside the single import transaction */
  commit(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], rows: T[], req: Request): Promise<Record<string, unknown>>;
}

const body = z.object({ csv: z.string().min(1).max(500_000), previewToken: z.string().optional() });
const FORMULA = /^[=+@\t\r]/;

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
const sign = (kind: string, userId: string, exp: number, csv: string, fingerprint: unknown) =>
  crypto.createHmac("sha256", Buffer.from(env.FIELD_ENCRYPTION_KEY, "hex")).update(JSON.stringify([kind, userId, exp, sha(csv), fingerprint])).digest("hex");

export const csvTemplate = (headers: string[]) => `${headers.join(",")}\r\n`;

function toRecords(spec: ImportSpec<unknown>, csv: string) {
  const table = parseCsv(csv);
  if (table.length < 2) throw badRequest("CSV needs a header row and at least one data row");
  const header = table[0]!.map((h) => h.trim());
  const missing = spec.required.filter((h) => !header.includes(h));
  if (missing.length) throw new HttpError(422, "IMPORT_COLUMNS", `Missing required column(s): ${missing.join(", ")}`, { expectedColumns: spec.headers });
  const unknown = header.filter((h) => h && !spec.headers.includes(h));
  if (unknown.length) throw new HttpError(422, "IMPORT_COLUMNS", `Unknown column(s): ${unknown.join(", ")}`, { expectedColumns: spec.headers });
  if (table.length - 1 > MAX_IMPORT_ROWS) throw new HttpError(422, "IMPORT_TOO_LARGE", `At most ${MAX_IMPORT_ROWS} rows per import`);
  return table.slice(1).map((r, i) => {
    const rec: Record<string, string> = {};
    header.forEach((h, k) => { if (h) rec[h] = (r[k] ?? "").trim(); });
    return { line: i + 2, rec };
  });
}

async function run<T>(spec: ImportSpec<T>, csv: string) {
  const recs = toRecords(spec as ImportSpec<unknown>, csv);
  const injected = new Map<number, string[]>();
  for (const { line, rec } of recs) for (const [k, v] of Object.entries(rec)) if (FORMULA.test(v)) injected.set(line, [...(injected.get(line) ?? []), `${k}: values may not start with = + @ (spreadsheet formula injection guard)`]);
  const v = await spec.validate(recs.map((r) => r.rec));
  const rows = v.rows.map((r, i) => ({ ...r, line: recs[i]!.line, errors: [...r.errors, ...(injected.get(recs[i]!.line) ?? [])] }));
  return { rows, fingerprint: v.fingerprint };
}

export function buildImportRouter<T>(spec: ImportSpec<T>, router: Router = Router()) {
  const base = "/import";
  router.get(`${base}/spec`, requirePermission(spec.permission), (_req, res) => res.json({ kind: spec.kind, format: "csv", maxRows: MAX_IMPORT_ROWS, columns: spec.headers, required: spec.required, columnHelp: spec.columnHelp, tokenTtlSeconds: TOKEN_TTL_MS / 1000 }));
  router.get(`${base}/template`, requirePermission(spec.permission), (_req, res) => {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${spec.kind}-import-template.csv"`);
    res.send(csvTemplate(spec.headers));
  });
  router.post(
    `${base}/preview`,
    requirePermission(spec.permission),
    asyncHandler(async (req, res) => {
      const { csv } = parse(body, req.body);
      const { rows, fingerprint } = await run(spec, csv);
      const errorCount = rows.filter((r) => r.errors.length).length;
      const exp = Date.now() + TOKEN_TTL_MS;
      res.json({
        kind: spec.kind, rows, total: rows.length, validCount: rows.length - errorCount, errorCount, canCommit: errorCount === 0 && rows.length > 0,
        expectedColumns: spec.headers, previewToken: `${exp}.${sign(spec.kind, req.auth!.userId, exp, csv, fingerprint)}`, expiresAt: new Date(exp).toISOString(),
      });
    }),
  );
  router.post(
    `${base}/commit`,
    requirePermission(spec.permission),
    asyncHandler(async (req, res) => {
      const { csv, previewToken } = parse(body, req.body);
      if (!previewToken) throw badRequest("previewToken from the preview is required");
      const [expRaw, mac] = previewToken.split(".");
      const exp = Number(expRaw);
      if (!Number.isFinite(exp) || !mac) throw badRequest("Malformed preview token");
      if (Date.now() > exp) throw conflict("The preview has expired; preview again before committing", undefined, "IMPORT_PREVIEW_EXPIRED");
      const { rows, fingerprint } = await run(spec, csv);
      const expected = sign(spec.kind, req.auth!.userId, exp, csv, fingerprint);
      const ok = mac.length === expected.length && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
      if (!ok) throw conflict("The data or the database changed since the preview (or the preview belongs to someone else); preview again before committing", undefined, "STALE_IMPORT_PREVIEW");
      const bad = rows.filter((r) => r.errors.length);
      if (bad.length || rows.length === 0) throw new HttpError(422, "IMPORT_INVALID", `${bad.length} row(s) have errors; nothing was imported`, bad.map((b) => ({ line: b.line, errors: b.errors })));
      const summary = await prisma.$transaction(
        async (tx) => {
          const out = await spec.commit(tx, rows.map((r) => r.data), req);
          await audit(req, { action: `${spec.kind}.bulk_imported`, entityType: spec.entityType, after: { rows: rows.length, csvSha256: sha(csv), ...out } }, tx);
          return out;
        },
        { timeout: 60_000, maxWait: 15_000 },
      );
      res.status(201).json({ kind: spec.kind, imported: rows.length, ...summary });
    }),
  );
  return router;
}
