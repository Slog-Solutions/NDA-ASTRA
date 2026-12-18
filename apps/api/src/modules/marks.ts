import crypto from "node:crypto";
import { env } from "../config/env.js";
import { Router, type Request } from "express";
import { z } from "zod";
import { validateMark } from "@nda/academic-domain";
import { prisma, type Tx } from "../db.js";
import { asyncHandler, badRequest, conflict, forbidden, notFound, pageQuery, paged, parse, unprocessable } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import {
  acquireLockAdminGuard, acquireWriteGuard, assertCanEnterMarks, assertCanReadAssessmentMarks, assertNotLocked, assertWindowOpen,
  authContextOf, hasAssignment, lockContextOf, lockStateFor,
} from "../policies/marks.js";
import { audit } from "../services/audit.js";
import { flagsOf, verifyMarksChain, writeMarksAudit } from "../services/marksAudit.js";
import { formatIst, instDate, withIst } from "../utils/time.js";

export const marksRouter = Router();
export const locksRouter = Router();

const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));
const entryOut = (e: any) => ({ id: e.id, cadetId: e.cadetId, marks: num(e.marks), isAbsent: e.isAbsent, isAtc: e.isAtc, status: e.status, version: e.version });

async function loadAssessment(id: string, db: Tx | typeof prisma = prisma) {
  const a = await db.assessment.findUnique({ where: { id }, include: { subject: true, classGroup: true, examType: true, semester: true } });
  if (!a) throw notFound("Assessment not found");
  return a;
}

/** Cadets currently allocated to the assessment's class and still active. */
async function rosterCadets(classGroupId: string, db: Tx | typeof prisma = prisma) {
  const allocs = await db.cadetClassAllocation.findMany({
    where: { classGroupId, toDate: null, cadet: { status: "ACTIVE" } },
    include: { cadet: { select: { id: true, academyNumber: true, fullName: true, fullNameHindi: true, squadron: { select: { code: true } } } } },
    orderBy: { cadet: { academyNumber: "asc" } },
  });
  return allocs.map((a) => a.cadet);
}

/** Assessments the caller may see: everything for marks.read_all, otherwise only assigned subject+class pairs. */
async function visibleAssessmentFilter(req: import("express").Request): Promise<object | null> {
  if (req.auth!.permissions.has("marks.read_all")) return {};
  if (!req.auth!.facultyId) return null;
  const asg = await prisma.facultySubjectAssignment.findMany({ where: { facultyId: req.auth!.facultyId, endedAt: null } });
  return asg.length ? { OR: asg.map((a) => ({ subjectId: a.subjectId, classGroupId: a.classGroupId })) } : null;
}

// ── Assessments visible to the caller (record-level scoped) ─────────────
marksRouter.get(
  "/assessments",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ classGroupId: z.string().optional(), status: z.string().optional(), subjectId: z.string().optional() }), req.query);
    const scope = await visibleAssessmentFilter(req);
    if (!scope) return res.json({ items: [] });
    const items = await prisma.assessment.findMany({
      where: { ...scope, ...(q.classGroupId ? { classGroupId: q.classGroupId } : {}), ...(q.subjectId ? { subjectId: q.subjectId } : {}), ...(q.status ? { status: q.status as never } : {}) },
      include: { subject: { select: { code: true, name: true } }, classGroup: { select: { code: true, name: true } }, examType: { select: { name: true } }, _count: { select: { marks: true } } },
      orderBy: [{ classGroup: { code: "asc" } }, { subject: { code: "asc" } }, { title: "asc" }],
    });
    res.json({ items: items.map((a) => withIst({ ...a, maxMarks: num(a.maxMarks), weightage: num(a.weightage) }, ["entryOpensAt", "entryClosesAt", "autoLockAt"])) });
  }),
);

// ── Roster + existing entries + lock state ──────────────────────────────
marksRouter.get(
  "/assessments/:id/roster",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const a = await loadAssessment(req.params.id!);
    await assertCanReadAssessmentMarks(req.auth!, a);
    const [cadets, entries, lock] = await Promise.all([
      rosterCadets(a.classGroupId),
      prisma.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1 } }),
      lockStateFor(a, req.auth!.userId),
    ]);
    const byCadet = new Map(entries.map((e) => [e.cadetId, e]));
    let canEnter = false;
    try {
      const mode = await assertCanEnterMarks(req.auth!, a);
      assertWindowOpen(a, mode);
      canEnter = !lock.locked;
    } catch {
      canEnter = false;
    }
    res.json({
      assessment: withIst({ id: a.id, title: a.title, maxMarks: num(a.maxMarks), weightage: num(a.weightage), status: a.status, version: a.version, subject: a.subject, classGroup: a.classGroup, examType: a.examType.name, entryClosesAt: a.entryClosesAt, autoLockAt: a.autoLockAt }, ["entryClosesAt", "autoLockAt"]),
      lock,
      canEnter,
      rows: cadets.map((c) => ({ cadet: c, entry: byCadet.get(c.id) ? entryOut(byCadet.get(c.id)) : null })),
    });
  }),
);

