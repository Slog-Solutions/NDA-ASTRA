import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, forbidden, HttpError, notFound, parse, badRequest } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { assertCadetInScope, assertRunInScope, cadetScopeWhere } from "../policies/cadetScope.js";
import { FORMATS, MIME, render, type Column, type Format, type TableDoc } from "../documents/render.js";

export const reportsRouter = Router();

const filtersSchema = z.object({
  runId: z.string().optional(),
  classGroupId: z.string().optional(),
  courseId: z.string().optional(),
  squadronId: z.string().optional(),
  cadetId: z.string().optional(),
  subjectId: z.string().optional(),
  status: z.string().optional(),
  assessmentId: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  /** low-CGPA cut-off must be supplied by the user — no threshold is assumed */
  threshold: z.coerce.number().optional(),
  format: z.enum(["json", "csv", "xlsx", "html", "pdf", "docx"]).default("json"),
});
type Filters = z.infer<typeof filtersSchema>;

interface ReportDef {
  code: string;
  title: string;
  group: "academic" | "performance" | "demographic" | "exception";
  /** academic-operations report (registration, allocation, workload, timetables): visible to reports.academic holders */
  ops?: boolean;
  needsRun?: boolean;
  needs?: (keyof Filters)[];
  /** reason the report cannot be produced until NDA decides policy */
  blocked?: string;
  columns: Column[];
  build: (f: Filters, req: Request) => Promise<{ rows: Record<string, unknown>[]; meta?: Record<string, string>; subtitle?: string }>;
}

const n = (d: unknown) => (d === null || d === undefined ? null : Number(d));

/** Result-based reports may only read PUBLISHED runs unless the caller may see unpublished results. */
async function runFor(f: Filters, req: Request) {
  if (!f.runId) throw badRequest("runId is required for this report");
  const run = await prisma.resultCompilationRun.findUnique({ where: { id: f.runId } });
  if (!run) throw notFound("Result run not found");
  await assertRunInScope(req.auth!, run);
  if (run.state !== "PUBLISHED" && !req.auth!.permissions.has("results.read_unpublished"))
    throw forbidden("This result has not been published and you may not view unpublished results");
  return run;
}
const runMeta = (run: Awaited<ReturnType<typeof runFor>>): Record<string, string> => ({
  Run: run.scopeLabel, State: run.state, Policy: ((run.snapshot as { policies?: { name: string; version: number; status: string }[] } | null)?.policies ?? []).map((p) => `${p.name} v${p.version} (${p.status})`).join("; ") || "—",
  ...(!run.allPoliciesConfirmed ? { Notice: "NON-CONFIRMED POLICY — preview only" } : {}),
});

const cadetWhere = (f: Filters) => ({
  ...(f.courseId ? { courseId: f.courseId } : {}), ...(f.squadronId ? { squadronId: f.squadronId } : {}), ...(f.status ? { status: f.status as never } : {}),
  ...(f.classGroupId ? { allocations: { some: { classGroupId: f.classGroupId, toDate: null } } } : {}),
});

const cadetCols: Column[] = [
  { key: "academyNumber", label: "Academy No.", width: 12 }, { key: "name", label: "Name", width: 22 }, { key: "nameHindi", label: "Name (Hindi)", width: 18 },
  { key: "squadron", label: "Squadron", width: 12 }, { key: "course", label: "Course", width: 14 }, { key: "status", label: "Status", width: 10 },
];

