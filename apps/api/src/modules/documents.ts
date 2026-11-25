import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, forbidden, HttpError, notFound, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { assertCadetInScope, assertRunInScope } from "../policies/cadetScope.js";
import { sha256 } from "../security/crypto.js";
import { MIME, render, type Column, type Format, type TableDoc } from "../documents/render.js";

export const documentsRouter = Router();

/** Official NDA templates have not been supplied; every output says so. */
const NOTICE = "TEMPLATE PENDING NDA APPROVAL — NOT AN OFFICIAL DOCUMENT";
const q = z.object({ format: z.enum(["pdf", "html", "xlsx", "docx", "csv"]).default("pdf"), runId: z.string().optional(), assessmentId: z.string().optional() });
const n = (d: unknown) => (d === null || d === undefined ? null : Number(d));

async function publishedRun(runId: string | undefined, allowUnpublished: boolean, auth: import("../types.js").AuthContext) {
  if (!runId) throw badRequest("runId is required");
  const run = await prisma.resultCompilationRun.findUnique({ where: { id: runId }, });
  if (!run) throw notFound("Result run not found");
  await assertRunInScope(auth, run);
  if (run.state !== "PUBLISHED" && !allowUnpublished) throw forbidden("Official documents can only be generated from PUBLISHED results");
  return run;
}

/** Store the artefact, version it per (kind, subject) and record a content hash. */
async function emit(req: import("express").Request, res: import("express").Response, kind: string, key: string, doc: TableDoc, format: Format, cadetId?: string) {
  const buf = await render(doc, format);
  const dir = path.resolve(env.STORAGE_DIR, "documents");
  await fs.mkdir(dir, { recursive: true });
  const rec = await prisma.$transaction(async (tx) => {
    const last = await tx.generatedDocument.findFirst({ where: { kind, title: key }, orderBy: { version: "desc" } });
    const version = (last?.version ?? 0) + 1;
    const file = path.join(dir, `${kind}-${sha256(key).slice(0, 12)}-v${version}.${format}`);
    await fs.writeFile(file, buf);
    const r = await tx.generatedDocument.create({ data: { kind, title: key, cadetId, filePath: file, sha256: sha256(buf), version, generatedById: req.auth!.userId } });
    await audit(req, { action: "document.generated", entityType: "GeneratedDocument", entityId: r.id, after: { kind, key, version, format, sha256: r.sha256 } }, tx);
    return r;
  });
  res.setHeader("Content-Type", MIME[format]);
  res.setHeader("Content-Disposition", `attachment; filename="${kind}-v${rec.version}.${format}"`);
  res.setHeader("X-Document-Version", String(rec.version));
  res.setHeader("X-Document-Sha256", rec.sha256);
  res.send(buf);
}

documentsRouter.get("/", requirePermission("documents.generate"), (_req, res) =>
  res.json({
    notice: NOTICE,
    items: [
      { code: "marks-register", needs: ["assessmentId"] }, { code: "grades-register", needs: ["runId"] }, { code: "tabulation", needs: ["runId"] },
      { code: "transcript", needs: ["cadetId"] }, { code: "dossier", needs: ["cadetId"] },
      { code: "migration", blocked: "Template not supplied (pending decision #16)" }, { code: "adbd", blocked: "ADBD policy not supplied (pending decision #9)" },
    ],
  }),
);

documentsRouter.get(
  "/marks-register",
  requirePermission("documents.generate", "marks.read_all"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    if (!f.assessmentId) throw badRequest("assessmentId is required");
    const a = await prisma.assessment.findUnique({ where: { id: f.assessmentId }, include: { subject: true, classGroup: true, examType: true } });
    if (!a) throw notFound("Assessment not found");
    const entries = await prisma.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1 }, include: { cadet: { select: { academyNumber: true, fullName: true } } }, orderBy: { cadet: { academyNumber: "asc" } } });
    const cols: Column[] = [{ key: "no", label: "Academy No.", width: 14 }, { key: "name", label: "Name", width: 26 }, { key: "marks", label: `Marks (max ${n(a.maxMarks)})`, width: 14 }, { key: "flag", label: "Absent/ATC", width: 12 }, { key: "status", label: "Status", width: 12 }];
    await emit(req, res, "marks-register", a.id, { title: "Marks Register", subtitle: `${a.subject.code} · ${a.classGroup.code} · ${a.examType.name} · ${a.title}`, notice: NOTICE, columns: cols, rows: entries.map((e) => ({ no: e.cadet.academyNumber, name: e.cadet.fullName, marks: n(e.marks), flag: e.isAtc ? "ATC" : e.isAbsent ? "ABSENT" : "", status: e.status })) }, f.format);
  }),
);