/** Progress / submission status for one assessment (what the entry screen's header shows). */
marksRouter.get(
  "/assessments/:id/status",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const a = await loadAssessment(req.params.id!);
    await assertCanReadAssessmentMarks(req.auth!, a);
    const [roster, entries, lock, subs, pendingAbs] = await Promise.all([
      rosterCadets(a.classGroupId), prisma.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1 } }), lockStateFor(a, req.auth!.userId),
      prisma.marksSubmission.findMany({ where: { assessmentId: a.id }, orderBy: { submittedAt: "desc" }, take: 1 }),
      prisma.absenteeRecord.count({ where: { entry: { assessmentId: a.id }, resolutionStatus: "PENDING" } }),
    ]);
    const by = new Map(entries.map((e) => [e.cadetId, e]));
    const missing = roster.filter((c) => { const e = by.get(c.id); return !e || (e.marks === null && !e.isAbsent && !e.isAtc); });
    const count = (f: (e: (typeof entries)[number]) => boolean) => entries.filter(f).length;
    res.json({
      assessmentId: a.id, rosterSize: roster.length, entered: roster.length - missing.length, missing: missing.map((m) => ({ cadetId: m.id, academyNumber: m.academyNumber, fullName: m.fullName })),
      drafts: count((e) => e.status === "DRAFT"), submitted: count((e) => e.status === "SUBMITTED"), locked: count((e) => e.status === "LOCKED"),
      absent: count((e) => e.isAbsent), atc: count((e) => e.isAtc), unresolvedAbsentees: pendingAbs,
      complete: missing.length === 0, submittedAt: subs[0]?.submittedAt ?? null, submittedAtIst: formatIst(subs[0]?.submittedAt), lock,
    });
  }),
);

// ── Save draft marks (all-or-nothing; per-row errors reported) ──────────
const entriesBody = z.object({
  entries: z
    .array(
      z.object({
        cadetId: z.string().min(1),
        marks: z.number().nullable(),
        isAbsent: z.boolean().default(false),
        isAtc: z.boolean().default(false),
        /** version the client last saw; required when the row already exists */
        expectedVersion: z.number().int().optional(),
      }),
    )
    .min(1)
    .max(500),
});

type EntryInput = { cadetId: string; marks: number | null; isAbsent: boolean; isAtc: boolean; expectedVersion?: number };

/**
 * The single write path for draft marks (used by the grid save AND the bulk import commit), so imports can never
 * bypass locks, entry windows, roster/scope checks, max-marks validation, optimistic concurrency or the audit trail.
 * With dryRun it runs every check but writes nothing and returns the row problems instead of throwing.
 */
async function saveDraftEntries(req: Request, assessmentId: string, entries: EntryInput[], opts: { dryRun?: boolean } = {}) {
return prisma.$transaction(async (tx) => {
    await acquireWriteGuard(tx); // from here no lock can be created until this transaction ends
    const a = await loadAssessment(assessmentId, tx);
    const mode = await assertCanEnterMarks(req.auth!, a, tx);
    await assertNotLocked(a, req.auth!.userId, tx);
    assertWindowOpen(a, mode);

    const max = Number(a.maxMarks);
    const roster = new Set((await rosterCadets(a.classGroupId, tx)).map((c) => c.id));
    const existing = await tx.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1, cadetId: { in: entries.map((e) => e.cadetId) } } });
    const exMap = new Map(existing.map((e) => [e.cadetId, e]));

    // 1) validate EVERYTHING first so a bad row never causes a partial save
    const problems: { cadetId: string; message: string; code: string }[] = [];
    const seen = new Set<string>();
    for (const e of entries) {
      if (seen.has(e.cadetId)) problems.push({ cadetId: e.cadetId, code: "DUPLICATE_ROW", message: "Cadet appears twice in the request" });
      seen.add(e.cadetId);
      if (!roster.has(e.cadetId)) problems.push({ cadetId: e.cadetId, code: "NOT_IN_CLASS", message: "Cadet is not an active member of this class" });
      if ((e.isAbsent || e.isAtc) && e.marks !== null) problems.push({ cadetId: e.cadetId, code: "MARKS_WITH_ABSENCE", message: "Marks must be blank for an absent/ATC cadet" });
      if (e.isAbsent && e.isAtc) problems.push({ cadetId: e.cadetId, code: "ABSENT_AND_ATC", message: "Choose either Absent or ATC, not both" });
      if (e.marks !== null) {
        const v = validateMark(e.marks, max);
        if (!v.ok) problems.push({ cadetId: e.cadetId, code: v.code, message: v.message });
      }
      const ex = exMap.get(e.cadetId);
      if (ex) {
        if (ex.status !== "DRAFT") problems.push({ cadetId: e.cadetId, code: "NOT_EDITABLE", message: `Entry is ${ex.status}; use the correction workflow` });
        else if (e.expectedVersion !== undefined && e.expectedVersion !== ex.version)
          problems.push({ cadetId: e.cadetId, code: "STALE_VERSION", message: "Entry was changed by someone else; reload before saving" });
        else if (e.expectedVersion === undefined) problems.push({ cadetId: e.cadetId, code: "VERSION_REQUIRED", message: "expectedVersion is required when updating a saved entry" });
      }
    }
    if (opts.dryRun) return { problems, saved: [] as any[] };
    if (problems.length) throw conflict("Some rows could not be saved; nothing was written", problems, "ROW_ERRORS");

    // 2) write (+ per-cadet tamper-evident trail)
    const before: unknown[] = [];
    const after: unknown[] = [];
    const out = [];
    const trail = [];
    const lockCtx = lockContextOf({ locked: false, reason: null, source: "NONE", lockId: null });
    for (const e of entries) {
      const ex = exMap.get(e.cadetId);
      if (ex) {
        before.push({ cadetId: e.cadetId, marks: num(ex.marks), isAbsent: ex.isAbsent, isAtc: ex.isAtc, version: ex.version });
        // atomic compare-and-set on the version: of two simultaneous saves exactly one can win
        const won = await tx.marksEntry.updateMany({ where: { id: ex.id, version: ex.version, status: "DRAFT" }, data: { marks: e.marks, isAbsent: e.isAbsent, isAtc: e.isAtc, version: { increment: 1 }, enteredById: req.auth!.userId } });
        if (won.count !== 1) throw conflict("Some rows could not be saved; nothing was written", [{ cadetId: e.cadetId, code: "STALE_VERSION", message: "Entry was changed by someone else; reload before saving" }], "ROW_ERRORS");
        const u = await tx.marksEntry.findUniqueOrThrow({ where: { id: ex.id } });
        out.push(u);
        trail.push({ action: "MARKS_UPDATED" as const, assessmentId: a.id, cadetId: e.cadetId, marksEntryId: ex.id, previousMarks: num(ex.marks), newMarks: e.marks, previousFlags: flagsOf(ex), newFlags: flagsOf(e), authContext: authContextOf(mode), lockContext: lockCtx });
      } else {
        before.push({ cadetId: e.cadetId, marks: null, new: true });
        const c = await tx.marksEntry.create({ data: { cadetId: e.cadetId, assessmentId: a.id, attempt: 1, marks: e.marks, isAbsent: e.isAbsent, isAtc: e.isAtc, enteredById: req.auth!.userId } });
        out.push(c);
        trail.push({ action: (e.marks === null && !e.isAbsent && !e.isAtc ? "DRAFT_CREATED" : "MARKS_ENTERED") as "DRAFT_CREATED" | "MARKS_ENTERED", assessmentId: a.id, cadetId: e.cadetId, marksEntryId: c.id, previousMarks: null, newMarks: e.marks, previousFlags: null, newFlags: flagsOf(e), authContext: authContextOf(mode), lockContext: lockCtx });
      }
      after.push({ cadetId: e.cadetId, marks: e.marks, isAbsent: e.isAbsent, isAtc: e.isAtc });
    }
    await writeMarksAudit(tx, req, trail);
    await audit(req, { action: "marks.draft_saved", entityType: "Assessment", entityId: a.id, before, after, reason: mode === "ADMIN" ? "admin entry" : null }, tx);
    return { problems: [] as typeof problems, saved: out as any[] };
  });
}