async function cadetsWith(f: Filters, req: Request) {
  const scope = await cadetScopeWhere(req.auth!); // instructors only ever report on their own cadets
  return prisma.cadet.findMany({
    where: scope ? { AND: [cadetWhere(f), scope] } : cadetWhere(f), orderBy: { academyNumber: "asc" },
    include: { squadron: { select: { code: true } }, course: { select: { code: true } }, personal: true, schools: { orderBy: { id: "desc" }, take: 1 }, statusHistory: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
}
const cadetRow = (c: Awaited<ReturnType<typeof cadetsWith>>[number]) => ({
  academyNumber: c.academyNumber, name: c.fullName, nameHindi: c.fullNameHindi, squadron: c.squadron?.code, course: c.course?.code, status: c.status,
  state: c.personal?.state, country: c.personal?.country, school: c.schools[0]?.schoolName, hindiStudied: c.personal?.hindiStudied,
});

function groupCount(rows: Record<string, unknown>[], key: string, label: string) {
  const m = new Map<string, number>();
  for (const r of rows) { const k = String(r[key] ?? "(not recorded)"); m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, v]) => ({ [label]: k, cadets: v }));
}

async function subjectRows(runId: string) {
  return prisma.subjectResult.findMany({ where: { runId }, include: { cadet: { select: { id: true, academyNumber: true, fullName: true, squadron: { select: { code: true } } } }, subject: { select: { code: true, name: true } } }, orderBy: [{ cadet: { academyNumber: "asc" } }, { subject: { code: "asc" } }] });
}

export const REPORTS: ReportDef[] = [
  { ops: true, code: "cadet-list", title: "Cadet list", group: "academic", columns: cadetCols,
    build: async (f, req) => ({ rows: (await cadetsWith(f, req)).map(cadetRow) }) },
  { ops: true, code: "demographics-state", title: "State-wise cadets", group: "demographic", columns: [{ key: "state", label: "State" }, { key: "cadets", label: "Cadets" }],
    build: async (f, req) => ({ rows: groupCount((await cadetsWith(f, req)).map(cadetRow), "state", "state") }) },
  { ops: true, code: "demographics-school", title: "School-wise cadets", group: "demographic", columns: [{ key: "school", label: "School", width: 30 }, { key: "cadets", label: "Cadets" }],
    build: async (f, req) => ({ rows: groupCount((await cadetsWith(f, req)).map(cadetRow), "school", "school") }) },
  { ops: true, code: "demographics-country", title: "Foreign-country-wise cadets", group: "demographic", columns: [{ key: "country", label: "Country" }, { key: "cadets", label: "Cadets" }],
    build: async (f, req) => ({ rows: groupCount((await cadetsWith(f, req)).map(cadetRow), "country", "country") }) },
  { ops: true, code: "hindi-studied", title: "Cadets who studied Hindi", group: "demographic", columns: cadetCols,
    build: async (f, req) => ({ rows: (await cadetsWith(f, req)).map(cadetRow).filter((r) => r.hindiStudied === true) }) },
  { ops: true, code: "relegated", title: "Relegated cadets", group: "exception",
    columns: [...cadetCols.slice(0, 2), { key: "since", label: "Effective" }, { key: "reason", label: "Reason", width: 30 }],
    build: async (f, req) => {
      const scope = await cadetScopeWhere(req.auth!);
      const cs = await prisma.cadet.findMany({ where: { AND: [{ ...cadetWhere({ ...f, status: undefined }), status: "RELEGATED" }, scope ?? {}] }, include: { statusHistory: { where: { toStatus: "RELEGATED" }, orderBy: { createdAt: "desc" }, take: 1 } }, orderBy: { academyNumber: "asc" } });
      return { rows: cs.map((c) => ({ academyNumber: c.academyNumber, name: c.fullName, since: c.statusHistory[0]?.effectiveOn, reason: c.statusHistory[0]?.reason })) };
    } },
  { code: "absentees", title: "Absentee / ATC report", group: "exception",
    columns: [{ key: "academyNumber", label: "Academy No." }, { key: "name", label: "Name", width: 22 }, { key: "kind", label: "Kind" }, { key: "subject", label: "Subject" }, { key: "assessment", label: "Assessment", width: 18 }, { key: "class", label: "Class" }, { key: "at", label: "Recorded" }],
    build: async (f, req) => {
      const scope = await cadetScopeWhere(req.auth!);
      const rec = await prisma.absenteeRecord.findMany({
        where: { ...(f.from || f.to ? { createdAt: { ...(f.from ? { gte: f.from } : {}), ...(f.to ? { lte: f.to } : {}) } } : {}), entry: { ...(scope ? { cadet: scope } : {}), ...(f.assessmentId ? { assessmentId: f.assessmentId } : {}), assessment: { ...(f.classGroupId ? { classGroupId: f.classGroupId } : {}), ...(f.subjectId ? { subjectId: f.subjectId } : {}) } } },
        include: { entry: { include: { cadet: { select: { academyNumber: true, fullName: true } }, assessment: { select: { title: true, subject: { select: { code: true } }, classGroup: { select: { code: true } } } } } } }, orderBy: { createdAt: "desc" }, take: 5000,
      });
      return { rows: rec.map((r) => ({ academyNumber: r.entry.cadet.academyNumber, name: r.entry.cadet.fullName, kind: r.kind, subject: r.entry.assessment.subject.code, assessment: r.entry.assessment.title, class: r.entry.assessment.classGroup.code, at: r.createdAt })) };
    } },
  { code: "merit", title: "Merit list", group: "performance", needsRun: true,
    columns: [{ key: "rank", label: "Rank" }, { key: "academyNumber", label: "Academy No." }, { key: "name", label: "Name", width: 24 }, { key: "squadron", label: "Squadron" }, { key: "sgpa", label: "SGPA" }],
    build: async (f, req) => {
      const run = await runFor(f, req);
      const sem = await prisma.semesterResult.findMany({ where: { runId: run.id, sgpa: { not: null } } });
      const cadets = new Map((await prisma.cadet.findMany({ where: { id: { in: sem.map((s) => s.cadetId) } }, include: { squadron: { select: { code: true } } } })).map((c) => [c.id, c]));
      const wh = new Set((await prisma.resultWithholdingReason.findMany({ where: { runId: run.id, releasedAt: null } })).map((w) => w.cadetId)); // withheld cadets never appear in merit
      const sorted = sem.filter((s) => !wh.has(s.cadetId)).map((s) => ({ s, c: cadets.get(s.cadetId)! })).sort((a, b) => Number(b.s.sgpa) - Number(a.s.sgpa) || a.c.academyNumber.localeCompare(b.c.academyNumber));
      let prev: number | null = null; let rank = 0;
      const rows = sorted.map((x, i) => { if (Number(x.s.sgpa) !== prev) { rank = i + 1; prev = Number(x.s.sgpa); } return { rank, academyNumber: x.c.academyNumber, name: x.c.fullName, squadron: x.c.squadron?.code, sgpa: n(x.s.sgpa) }; });
      return { rows, meta: { ...runMeta(run), "Ties": "Equal SGPA share a rank (tie rule pending NDA)", "Excluded": "cadets with incomplete results" } };
    } },
  { code: "failures", title: "Failure report", group: "exception", needsRun: true,
    columns: [{ key: "academyNumber", label: "Academy No." }, { key: "name", label: "Name", width: 24 }, { key: "subject", label: "Subject" }, { key: "percent", label: "%" }, { key: "grade", label: "Grade" }],
    build: async (f, req) => { const run = await runFor(f, req); return { meta: runMeta(run), rows: (await subjectRows(run.id)).filter((r) => r.isPass === false).map((r) => ({ academyNumber: r.cadet.academyNumber, name: r.cadet.fullName, subject: r.subject.code, percent: n(r.percent), grade: r.grade })) }; } },
  { code: "low-cgpa", title: "Low SGPA/CGPA report", group: "exception", needsRun: true, needs: ["threshold"],
    columns: [{ key: "academyNumber", label: "Academy No." }, { key: "name", label: "Name", width: 24 }, { key: "sgpa", label: "SGPA" }],
    build: async (f, req) => {
      if (f.threshold === undefined) throw badRequest("threshold is required — no cut-off is assumed");
      const run = await runFor(f, req);
      const sem = await prisma.semesterResult.findMany({ where: { runId: run.id, sgpa: { lt: f.threshold } } });
      const cadets = new Map((await prisma.cadet.findMany({ where: { id: { in: sem.map((s) => s.cadetId) } } })).map((c) => [c.id, c]));
      return { meta: { ...runMeta(run), Threshold: String(f.threshold) }, rows: sem.map((s) => ({ academyNumber: cadets.get(s.cadetId)!.academyNumber, name: cadets.get(s.cadetId)!.fullName, sgpa: n(s.sgpa) })).sort((a, b) => (a.sgpa ?? 0) - (b.sgpa ?? 0)) };
    } },
  { code: "withheld", title: "Withheld results", group: "exception", needsRun: true,
    columns: [{ key: "academyNumber", label: "Academy No." }, { key: "name", label: "Name", width: 24 }, { key: "reason", label: "Reason", width: 34 }, { key: "since", label: "Since" }, { key: "released", label: "Released" }],
    build: async (f, req) => {
      const run = await runFor(f, req);
      const w = await prisma.resultWithholdingReason.findMany({ where: { runId: run.id } });
      const cadets = new Map((await prisma.cadet.findMany({ where: { id: { in: w.map((x) => x.cadetId) } } })).map((c) => [c.id, c]));
      return { meta: runMeta(run), rows: w.map((x) => ({ academyNumber: cadets.get(x.cadetId)!.academyNumber, name: cadets.get(x.cadetId)!.fullName, reason: x.reason, since: x.setAt, released: x.releasedAt })) };
    } },
  { code: "subject-wise", title: "Subject-wise performance", group: "academic", needsRun: true,
    columns: [{ key: "subject", label: "Subject" }, { key: "name", label: "Name", width: 24 }, { key: "assessed", label: "Assessed" }, { key: "average", label: "Avg %" }, { key: "passed", label: "Passed" }, { key: "failed", label: "Failed" }, { key: "incomplete", label: "Incomplete" }],
    build: async (f, req) => {
      const run = await runFor(f, req); const rows = await subjectRows(run.id); const by = new Map<string, typeof rows>();
      for (const r of rows) by.set(r.subject.code, [...(by.get(r.subject.code) ?? []), r]);
      return { meta: runMeta(run), rows: [...by].map(([code, rs]) => { const done = rs.filter((r) => r.percent !== null); return { subject: code, name: rs[0]!.subject.name, assessed: done.length, average: done.length ? Math.round((done.reduce((s, r) => s + Number(r.percent), 0) / done.length) * 100) / 100 : null, passed: rs.filter((r) => r.isPass === true).length, failed: rs.filter((r) => r.isPass === false).length, incomplete: rs.filter((r) => r.incomplete).length }; }) };
    } },
  { code: "squadron-wise", title: "Squadron-wise performance", group: "academic", needsRun: true,
    columns: [{ key: "squadron", label: "Squadron" }, { key: "cadets", label: "Cadets with SGPA" }, { key: "average", label: "Avg SGPA" }, { key: "min", label: "Min" }, { key: "max", label: "Max" }],
    build: async (f, req) => {
      const run = await runFor(f, req);
      const sem = await prisma.semesterResult.findMany({ where: { runId: run.id, sgpa: { not: null } } });
      const cadets = new Map((await prisma.cadet.findMany({ where: { id: { in: sem.map((s) => s.cadetId) } }, include: { squadron: { select: { code: true } } } })).map((c) => [c.id, c]));
      const by = new Map<string, number[]>();
      for (const s of sem) { const k = cadets.get(s.cadetId)?.squadron?.code ?? "(none)"; by.set(k, [...(by.get(k) ?? []), Number(s.sgpa)]); }
      return { meta: runMeta(run), rows: [...by].map(([k, v]) => ({ squadron: k, cadets: v.length, average: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100, min: Math.min(...v), max: Math.max(...v) })).sort((a, b) => b.average - a.average) };
    } },
  { code: "course-wise", title: "Course / class performance", group: "academic", needsRun: true,
    columns: [{ key: "scope", label: "Scope", width: 24 }, { key: "cadets", label: "Cadets" }, { key: "completed", label: "SGPA computed" }, { key: "average", label: "Avg SGPA" }],
    build: async (f, req) => {
      const run = await runFor(f, req); const sem = await prisma.semesterResult.findMany({ where: { runId: run.id } }); const ok = sem.filter((s) => s.sgpa !== null);
      return { meta: runMeta(run), rows: [{ scope: run.scopeLabel, cadets: sem.length, completed: ok.length, average: ok.length ? Math.round((ok.reduce((s, r) => s + Number(r.sgpa), 0) / ok.length) * 100) / 100 : null }] };
    } },
  { code: "cadet-wise", title: "Cadet-wise result", group: "academic", needsRun: true, needs: ["cadetId"],
    columns: [{ key: "subject", label: "Subject" }, { key: "credits", label: "Credits" }, { key: "percent", label: "%" }, { key: "grade", label: "Grade" }, { key: "gradePoint", label: "GP" }, { key: "note", label: "Note", width: 26 }],
    build: async (f, req) => {
      if (!f.cadetId) throw badRequest("cadetId is required");
      const run = await runFor(f, req);
      return { meta: runMeta(run), rows: (await subjectRows(run.id)).filter((r) => r.cadetId === f.cadetId).map((r) => ({ subject: r.subject.code, credits: n(r.credits), percent: n(r.percent), grade: r.grade, gradePoint: n(r.gradePoint), note: r.reason })) };
    } },
  { code: "end-of-term", title: "End-of-term result sheet", group: "academic", needsRun: true,
    columns: [{ key: "academyNumber", label: "Academy No." }, { key: "name", label: "Name", width: 24 }, { key: "subject", label: "Subject" }, { key: "percent", label: "%" }, { key: "grade", label: "Grade" }, { key: "sgpa", label: "SGPA" }],
    build: async (f, req) => {
      const run = await runFor(f, req); const sem = new Map((await prisma.semesterResult.findMany({ where: { runId: run.id } })).map((s) => [s.cadetId, n(s.sgpa)]));
      return { meta: runMeta(run), rows: (await subjectRows(run.id)).map((r) => ({ academyNumber: r.cadet.academyNumber, name: r.cadet.fullName, subject: r.subject.code, percent: n(r.percent), grade: r.grade ?? (r.incomplete ? "INCOMPLETE" : ""), sgpa: sem.get(r.cadetId) })) };
    } },
  { code: "academic-history", title: "Cadet academic history (published results)", group: "academic", needs: ["cadetId"],
    columns: [{ key: "run", label: "Result run", width: 24 }, { key: "published", label: "Published" }, { key: "subject", label: "Subject" }, { key: "percent", label: "%" }, { key: "grade", label: "Grade" }],
    build: async (f, req) => {
      if (!f.cadetId) throw badRequest("cadetId is required");
      await assertCadetInScope(req.auth!, f.cadetId);
      const v = await prisma.resultPublicationVersion.findMany({ where: { cadetId: f.cadetId }, include: { publication: { include: { run: { select: { scopeLabel: true } } } } }, orderBy: { createdAt: "asc" } });
      return { rows: v.flatMap((x) => ((x.payload as { subjects?: any[] }).subjects ?? []).map((s) => ({ run: x.publication.run.scopeLabel, published: x.publication.publishedAt, subject: s.subject, percent: s.percent, grade: s.grade }))) };
    } },
  { code: "best-5", title: "Best 5 report", group: "performance", blocked: "Selection rule not supplied by NDA (pending decision #11)", columns: [], build: async () => ({ rows: [] }) },
  { code: "torch-list", title: "Torch list", group: "performance", blocked: "Torch List policy not supplied by NDA (pending decision #10)", columns: [], build: async () => ({ rows: [] }) },
];

/** reports.view = every report; reports.academic = academic-operations reports only (never marks/result reports). */
const visibleReports = (req: Request) => (req.auth!.permissions.has("reports.view") ? REPORTS : req.auth!.permissions.has("reports.academic") ? REPORTS.filter((r) => r.ops) : []);

reportsRouter.get(
  "/",
  requireAnyPermission("reports.view", "reports.academic"),
  (req, res) => res.json({ items: visibleReports(req).map((r) => ({ code: r.code, title: r.title, group: r.group, needsRun: !!r.needsRun, needs: r.needs ?? [], blocked: r.blocked ?? null, formats: FORMATS })) }),
);

reportsRouter.get(
  "/:code",
  requireAnyPermission("reports.view", "reports.academic"),
  asyncHandler(async (req, res) => {
    const def = REPORTS.find((r) => r.code === req.params.code);
    if (def && !visibleReports(req).includes(def)) throw forbidden("This report needs the reports.view permission");
    if (!def) throw notFound("Unknown report");
    if (def.blocked) throw new HttpError(501, "POLICY_BLOCKED", `Policy Configuration Required: ${def.blocked}`);
    const f = parse(filtersSchema, req.query);
    if (f.format !== "json" && !req.auth!.permissions.has("reports.export")) throw forbidden("Exporting reports requires reports.export");
    const out = await def.build(f, req);
    const doc: TableDoc = {
      title: def.title, subtitle: out.subtitle, meta: { ...(out.meta ?? {}), Generated: new Date().toISOString().slice(0, 16).replace("T", " "), "Generated by": req.auth!.displayName },
      notice: out.meta?.Notice, columns: def.columns, rows: out.rows,
    };
    if (f.format === "json") return res.json(doc);
    const buf = await render(doc, f.format as Format);
    await prisma.$transaction(async (tx) => {
      await tx.reportGenerationJob.create({ data: { reportCode: def.code, format: f.format, params: f as never, state: "SUCCEEDED", requestedById: req.auth!.userId, finishedAt: new Date() } });
      await audit(req, { action: "report.exported", entityType: "Report", entityId: def.code, after: { format: f.format, rows: out.rows.length, filters: { ...f, format: undefined } } }, tx);
    });
    res.setHeader("Content-Type", MIME[f.format as Format]);
    res.setHeader("Content-Disposition", `attachment; filename="${def.code}.${f.format}"`);
    res.send(buf);
  }),
);