documentsRouter.get(
  "/grades-register",
  requirePermission("documents.generate"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    const run = await publishedRun(f.runId, req.auth!.permissions.has("results.read_unpublished"), req.auth!);
    const rows = await prisma.subjectResult.findMany({ where: { runId: run.id }, include: { cadet: { select: { academyNumber: true, fullName: true } }, subject: { select: { code: true } } }, orderBy: [{ cadet: { academyNumber: "asc" } }, { subject: { code: "asc" } }] });
    await emit(req, res, "grades-register", run.id, {
      title: "Grades Register", subtitle: run.scopeLabel, notice: run.allPoliciesConfirmed ? NOTICE : `${NOTICE} · NON-CONFIRMED GRADING POLICY`,
      columns: [{ key: "no", label: "Academy No." }, { key: "name", label: "Name", width: 24 }, { key: "subject", label: "Subject" }, { key: "grade", label: "Grade" }, { key: "gp", label: "GP" }],
      rows: rows.map((r) => ({ no: r.cadet.academyNumber, name: r.cadet.fullName, subject: r.subject.code, grade: r.grade ?? "—", gp: n(r.gradePoint) })),
    }, f.format);
  }),
);

documentsRouter.get(
  "/tabulation",
  requirePermission("documents.generate"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    const run = await publishedRun(f.runId, req.auth!.permissions.has("results.read_unpublished"), req.auth!);
    const [rows, sem] = await Promise.all([
      prisma.subjectResult.findMany({ where: { runId: run.id }, include: { cadet: { select: { academyNumber: true, fullName: true } }, subject: { select: { code: true } } } }),
      prisma.semesterResult.findMany({ where: { runId: run.id } }),
    ]);
    const subjects = [...new Set(rows.map((r) => r.subject.code))].sort();
    const by = new Map<string, Record<string, unknown>>();
    for (const r of rows) {
      const o = by.get(r.cadetId) ?? { no: r.cadet.academyNumber, name: r.cadet.fullName, sgpa: n(sem.find((s) => s.cadetId === r.cadetId)?.sgpa) };
      o[r.subject.code] = r.grade ?? (r.incomplete ? "INC" : "—");
      by.set(r.cadetId, o);
    }
    await emit(req, res, "tabulation", run.id, {
      title: "Tabulation Register", subtitle: run.scopeLabel, notice: NOTICE,
      columns: [{ key: "no", label: "Academy No." }, { key: "name", label: "Name", width: 22 }, ...subjects.map((s) => ({ key: s, label: s })), { key: "sgpa", label: "SGPA" }],
      rows: [...by.values()].sort((a, b) => String(a.no).localeCompare(String(b.no))),
    }, f.format);
  }),
);

/** Transcript: only from PUBLISHED data, withheld cadets excluded by the publication step. */
documentsRouter.get(
  "/transcript/:cadetId",
  requirePermission("documents.generate"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    await assertCadetInScope(req.auth!, req.params.cadetId!);
    const cadet = await prisma.cadet.findUnique({ where: { id: req.params.cadetId! } });
    if (!cadet) throw notFound("Cadet not found");
    const v = await prisma.resultPublicationVersion.findMany({ where: { cadetId: cadet.id }, include: { publication: { include: { run: { select: { scopeLabel: true } } } } }, orderBy: { createdAt: "asc" } });
    if (v.length === 0) throw new HttpError(409, "NO_PUBLISHED_RESULTS", "This cadet has no published results; a transcript cannot be generated");
    const rows = v.flatMap((x) => ((x.payload as { subjects?: any[] }).subjects ?? []).map((s) => ({ run: x.publication.run.scopeLabel, subject: s.subject, percent: s.percent, grade: s.grade, gp: s.gradePoint })));
    await prisma.transcriptRecord.create({ data: { cadetId: cadet.id, issuedById: req.auth!.userId } });
    await emit(req, res, "transcript", cadet.id, {
      title: "Academic Transcript", subtitle: `${cadet.academyNumber} · ${cadet.fullName}${cadet.fullNameHindi ? ` (${cadet.fullNameHindi})` : ""}`, notice: NOTICE,
      columns: [{ key: "run", label: "Examination", width: 24 }, { key: "subject", label: "Subject" }, { key: "percent", label: "%" }, { key: "grade", label: "Grade" }, { key: "gp", label: "GP" }], rows,
    }, f.format, cadet.id);
  }),
);