marksRouter.put(
  "/assessments/:id/entries",
  requireAnyPermission("marks.enter", "marks.enter_admin"),
  asyncHandler(async (req, res) => {
    const body = parse(entriesBody, req.body);
    const { saved } = await saveDraftEntries(req, req.params.id!, body.entries);
    res.json({ saved: saved.map(entryOut) });
  }),
);

// ── Bulk marks import (CSV text → preview → explicit commit) ───────────────
const IMPORT_MAX_ROWS = 500;
const csvCell = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""');

/** RFC-4180-style parser (quotes, embedded commas/newlines). Returns rows of raw strings. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim() !== "")) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

const IMPORT_TOKEN_TTL_MS = 30 * 60_000;
const signImportToken = (userId: string, digest: string, exp: number) => `${exp}.${crypto.createHmac("sha256", Buffer.from(env.FIELD_ENCRYPTION_KEY, "hex")).update(JSON.stringify([userId, exp, digest])).digest("hex")}`;
const importBody = z.object({ csv: z.string().min(1).max(500_000), stateToken: z.string().optional() });

async function buildImport(req: Request, assessmentId: string, csv: string) {
  const a = await loadAssessment(assessmentId);
  await assertCanReadAssessmentMarks(req.auth!, a);
  const roster = await rosterCadets(a.classGroupId);
  const byNo = new Map(roster.map((c) => [c.academyNumber.toLowerCase(), c]));
  const existing = await prisma.marksEntry.findMany({ where: { assessmentId, attempt: 1 } });
  const exMap = new Map(existing.map((e) => [e.cadetId, e]));

  const table = parseCsv(csv);
  const head = (table.shift() ?? []).map((h) => h.trim().toLowerCase());
  const iNo = head.indexOf("academynumber"), iMarks = head.indexOf("marks"), iStatus = head.indexOf("status");
  if (iNo < 0 || iMarks < 0) throw unprocessable("CSV must have the columns: academyNumber, marks (optional: status = ABSENT | ATC)", undefined, "BAD_TEMPLATE");
  if (table.length === 0) throw unprocessable("The file has no data rows", undefined, "EMPTY_IMPORT");
  if (table.length > IMPORT_MAX_ROWS) throw unprocessable(`At most ${IMPORT_MAX_ROWS} rows can be imported at once`, undefined, "TOO_MANY_ROWS");

  const rows: { line: number; academyNumber: string; cadetId: string | null; fullName: string | null; proposed: { marks: number | null; isAbsent: boolean; isAtc: boolean } | null; existing: { marks: number | null; isAbsent: boolean; isAtc: boolean; status: string; version: number } | null; errors: { code: string; message: string }[] }[] = [];
  const seen = new Set<string>();
  table.forEach((r, idx) => {
    const line = idx + 2;
    const no = (r[iNo] ?? "").trim();
    const mk = (r[iMarks] ?? "").trim();
    const st = (iStatus >= 0 ? (r[iStatus] ?? "") : "").trim().toUpperCase();
    const errors: { code: string; message: string }[] = [];
    // formula/command-injection guard: nothing that a spreadsheet would execute may enter academic data
    if (/^[=+@\t\r]/.test(no) || /^[=+@\t\r]/.test(mk) || /^[=+@\t\r\-]/.test(st)) errors.push({ code: "UNSAFE_CELL", message: "Cell starts with a spreadsheet formula character" });
    const cadet = byNo.get(no.toLowerCase());
    if (!no) errors.push({ code: "MISSING_ACADEMY_NUMBER", message: "Academy number is empty" });
    else if (!cadet) errors.push({ code: "NOT_IN_CLASS", message: "Academy number is not an active cadet of this assessment's class" });
    if (cadet) { if (seen.has(cadet.id)) errors.push({ code: "DUPLICATE_ROW", message: "Cadet appears more than once in the file" }); seen.add(cadet.id); }
    if (st && st !== "ABSENT" && st !== "ATC") errors.push({ code: "BAD_STATUS", message: "status must be blank, ABSENT or ATC" });
    let marks: number | null = null;
    if (mk !== "") {
      if (!/^\d+(\.\d+)?$/.test(mk)) errors.push({ code: "BAD_MARKS", message: "marks must be a plain non-negative number" });
      else marks = Number(mk);
    }
    if (st && marks !== null) errors.push({ code: "MARKS_WITH_ABSENCE", message: "marks must be blank when status is ABSENT/ATC" });
    if (!st && mk === "") errors.push({ code: "NO_VALUE", message: "Enter marks, or a status of ABSENT/ATC" });
    const ex = cadet ? exMap.get(cadet.id) : undefined;
    rows.push({
      line, academyNumber: no, cadetId: cadet?.id ?? null, fullName: cadet?.fullName ?? null,
      proposed: errors.length === 0 || cadet ? { marks, isAbsent: st === "ABSENT", isAtc: st === "ATC" } : null,
      existing: ex ? { marks: num(ex.marks), isAbsent: ex.isAbsent, isAtc: ex.isAtc, status: ex.status, version: ex.version } : null,
      errors,
    });
  });
  // the token pins the exact stored state this preview was built from: commit refuses if anything changed since
  // (signed with the server key; bound to the user, the assessment, the exact CSV and the stored state; expires)
  const stateDigest = JSON.stringify([assessmentId, csv, existing.map((e) => [e.cadetId, e.version, e.status]).sort()]);
  return { a, rows, stateDigest };
}

marksRouter.get(
  "/assessments/:id/import/template",
  requireAnyPermission("marks.enter", "marks.enter_admin"),
  asyncHandler(async (req, res) => {
    const a = await loadAssessment(req.params.id!);
    await assertCanReadAssessmentMarks(req.auth!, a);
    const roster = await rosterCadets(a.classGroupId);
    const lines = ["academyNumber,fullName,marks,status", ...roster.map((c) => `"${csvCell(c.academyNumber)}","${csvCell(c.fullName)}",,`)];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="marks-template-${a.id.slice(0, 8)}.csv"`);
    res.send("\uFEFF" + lines.join("\r\n") + "\r\n");
  }),
);

marksRouter.post(
  "/assessments/:id/import/preview",
  requireAnyPermission("marks.enter", "marks.enter_admin"),
  asyncHandler(async (req, res) => {
    const { csv } = parse(importBody, req.body);
    const { a, rows, stateDigest } = await buildImport(req, req.params.id!, csv);
    const stateToken = signImportToken(req.auth!.userId, stateDigest, Date.now() + IMPORT_TOKEN_TTL_MS);
    const valid = rows.filter((r) => r.errors.length === 0 && r.cadetId);
    // run the real write-path checks (locks, window, scope, max marks, editable state) without writing
    let writeProblems: { cadetId: string; code: string; message: string }[] = [];
    if (valid.length) {
      const exp = new Map((await prisma.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1 }, select: { cadetId: true, version: true } })).map((e) => [e.cadetId, e.version]));
      const r = await saveDraftEntries(req, a.id, valid.map((v) => ({ cadetId: v.cadetId!, ...v.proposed!, expectedVersion: exp.get(v.cadetId!) })), { dryRun: true });
      writeProblems = r.problems;
    }
    for (const p of writeProblems) rows.find((r) => r.cadetId === p.cadetId)?.errors.push({ code: p.code, message: p.message });
    const errorCount = rows.filter((r) => r.errors.length > 0).length;
    res.json({ assessmentId: a.id, maxMarks: Number(a.maxMarks), rows, total: rows.length, validCount: rows.length - errorCount, errorCount, canCommit: errorCount === 0, stateToken });
  }),
);

marksRouter.post(
  "/assessments/:id/import/commit",
  requireAnyPermission("marks.enter", "marks.enter_admin"),
  asyncHandler(async (req, res) => {
    const { csv, stateToken } = parse(importBody, req.body);
    if (!stateToken) throw badRequest("stateToken from the preview is required");
    const { a, rows, stateDigest } = await buildImport(req, req.params.id!, csv); // authorisation (assignment/scope) is checked first
    const exp = Number(stateToken.split(".")[0]);
    if (!Number.isFinite(exp)) throw badRequest("Malformed stateToken");
    if (Date.now() > exp) throw conflict("The preview has expired; preview again before committing", undefined, "IMPORT_PREVIEW_EXPIRED");
    const expected = signImportToken(req.auth!.userId, stateDigest, exp);
    if (expected.length !== stateToken.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(stateToken))) throw conflict("The marks changed since the preview was generated; preview again before committing", undefined, "STALE_IMPORT_PREVIEW");
    const bad = rows.filter((r) => r.errors.length > 0);
    if (bad.length) throw conflict("The file has invalid rows; nothing was written", bad.map((r) => ({ line: r.line, academyNumber: r.academyNumber, errors: r.errors })), "ROW_ERRORS");
    const entries = rows.map((r) => ({ cadetId: r.cadetId!, ...r.proposed!, expectedVersion: r.existing?.version }));
    const { saved } = await saveDraftEntries(req, a.id, entries);
    await audit(req, { action: "marks.bulk_imported", entityType: "Assessment", entityId: a.id, after: { rows: saved.length } });
    res.json({ imported: saved.length, saved: saved.map(entryOut) });
  }),
);

// ── Submit ──────────────────────────────────────────────────────────────
marksRouter.post(
  "/assessments/:id/submit",
  requireAnyPermission("marks.submit", "marks.enter_admin"),
  asyncHandler(async (req, res) => {
    const { note } = parse(z.object({ note: z.string().max(500).optional() }), req.body ?? {});
    const result = await prisma.$transaction(async (tx) => {
      await acquireWriteGuard(tx);
      const a = await loadAssessment(req.params.id!, tx);
      const mode = await assertCanEnterMarks(req.auth!, a, tx);
      await assertNotLocked(a, req.auth!.userId, tx);
      assertWindowOpen(a, mode);

      const roster = await rosterCadets(a.classGroupId, tx);
      const entries = await tx.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1 } });
      const byCadet = new Map(entries.map((e) => [e.cadetId, e]));
      const missing = roster.filter((c) => {
        const e = byCadet.get(c.id);
        return !e || (e.marks === null && !e.isAbsent && !e.isAtc);
      });
      if (missing.length)
        throw unprocessable("Marks are missing for some cadets; submission refused", missing.map((m) => ({ cadetId: m.id, academyNumber: m.academyNumber, fullName: m.fullName })), "MISSING_MARKS");

      const drafts = entries.filter((e) => e.status === "DRAFT" && roster.some((c) => c.id === e.cadetId));
      if (drafts.length === 0) throw conflict("Nothing to submit: all entries are already submitted", undefined, "ALREADY_SUBMITTED");
      await tx.marksEntry.updateMany({ where: { id: { in: drafts.map((d) => d.id) } }, data: { status: "SUBMITTED", version: { increment: 1 } } });
      for (const d of drafts.filter((x) => x.isAbsent || x.isAtc)) {
        await tx.absenteeRecord.create({ data: { marksEntryId: d.id, kind: d.isAtc ? "ATC" : "ABSENT", recordedById: req.auth!.userId } });
      }
      const sub = await tx.marksSubmission.create({ data: { assessmentId: a.id, submittedById: req.auth!.userId, entryCount: drafts.length, note } });
      await writeMarksAudit(tx, req, drafts.map((d) => ({ action: "SUBMITTED" as const, assessmentId: a.id, cadetId: d.cadetId, marksEntryId: d.id, previousMarks: num(d.marks), newMarks: num(d.marks), previousFlags: flagsOf(d), newFlags: flagsOf(d), reason: note ?? null, approvalRef: sub.id, authContext: authContextOf(mode), lockContext: "UNLOCKED" })));
      await audit(req, { action: "marks.submitted", entityType: "Assessment", entityId: a.id, after: { entryCount: drafts.length, submissionId: sub.id } }, tx);
      return sub;
    });
    res.json({ submission: withIst(result, ["submittedAt"]) });
  }),
);

marksRouter.get(
  "/assessments/:id/submissions",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const a = await loadAssessment(req.params.id!);
    await assertCanReadAssessmentMarks(req.auth!, a);
    const items = await prisma.marksSubmission.findMany({ where: { assessmentId: a.id }, orderBy: { submittedAt: "desc" } });
    res.json({ items: items.map((i) => withIst(i, ["submittedAt"])) });
  }),
);

/** All submissions the caller may see (scoped like assessments). */
marksRouter.get(
  "/submissions",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ assessmentId: z.string().optional() }), req.query);
    const scope = await visibleAssessmentFilter(req);
    if (!scope) return res.json(paged([], 0, q.page, q.pageSize));
    const where: any = { assessment: scope, ...(q.assessmentId ? { assessmentId: q.assessmentId } : {}) };
    const [items, total] = await Promise.all([
      prisma.marksSubmission.findMany({ where, orderBy: { submittedAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { assessment: { select: { title: true, subject: { select: { code: true } }, classGroup: { select: { code: true } } } } } }),
      prisma.marksSubmission.count({ where }),
    ]);
    res.json(paged(items.map((i) => withIst(i, ["submittedAt"])), total, q.page, q.pageSize));
  }),
);