/** Dynamic dossier: rebuilt from live records each time (no manual recreation per semester). */
documentsRouter.get(
  "/dossier/:cadetId",
  requirePermission("documents.generate", "cadet.read"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    const c = await prisma.cadet.findUnique({ where: { id: req.params.cadetId! }, include: { squadron: true, course: true, personal: true, schools: true, statusHistory: { orderBy: { createdAt: "asc" } }, allocations: { include: { classGroup: true }, orderBy: { fromDate: "asc" } } } });
    if (!c) throw notFound("Cadet not found");
    const versions = await prisma.resultPublicationVersion.findMany({ where: { cadetId: c.id }, include: { publication: { include: { run: { select: { scopeLabel: true } } } } } });
    const rows: Record<string, unknown>[] = [
      { section: "Identity", item: "Academy No.", value: c.academyNumber }, { section: "Identity", item: "Name", value: c.fullName }, { section: "Identity", item: "Name (Hindi)", value: c.fullNameHindi },
      { section: "Identity", item: "Father's name", value: c.fatherName }, { section: "Identity", item: "Date of birth", value: c.dateOfBirth }, { section: "Identity", item: "Date of reporting", value: c.dateOfReporting },
      { section: "Identity", item: "Aadhaar", value: c.personal?.aadhaarLast4 ? `XXXX XXXX ${c.personal.aadhaarLast4}` : "" },
      { section: "Placement", item: "Squadron", value: c.squadron?.name }, { section: "Placement", item: "Course", value: c.course?.name }, { section: "Placement", item: "Status", value: c.status },
      ...c.schools.map((s) => ({ section: "School", item: s.schoolName, value: [s.board, s.state, s.yearPassed].filter(Boolean).join(" · ") })),
      ...c.allocations.map((a) => ({ section: "Class history", item: a.classGroup.code, value: `${a.fromDate.toISOString().slice(0, 10)} → ${a.toDate?.toISOString().slice(0, 10) ?? "present"}` })),
      ...c.statusHistory.map((s) => ({ section: "Status history", item: `${s.fromStatus ?? "—"} → ${s.toStatus}`, value: `${s.effectiveOn.toISOString().slice(0, 10)} · ${s.reason}` })),
      ...versions.flatMap((x) => ((x.payload as { subjects?: any[] }).subjects ?? []).map((s) => ({ section: "Published results", item: `${x.publication.run.scopeLabel} · ${s.subject}`, value: `${s.percent ?? "—"}% · ${s.grade ?? "—"}` }))),
    ];
    await prisma.cadetDossier.upsert({ where: { cadetId: c.id }, update: { lastBuiltAt: new Date(), version: { increment: 1 } }, create: { cadetId: c.id, lastBuiltAt: new Date(), version: 1 } });
    await emit(req, res, "dossier", c.id, { title: "Cadet Dossier", subtitle: `${c.academyNumber} · ${c.fullName}`, notice: NOTICE, columns: [{ key: "section", label: "Section" }, { key: "item", label: "Item", width: 26 }, { key: "value", label: "Value", width: 40 }], rows }, f.format, c.id);
  }),
);

documentsRouter.get(
  "/history",
  requirePermission("documents.generate"),
  asyncHandler(async (_req, res) => res.json({ items: await prisma.generatedDocument.findMany({ orderBy: { createdAt: "desc" }, take: 200 }) })),
);