// ── Corrections (original mark is never overwritten without a trail) ────
async function correctionsRequireApproval(db: Tx | typeof prisma) {
  const s = await db.systemSetting.findUnique({ where: { key: "marks.correction.requires_approval" } });
  return s?.value === true;
}

async function publishedResultExists(cadetId: string, subjectId: string, db: Tx | typeof prisma) {
  const n = await db.subjectResult.count({ where: { cadetId, subjectId, run: { state: "PUBLISHED" } } });
  return n > 0;
}

async function applyCorrection(tx: Tx, c: { id: string; marksEntryId: string; newMarks: unknown; newAbsent: boolean }) {
  return tx.marksEntry.update({
    where: { id: c.marksEntryId },
    data: { marks: c.newMarks === null ? null : Number(c.newMarks), isAbsent: c.newAbsent, version: { increment: 1 } },
  });
}

marksRouter.post(
  "/corrections",
  requirePermission("marks.correct"),
  asyncHandler(async (req, res) => {
    const b = parse(
      z.object({ marksEntryId: z.string().min(1), newMarks: z.number().nullable(), newAbsent: z.boolean().default(false), reason: z.string().trim().min(10, "Give a meaningful reason (min 10 characters)").max(1000) }),
      req.body,
    );
    const out = await prisma.$transaction(async (tx) => {
      await acquireWriteGuard(tx);
      const entry = await tx.marksEntry.findUnique({ where: { id: b.marksEntryId }, include: { assessment: true } });
      if (!entry) throw notFound("Marks entry not found");
      if (entry.status === "DRAFT") throw conflict("Entry is still a draft; edit it directly instead of correcting", undefined, "STILL_DRAFT");
      if (await publishedResultExists(entry.cadetId, entry.assessment.subjectId, tx))
        throw conflict("A published result depends on this mark. Use the controlled result-amendment process.", undefined, "PUBLISHED_DEPENDENCY");
      if (b.newAbsent && b.newMarks !== null) throw badRequest("Marks must be blank when marking absent");
      if (b.newMarks !== null) {
        const v = validateMark(b.newMarks, Number(entry.assessment.maxMarks));
        if (!v.ok) throw badRequest(v.message);
      }
      if (await tx.marksCorrection.findFirst({ where: { marksEntryId: entry.id, status: "PENDING" } })) throw conflict("A correction for this entry is already pending", undefined, "CORRECTION_PENDING");
      const lock = await lockStateFor(entry.assessment, req.auth!.userId, tx);
      const requiresApproval = await correctionsRequireApproval(tx);
      const corr = await tx.marksCorrection.create({
        data: {
          marksEntryId: entry.id,
          previousMarks: entry.marks,
          previousAbsent: entry.isAbsent,
          newMarks: b.newMarks,
          newAbsent: b.newAbsent,
          reason: b.reason,
          requestedById: req.auth!.userId,
          status: requiresApproval ? "PENDING" : "APPLIED",
          approvedById: requiresApproval ? null : req.auth!.userId,
          decidedAt: requiresApproval ? null : new Date(),
        },
      });
      const base = { assessmentId: entry.assessmentId, cadetId: entry.cadetId, marksEntryId: entry.id, previousMarks: num(entry.marks), newMarks: b.newMarks, previousFlags: flagsOf(entry), newFlags: flagsOf({ isAbsent: b.newAbsent }), reason: b.reason, approvalRef: corr.id, authContext: "marks.correct", lockContext: lockContextOf(lock) };
      if (!requiresApproval) await applyCorrection(tx, corr);
      await writeMarksAudit(tx, req, requiresApproval ? [{ action: "CORRECTION_REQUESTED", ...base }] : [{ action: "CORRECTION_REQUESTED", ...base }, { action: "CORRECTION_APPLIED", ...base }]);
      await audit(
        req,
        { action: requiresApproval ? "marks.correction_requested" : "marks.corrected", entityType: "MarksEntry", entityId: entry.id, before: { marks: num(entry.marks), isAbsent: entry.isAbsent }, after: { marks: b.newMarks, isAbsent: b.newAbsent }, reason: b.reason },
        tx,
      );
      return corr;
    });
    res.status(201).json({ correction: { ...out, previousMarks: num(out.previousMarks), newMarks: num(out.newMarks) } });
  }),
);

marksRouter.post(
  "/corrections/:id/decide",
  requirePermission("marks.correct_approve"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ approve: z.boolean(), note: z.string().max(500).optional() }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      await acquireWriteGuard(tx);
      const c = await tx.marksCorrection.findUnique({ where: { id: req.params.id! }, include: { entry: { include: { assessment: true } } } });
      if (!c) throw notFound("Correction not found");
      if (c.status !== "PENDING") throw conflict("Correction has already been decided");
      if (c.requestedById === req.auth!.userId) throw forbidden("You cannot approve your own correction (separation of duties)");
      if (b.approve && (await publishedResultExists(c.entry.cadetId, c.entry.assessment.subjectId, tx))) throw conflict("A published result now depends on this mark; use the result-amendment process", undefined, "PUBLISHED_DEPENDENCY");
      const updated = await tx.marksCorrection.update({ where: { id: c.id }, data: { status: b.approve ? "APPLIED" : "REJECTED", approvedById: req.auth!.userId, decidedAt: new Date(), decisionNote: b.note } });
      const lock = await lockStateFor(c.entry.assessment, req.auth!.userId, tx);
      const base = { assessmentId: c.entry.assessmentId, cadetId: c.entry.cadetId, marksEntryId: c.marksEntryId, previousMarks: num(c.previousMarks), newMarks: num(c.newMarks), reason: b.note ?? c.reason, approvalRef: c.id, authContext: "marks.correct_approve", lockContext: lockContextOf(lock) };
      if (b.approve) {
        await applyCorrection(tx, c);
        await writeMarksAudit(tx, req, [{ action: "CORRECTION_APPROVED", ...base }, { action: "CORRECTION_APPLIED", ...base }]);
      } else await writeMarksAudit(tx, req, [{ action: "CORRECTION_REJECTED", ...base }]);
      await audit(req, { action: b.approve ? "marks.correction_approved" : "marks.correction_rejected", entityType: "MarksCorrection", entityId: c.id, reason: b.note }, tx);
      return updated;
    });
    res.json({ correction: out });
  }),
);

marksRouter.get(
  "/corrections",
  requireAnyPermission("marks.correct", "marks.correct_approve"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ status: z.string().optional(), assessmentId: z.string().optional() }), req.query);
    const items = await prisma.marksCorrection.findMany({
      where: { ...(q.status ? { status: q.status as never } : {}), ...(q.assessmentId ? { entry: { assessmentId: q.assessmentId } } : {}) },
      include: {
        entry: { select: { cadet: { select: { academyNumber: true, fullName: true } }, assessment: { select: { title: true, subject: { select: { code: true } } } } } },
        requestedBy: { select: { displayName: true } },
        approvedBy: { select: { displayName: true } },
      },
      orderBy: { requestedAt: "desc" },
      take: 200,
    });
    res.json({ items: items.map((c) => withIst({ ...c, previousMarks: num(c.previousMarks), newMarks: num(c.newMarks) }, ["requestedAt", "decidedAt"])) });
  }),
);

// ── Marks audit trail (tamper-evident) ──────────────────────────────────
marksRouter.get(
  "/audit",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ assessmentId: z.string().optional(), cadetId: z.string().optional(), action: z.string().optional() }), req.query);
    if (!q.assessmentId && !q.cadetId) throw badRequest("Provide assessmentId or cadetId");
    const scope = await visibleAssessmentFilter(req);
    if (!scope) throw forbidden("No assessments are assigned to you");
    if (q.assessmentId) await assertCanReadAssessmentMarks(req.auth!, await loadAssessment(q.assessmentId));
    const where: any = { ...(q.assessmentId ? { assessmentId: q.assessmentId } : {}), ...(q.cadetId ? { cadetId: q.cadetId } : {}), ...(q.action ? { action: q.action } : {}) };
    // a cadet-wide query is restricted to assessments the caller may read
    if (!q.assessmentId && Object.keys(scope).length) {
      const ok = await prisma.assessment.findMany({ where: scope, select: { id: true } });
      where.assessmentId = { in: ok.map((x) => x.id) };
    }
    const [items, total] = await Promise.all([
      prisma.marksAuditLog.findMany({ where, orderBy: [{ at: "desc" }, { seq: "desc" }], skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.marksAuditLog.count({ where }),
    ]);
    res.json(paged(items.map((i) => withIst({ ...i, previousMarks: num(i.previousMarks), newMarks: num(i.newMarks) }, ["at"])), total, q.page, q.pageSize));
  }),
);

marksRouter.get(
  "/audit/verify",
  requireAnyPermission("audit.read", "audit.read_results"),
  asyncHandler(async (req, res) => {
    const { scopeKey } = parse(z.object({ scopeKey: z.string().min(1) }), req.query);
    res.json(await verifyMarksChain(scopeKey));
  }),
);

// ── Absentee / ATC records and their resolution ─────────────────────────
marksRouter.get(
  "/absentees",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ assessmentId: z.string().optional(), status: z.enum(["PENDING", "RESOLVED"]).optional(), kind: z.enum(["ABSENT", "ATC"]).optional() }), req.query);
    const scope = await visibleAssessmentFilter(req);
    if (!scope) return res.json(paged([], 0, q.page, q.pageSize));
    const where: any = { entry: { assessment: scope, ...(q.assessmentId ? { assessmentId: q.assessmentId } : {}) }, ...(q.status ? { resolutionStatus: q.status } : {}), ...(q.kind ? { kind: q.kind } : {}) };
    const [items, total] = await Promise.all([
      prisma.absenteeRecord.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { entry: { select: { assessmentId: true, cadet: { select: { academyNumber: true, fullName: true } }, assessment: { select: { title: true, subject: { select: { code: true } } } } } } } }),
      prisma.absenteeRecord.count({ where }),
    ]);
    res.json(paged(items.map((i) => withIst(i, ["createdAt", "resolvedAt"])), total, q.page, q.pageSize));
  }),
);

/**
 * Record HOW an absentee/ATC entry is to be treated. The allowed treatment codes are configured by NDA policy
 * (SystemSetting `absentee.treatment_codes`, empty by default → nothing can be resolved until policy is configured).
 * The calculation action behind a code lives in the grading policy's config; it is never assumed here.
 */
marksRouter.post(
  "/absentees/:id/resolve",
  requirePermission("marks.resolve_absentee"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ treatmentCode: z.string().trim().min(1).max(40), note: z.string().trim().min(5).max(500) }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const rec = await tx.absenteeRecord.findUnique({ where: { id: req.params.id! }, include: { entry: { include: { assessment: true } } } });
      if (!rec) throw notFound("Absentee record not found");
      const codes = (await tx.systemSetting.findUnique({ where: { key: "absentee.treatment_codes" } }))?.value;
      const allowed = Array.isArray(codes) ? (codes as string[]) : [];
      if (allowed.length === 0) throw new (await import("../http.js")).HttpError(501, "POLICY_BLOCKED", "Policy Configuration Required: no absentee/ATC treatment codes have been configured by NDA (setting absentee.treatment_codes).");
      if (!allowed.includes(b.treatmentCode)) throw unprocessable(`Unknown treatment code. Configured codes: ${allowed.join(", ")}`, { allowed }, "UNKNOWN_TREATMENT");
      if (await publishedResultExists(rec.entry.cadetId, rec.entry.assessment.subjectId, tx)) throw conflict("A published result depends on this record; use the amendment process", undefined, "PUBLISHED_DEPENDENCY");
      const u = await tx.absenteeRecord.update({ where: { id: rec.id }, data: { resolutionStatus: "RESOLVED", treatmentCode: b.treatmentCode, resolutionNote: b.note, resolvedById: req.auth!.userId, resolvedAt: new Date() } });
      await writeMarksAudit(tx, req, { action: "ABSENCE_RESOLVED", assessmentId: rec.entry.assessmentId, cadetId: rec.entry.cadetId, marksEntryId: rec.marksEntryId, previousFlags: rec.treatmentCode ? `RESOLVED:${rec.treatmentCode}` : "PENDING", newFlags: `RESOLVED:${b.treatmentCode}`, reason: b.note, approvalRef: rec.id, authContext: "marks.resolve_absentee" });
      await audit(req, { action: "marks.absence_resolved", entityType: "AbsenteeRecord", entityId: rec.id, before: { status: rec.resolutionStatus, code: rec.treatmentCode }, after: { status: "RESOLVED", code: b.treatmentCode }, reason: b.note }, tx);
      return u;
    });
    res.json(withIst(out, ["resolvedAt"]));
  }),
);

// ── Locks ───────────────────────────────────────────────────────────────
const lockBody = z.object({
  scope: z.enum(["GLOBAL", "ACADEMIC_YEAR", "COURSE", "SEMESTER", "SUBJECT", "CLASS", "CLASS_SUBJECT", "ASSESSMENT", "USER"]),
  assessmentId: z.string().optional(), classGroupId: z.string().optional(), subjectId: z.string().optional(), targetUserId: z.string().optional(),
  academicYearId: z.string().optional(), courseId: z.string().optional(), semesterId: z.string().optional(),
  /** schedule the lock for a future instant (IST unless a zone is given); omit for immediate */
  effectiveFrom: instDate.optional(),
  approvalRef: z.string().trim().max(100).optional(),
  reason: z.string().trim().min(3).max(500),
});
const REQUIRED: Record<string, (keyof z.infer<typeof lockBody>)[]> = {
  GLOBAL: [], ACADEMIC_YEAR: ["academicYearId"], COURSE: ["courseId"], SEMESTER: ["semesterId"], SUBJECT: ["subjectId"], CLASS: ["classGroupId"],
  CLASS_SUBJECT: ["classGroupId", "subjectId"], ASSESSMENT: ["assessmentId"], USER: ["targetUserId"],
};

locksRouter.get(
  "/",
  requireAnyPermission("marks.lock", "marks.unlock"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ active: z.enum(["true", "false"]).optional(), scope: z.string().optional() }), req.query);
    const items = await prisma.marksLock.findMany({
      where: { ...(q.active ? { active: q.active === "true" } : {}), ...(q.scope ? { scope: q.scope as never } : {}) },
      orderBy: { lockedAt: "desc" }, take: 200,
      include: { assessment: { select: { title: true, subject: { select: { code: true } }, classGroup: { select: { code: true } } } }, lockedBy: { select: { displayName: true } }, targetUser: { select: { displayName: true } } },
    });
    res.json({ items: items.map((l) => withIst(l, ["lockedAt", "unlockedAt", "effectiveFrom"])) });
  }),
);

locksRouter.post(
  "/",
  requirePermission("marks.lock"),
  asyncHandler(async (req, res) => {
    const b = parse(lockBody, req.body);
    for (const f of REQUIRED[b.scope]!) if (!b[f]) throw badRequest(`${f} is required for a ${b.scope} lock`);
    const lock = await prisma.$transaction(async (tx) => {
      await acquireLockAdminGuard(tx); // waits for in-flight marks writes, blocks new ones until commit
      // referenced scope must exist
      const exists = await Promise.all([
        b.assessmentId ? tx.assessment.count({ where: { id: b.assessmentId } }) : 1, b.classGroupId ? tx.classGroup.count({ where: { id: b.classGroupId } }) : 1,
        b.subjectId ? tx.subject.count({ where: { id: b.subjectId } }) : 1, b.targetUserId ? tx.user.count({ where: { id: b.targetUserId } }) : 1,
        b.academicYearId ? tx.academicYear.count({ where: { id: b.academicYearId } }) : 1, b.courseId ? tx.academyCourse.count({ where: { id: b.courseId } }) : 1,
        b.semesterId ? tx.semester.count({ where: { id: b.semesterId } }) : 1,
      ]);
      if (exists.some((n) => n === 0)) throw notFound("A referenced assessment, class, subject, course, semester, academic year or user does not exist");
      const dup = await tx.marksLock.findFirst({ where: { active: true, scope: b.scope, assessmentId: b.assessmentId ?? null, classGroupId: b.classGroupId ?? null, subjectId: b.subjectId ?? null, targetUserId: b.targetUserId ?? null, academicYearId: b.academicYearId ?? null, courseId: b.courseId ?? null, semesterId: b.semesterId ?? null } });
      if (dup) throw conflict("An active lock with this scope already exists", { lockId: dup.id });
      const { effectiveFrom, ...rest } = b;
      const l = await tx.marksLock.create({ data: { ...rest, effectiveFrom: effectiveFrom ?? null, lockedById: req.auth!.userId } });
      await writeMarksAudit(tx, req, { action: "LOCKED", scopeKey: b.assessmentId ?? `LOCK:${b.scope}:${b.assessmentId ?? b.classGroupId ?? b.subjectId ?? b.targetUserId ?? b.academicYearId ?? b.courseId ?? b.semesterId ?? "ALL"}`, assessmentId: b.assessmentId ?? null, newFlags: `${b.scope}${effectiveFrom ? `@${effectiveFrom.toISOString()}` : ""}`, reason: b.reason, approvalRef: b.approvalRef ?? l.id, authContext: "marks.lock", lockContext: b.scope });
      await audit(req, { action: "marks.lock_created", entityType: "MarksLock", entityId: l.id, after: l, reason: b.reason }, tx);
      return l;
    });
    res.status(201).json({ lock: withIst(lock, ["lockedAt", "effectiveFrom"]) });
  }),
);

locksRouter.post(
  "/:id/unlock",
  requirePermission("marks.unlock"),
  asyncHandler(async (req, res) => {
    const { reason, approvalRef } = parse(z.object({ reason: z.string().trim().min(5).max(500), approvalRef: z.string().trim().min(2).max(100).optional() }), req.body);
    const lock = await prisma.$transaction(async (tx) => {
      await acquireLockAdminGuard(tx);
      const l = await tx.marksLock.findUnique({ where: { id: req.params.id! } });
      if (!l) throw notFound("Lock not found");
      if (!l.active) throw conflict("Lock is already released");
      const needs = (await tx.systemSetting.findUnique({ where: { key: "marks.unlock.requires_approval_ref" } }))?.value === true;
      if (needs && !approvalRef) throw unprocessable("This deployment requires an approval reference to unlock marks", undefined, "APPROVAL_REF_REQUIRED");
      const u = await tx.marksLock.update({ where: { id: l.id }, data: { active: false, unlockedAt: new Date(), unlockedById: req.auth!.userId, unlockReason: reason, unlockApprovalRef: approvalRef ?? null } });
      await writeMarksAudit(tx, req, { action: "UNLOCKED", scopeKey: l.assessmentId ?? `LOCK:${l.scope}:${l.assessmentId ?? l.classGroupId ?? l.subjectId ?? l.targetUserId ?? l.academicYearId ?? l.courseId ?? l.semesterId ?? "ALL"}`, assessmentId: l.assessmentId, previousFlags: l.scope, reason, approvalRef: approvalRef ?? l.id, authContext: "marks.unlock", lockContext: "RELEASED" });
      await audit(req, { action: "marks.lock_released", entityType: "MarksLock", entityId: l.id, before: l, after: u, reason }, tx);
      return u;
    });
    res.json({ lock: withIst(lock, ["lockedAt", "unlockedAt", "effectiveFrom"]) });
  }),
);

// spec alias: /marks/locks
marksRouter.use("/locks", locksRouter);

export { hasAssignment };
