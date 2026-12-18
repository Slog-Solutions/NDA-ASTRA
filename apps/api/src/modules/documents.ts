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
import { MIME, render, type Column, type Format, type KeyVal, type TableDoc } from "../documents/render.js";

export const documentsRouter = Router();

/** Official NDA templates have not been supplied; every output says so. */
const NOTICE = "TEMPLATE PENDING NDA APPROVAL — NOT AN OFFICIAL DOCUMENT";
const q = z.object({
  format: z.enum(["pdf", "html", "xlsx", "docx", "csv"]).default("pdf"),
  runId: z.string().optional(),
  assessmentId: z.string().optional(),
  preview: z.union([z.boolean(), z.enum(["true", "false", "1", "0"])]).optional(),
});
const isPreviewFlag = (v: unknown) => v === true || v === "true" || v === "1";
const n = (d: unknown) => (d === null || d === undefined ? null : Number(d));
const safeSlug = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "doc";

async function publishedRun(runId: string | undefined, allowUnpublished: boolean, auth: import("../types.js").AuthContext) {
  if (!runId) throw badRequest("runId is required");
  const run = await prisma.resultCompilationRun.findUnique({
    where: { id: runId },
    include: { policyVersion: { include: { policy: true } } },
  });
  if (!run) throw notFound("Result run not found");
  await assertRunInScope(auth, run);
  if (run.state !== "PUBLISHED" && !allowUnpublished) throw forbidden("Official documents can only be generated from PUBLISHED results");
  return run;
}

/** Store the artefact on real generation; skip persistence when preview=true. */
async function emit(
  req: import("express").Request,
  res: import("express").Response,
  kind: string,
  key: string,
  doc: TableDoc,
  format: Format,
  cadetId?: string,
  filenameStem?: string,
  preview = false
) {
  const buf = await render(doc, format);
  if (preview) {
    res.setHeader("Content-Type", MIME[format]);
    res.setHeader("X-Document-Preview", "true");
    res.send(buf);
    return;
  }
  const dir = path.resolve(env.STORAGE_DIR, "documents");
  await fs.mkdir(dir, { recursive: true });
  const rec = await prisma.$transaction(async (tx) => {
    const last = await tx.generatedDocument.findFirst({ where: { kind, title: key }, orderBy: { version: "desc" } });
    const version = (last?.version ?? 0) + 1;
    const file = path.join(dir, `${kind}-${sha256(key).slice(0, 12)}-v${version}.${format}`);
    await fs.writeFile(file, buf);
    const r = await tx.generatedDocument.create({
      data: { kind, title: key, cadetId, filePath: file, sha256: sha256(buf), version, generatedById: req.auth!.userId },
    });
    await audit(req, { action: "document.generated", entityType: "GeneratedDocument", entityId: r.id, after: { kind, key, version, format, sha256: r.sha256 } }, tx);
    return r;
  });
  const dlName = `${safeSlug(filenameStem ?? kind)}-v${rec.version}.${format}`;
  res.setHeader("Content-Type", MIME[format]);
  res.setHeader("Content-Disposition", `attachment; filename="${dlName}"`);
  res.setHeader("X-Document-Version", String(rec.version));
  res.setHeader("X-Document-Sha256", rec.sha256);
  res.send(buf);
}

documentsRouter.get("/", requirePermission("documents.generate"), (_req, res) =>
  res.json({
    notice: NOTICE,
    items: [
      { code: "marks-register", needs: ["assessmentId"] },
      { code: "grades-register", needs: ["runId"] },
      { code: "tabulation", needs: ["runId"] },
      { code: "transcript", needs: ["cadetId"] },
      { code: "dossier", needs: ["cadetId"] },
      { code: "migration", blocked: "Template not supplied (pending decision #16)" },
      { code: "adbd", blocked: "ADBD policy not supplied (pending decision #9)" },
    ],
  })
);

documentsRouter.get(
  "/marks-register",
  requirePermission("documents.generate", "marks.read_all"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    if (!f.assessmentId) throw badRequest("assessmentId is required");
    const a = await prisma.assessment.findUnique({
      where: { id: f.assessmentId },
      include: {
        subject: { include: { department: true } },
        classGroup: { include: { course: true, semester: { include: { academicYear: true } } } },
        examType: true,
      },
    });
    if (!a) throw notFound("Assessment not found");

    const [entries, eligibleCount, activeLock, sched] = await Promise.all([
      prisma.marksEntry.findMany({
        where: { assessmentId: a.id, attempt: 1 },
        include: { cadet: { select: { academyNumber: true, fullName: true, fullNameHindi: true } } },
        orderBy: { cadet: { academyNumber: "asc" } },
      }),
      prisma.cadetClassAllocation.count({ where: { classGroupId: a.classGroupId, toDate: null } }),
      prisma.marksLock.findFirst({ where: { assessmentId: a.id, unlockedAt: null } }),
      prisma.examinationSchedule.findFirst({ where: { semesterId: a.semesterId, subjectId: a.subjectId, examTypeId: a.examTypeId } }),
    ]);
    const isLocked = Boolean(activeLock);
    const entered = entries.filter((e) => e.marks !== null && e.marks !== undefined).length;
    const submitted = entries.filter((e) => e.status === "SUBMITTED").length;
    const absentees = entries.filter((e) => e.isAbsent).length;
    const atc = entries.filter((e) => e.isAtc).length;
    const missing = Math.max(0, eligibleCount - entries.length);

    const cols: Column[] = [
      { key: "sno", label: "S.No.", width: 6, align: "center" },
      { key: "no", label: "Academy No.", width: 12 },
      { key: "name", label: "Cadet Name", width: 24 },
      { key: "hindi", label: "Name (Hindi)", width: 20 },
      { key: "marks", label: `Obtained (/${n(a.maxMarks)})`, width: 14, align: "right" },
      { key: "flag", label: "Absent / ATC", width: 12, align: "center" },
      { key: "status", label: "Entry Status", width: 14, align: "center" },
    ];
    const doc: TableDoc = {
      title: "Official Marks Register",
      subtitle: `${a.subject.code} — ${a.subject.name} · ${a.examType.name} · ${a.title}`,
      docRef: `NDA-MR-${a.subject.code}-${a.classGroup.code}`,
      layout: "landscape",
      notice: NOTICE,
      identity: [
        { label: "Academic Year", value: a.classGroup.semester?.academicYear?.label ?? "—" },
        { label: "Course", value: a.classGroup.course ? `${a.classGroup.course.code} — ${a.classGroup.course.name}` : "—" },
        { label: "Semester", value: a.classGroup.semester?.label ?? "—" },
        { label: "Class Group", value: `${a.classGroup.code} — ${a.classGroup.name}` },
        { label: "Department", value: a.subject.department?.name ?? "—" },
        { label: "Component", value: `${a.category ?? a.examType.name} (Max ${n(a.maxMarks)})` },
        { label: "Exam Date", value: sched?.startsAt ? sched.startsAt.toISOString().slice(0, 10) : "Unscheduled" },
        { label: "Lock Status", value: isLocked ? "LOCKED" : "NOT LOCKED" },
      ],
      columns: cols,
      rows: entries.map((e, idx) => ({
        sno: idx + 1,
        no: e.cadet.academyNumber,
        name: e.cadet.fullName,
        hindi: e.cadet.fullNameHindi ?? "",
        marks: e.marks !== null && e.marks !== undefined ? n(e.marks) : null,
        flag: e.isAtc ? "ATC" : e.isAbsent ? "ABSENT" : "",
        status: e.status,
      })),
      summary: [
        { label: "Eligible Cadets", value: String(eligibleCount) },
        { label: "Marks Entered", value: String(entered) },
        { label: "Submitted", value: String(submitted) },
        { label: "Missing", value: String(missing) },
        { label: "Absentees", value: String(absentees) },
        { label: "ATC", value: String(atc) },
        { label: "Lock State", value: isLocked ? "LOCKED" : "UNLOCKED" },
      ],
      signatures: ["Instructor / Marks Entry Officer", "Head of Department", "Controller of Examinations (Template Pending Approval)"],
    };
    await emit(req, res, "marks-register", a.id, doc, f.format, undefined, `NDA-Marks-${a.subject.code}-${a.classGroup.code}`, isPreviewFlag(f.preview));
  })
);

documentsRouter.get(
  "/grades-register",
  requirePermission("documents.generate"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    const run = await publishedRun(f.runId, req.auth!.permissions.has("results.read_unpublished"), req.auth!);
    const rows = await prisma.subjectResult.findMany({
      where: { runId: run.id },
      include: {
        cadet: { select: { academyNumber: true, fullName: true } },
        subject: { select: { code: true, name: true } },
      },
      orderBy: [{ cadet: { academyNumber: "asc" } }, { subject: { code: "asc" } }],
    });
    const policyLabel = run.policyVersion?.policy
      ? `${run.policyVersion.policy.code} (${run.policyVersion.policy.name})`
      : "—";
    const doc: TableDoc = {
      title: "Academic Grades Register",
      subtitle: `${run.scopeLabel} · Result v${run.version} (${run.state})`,
      docRef: `NDA-GR-v${run.version}`,
      layout: "landscape",
      notice: run.allPoliciesConfirmed ? NOTICE : `${NOTICE} · ILLUSTRATIVE / NON-CONFIRMED GRADING POLICY`,
      identity: [
        { label: "Compilation Scope", value: run.scopeLabel },
        { label: "Result State", value: `${run.state} (v${run.version})` },
        { label: "Grading Policy", value: policyLabel },
        { label: "Total Subject Records", value: String(rows.length) },
      ],
      columns: [
        { key: "sno", label: "S.No.", width: 6, align: "center" },
        { key: "no", label: "Academy No.", width: 12 },
        { key: "name", label: "Cadet Name", width: 24 },
        { key: "subject", label: "Subject Code", width: 12 },
        { key: "subjectName", label: "Subject Name", width: 26 },
        { key: "credits", label: "Credits", width: 8, align: "center" },
        { key: "percent", label: "%", width: 8, align: "right" },
        { key: "grade", label: "Grade", width: 8, align: "center" },
        { key: "gp", label: "GP", width: 8, align: "center" },
        { key: "pass", label: "Result", width: 10, align: "center" },
      ],
      rows: rows.map((r, idx) => ({
        sno: idx + 1,
        no: r.cadet.academyNumber,
        name: r.cadet.fullName,
        subject: r.subject.code,
        subjectName: r.subject.name,
        credits: n(r.credits),
        percent: n(r.percent),
        grade: r.incomplete ? "INC" : r.grade ?? "—",
        gp: n(r.gradePoint),
        pass: r.incomplete ? "INCOMPLETE" : r.isPass === true ? "PASS" : r.isPass === false ? "FAIL" : "—",
      })),
      signatures: ["Compiled By (Result Branch)", "Verified By", "Approved By (Template Pending Approval)"],
    };
    await emit(req, res, "grades-register", run.id, doc, f.format, undefined, `NDA-Grades-${run.scopeLabel}`, isPreviewFlag(f.preview));
  })
);

documentsRouter.get(
  "/tabulation",
  requirePermission("documents.generate"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    const run = await publishedRun(f.runId, req.auth!.permissions.has("results.read_unpublished"), req.auth!);
    const [rows, sem, cum, cls, withheld] = await Promise.all([
      prisma.subjectResult.findMany({
        where: { runId: run.id },
        include: {
          cadet: { select: { academyNumber: true, fullName: true, fullNameHindi: true, squadron: { select: { code: true } } } },
          subject: { select: { code: true, name: true } },
        },
      }),
      prisma.semesterResult.findMany({ where: { runId: run.id } }),
      prisma.cumulativeResult.findMany({ where: { runId: run.id } }),
      run.classGroupId
        ? prisma.classGroup.findUnique({
          where: { id: run.classGroupId },
          include: { course: { include: { stream: true } }, semester: { include: { academicYear: true } } },
        })
        : Promise.resolve(null),
      prisma.resultWithholdingReason.findMany({ where: { runId: run.id, releasedAt: null }, select: { cadetId: true } }),
    ]);

    const whSet = new Set(withheld.map((w) => w.cadetId));
    const subjects = [...new Set(rows.map((r) => r.subject.code))].sort();
    const by = new Map<string, Record<string, unknown>>();
    const semMap = new Map(sem.map((s) => [s.cadetId, s]));
    const cumMap = new Map(cum.map((c) => [c.cadetId, c]));
    const failCadets = new Set(rows.filter((r) => r.isPass === false).map((r) => r.cadetId));
    const creditsByCadet = new Map<string, number>();
    for (const r of rows) {
      if (r.isPass !== false && !r.incomplete && r.credits != null) {
        creditsByCadet.set(r.cadetId, (creditsByCadet.get(r.cadetId) ?? 0) + Number(r.credits));
      }
    }

    for (const r of rows) {
      const sr = semMap.get(r.cadetId);
      const cr = cumMap.get(r.cadetId);
      const isWh = whSet.has(r.cadetId);
      const overall = isWh
        ? "WITHHELD"
        : sr?.incomplete
          ? "INCOMPLETE"
          : failCadets.has(r.cadetId)
            ? "FAIL"
            : sr?.sgpa !== null && sr?.sgpa !== undefined
              ? "PASS"
              : "—";

      const o: Record<string, unknown> = by.get(r.cadetId) ?? {
        no: r.cadet.academyNumber,
        name: r.cadet.fullName,
        hindi: r.cadet.fullNameHindi ?? "",
        sqn: r.cadet.squadron?.code ?? "—",
        credits: creditsByCadet.get(r.cadetId) ?? null,
        sgpa: n(sr?.sgpa),
        cgpa: n(cr?.cgpa),
        status: overall,
      };
      o[r.subject.code] = r.grade ?? (r.incomplete ? "INC" : "—");
      by.set(r.cadetId, o);
    }

    const ordered: Record<string, unknown>[] = [...by.values()]
      .sort((a, b) => String(a.no).localeCompare(String(b.no)))
      .map((row, idx) => ({ sno: idx + 1, ...row }));

    const passed = ordered.filter((r) => r.status === "PASS").length;
    const failed = ordered.filter((r) => r.status === "FAIL").length;
    const incomplete = ordered.filter((r) => r.status === "INCOMPLETE").length;
    const whCount = ordered.filter((r) => r.status === "WITHHELD").length;
    const passPct = ordered.length ? `${Math.round((passed / ordered.length) * 1000) / 10}%` : "—";
    const policyLabel = run.policyVersion?.policy
      ? `${run.policyVersion.policy.code} (${run.policyVersion.policy.name})`
      : "—";

    const doc: TableDoc = {
      title: "Official Tabulation Register (TR)",
      subtitle: `${run.scopeLabel} · Result v${run.version} (${run.state})`,
      docRef: `NDA-TR-${cls?.code ?? "COHORT"}-v${run.version}`,
      layout: "landscape",
      notice: run.allPoliciesConfirmed ? NOTICE : `${NOTICE} · ILLUSTRATIVE UAT GRADING POLICY`,
      identity: [
        { label: "Academic Year", value: cls?.semester?.academicYear?.label ?? "—" },
        { label: "Course", value: cls?.course ? `${cls.course.code} — ${cls.course.name}` : "—" },
        { label: "Academic Stream", value: cls?.course?.stream?.name ?? "—" },
        { label: "Semester", value: cls?.semester?.label ?? "—" },
        { label: "Class Group", value: cls ? `${cls.code} — ${cls.name}` : run.scopeLabel },
        { label: "Grading Policy", value: policyLabel },
      ],
      columns: [
        { key: "sno", label: "S.No.", width: 5, align: "center" },
        { key: "no", label: "Acad No.", width: 9 },
        { key: "name", label: "Cadet Name", width: 20 },
        { key: "hindi", label: "Hindi Name", width: 16 },
        { key: "sqn", label: "Sqn", width: 7, align: "center" },
        ...subjects.map((s) => ({ key: s, label: s, width: 8, align: "center" as const })),
        { key: "credits", label: "Cr", width: 6, align: "center" },
        { key: "sgpa", label: "SGPA", width: 8, align: "center" },
        { key: "cgpa", label: "CGPA", width: 8, align: "center" },
        { key: "status", label: "Result", width: 10, align: "center" },
      ],
      rows: ordered,
      summary: [
        { label: "Total Cadets", value: String(ordered.length) },
        { label: "Passed", value: String(passed) },
        { label: "Failed", value: String(failed) },
        { label: "Incomplete", value: String(incomplete) },
        { label: "Withheld", value: String(whCount) },
        { label: "Pass %", value: passPct },
        { label: "Result Version", value: `v${run.version} (${run.state})` },
      ],
      signatures: ["Tabulator (Academic Branch)", "Verified By (Controller of Examinations)", "Approved By (Principal / DCCI — Pending Approval)"],
    };
    await emit(req, res, "tabulation", run.id, doc, f.format, undefined, `NDA-Tabulation-${cls?.code ?? run.scopeLabel}`, isPreviewFlag(f.preview));
  })
);

/** Transcript: only from PUBLISHED data, withheld cadets excluded by the publication step. */
documentsRouter.get(
  "/transcript/:cadetId",
  requirePermission("documents.generate"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    await assertCadetInScope(req.auth!, req.params.cadetId!);
    const cadet = await prisma.cadet.findUnique({
      where: { id: req.params.cadetId! },
      include: { course: { include: { stream: true } }, squadron: true },
    });
    if (!cadet) throw notFound("Cadet not found");

    const versions = await prisma.resultPublicationVersion.findMany({
      where: { cadetId: cadet.id },
      include: {
        publication: {
          include: {
            run: { include: { policyVersion: { include: { policy: true } } } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });
    if (versions.length === 0) throw new HttpError(409, "NO_PUBLISHED_RESULTS", "This cadet has no published results; a transcript cannot be generated");

    const runIds = versions.map((v) => v.publication.runId);
    const [semResults, cumResults, subjResults, allSubs] = await Promise.all([
      prisma.semesterResult.findMany({ where: { cadetId: cadet.id, runId: { in: runIds } } }),
      prisma.cumulativeResult.findMany({ where: { cadetId: cadet.id, runId: { in: runIds } } }),
      prisma.subjectResult.findMany({ where: { cadetId: cadet.id, runId: { in: runIds } }, include: { subject: { select: { code: true, name: true } } } }),
      prisma.subject.findMany({ select: { code: true, name: true } }),
    ]);

    const semMap = new Map(semResults.map((s) => [s.runId, s]));
    const cumMap = new Map(cumResults.map((c) => [c.runId, c]));
    const subNameByCode = new Map(allSubs.map((s) => [s.code, s.name]));

    let totalEarnedCredits = 0;
    let latestCgpa: number | null = null;
    const sections = versions.map((v) => {
      const run = v.publication.run;
      const sr = semMap.get(run.id);
      const cr = cumMap.get(run.id);
      const sRows = subjResults.filter((r) => r.runId === run.id);
      const payloadSubs = ((v.payload as { subjects?: any[] }).subjects ?? []) as any[];
      const payloadObj = v.payload as { sgpa?: number | null; cgpa?: number | null };

      const rows = payloadSubs.map((ps, idx) => {
        const srMatch = sRows.find((x) => x.subject.code === ps.subject);
        const crVal = ps.credits ?? n(srMatch?.credits);
        return {
          sno: idx + 1,
          code: ps.subject,
          name: ps.subjectName ?? srMatch?.subject.name ?? subNameByCode.get(ps.subject) ?? "—",
          credits: crVal,
          percent: ps.percent ?? n(srMatch?.percent),
          grade: ps.incomplete ? "INC" : ps.grade ?? srMatch?.grade ?? "—",
          gp: ps.gradePoint ?? n(srMatch?.gradePoint),
          status: ps.incomplete ? "INCOMPLETE" : ps.isPass === true || srMatch?.isPass === true ? "PASS" : ps.isPass === false || srMatch?.isPass === false ? "FAIL" : "—",
        };
      });

      const sgpa = payloadObj.sgpa !== undefined ? payloadObj.sgpa : n(sr?.sgpa);
      const cgpa = payloadObj.cgpa !== undefined ? payloadObj.cgpa : n(cr?.cgpa);
      const semAttempted = rows.reduce((s, r) => s + (typeof r.credits === "number" ? r.credits : 0), 0);
      const semEarned = rows.reduce((s, r) => s + (r.status === "PASS" && typeof r.credits === "number" ? r.credits : 0), 0);
      totalEarnedCredits += semEarned;
      if (cgpa !== null && cgpa !== undefined) latestCgpa = cgpa;

      const summary: KeyVal[] = [
        { label: "Credits Attempted", value: semAttempted > 0 ? String(semAttempted) : "—" },
        { label: "Credits Earned", value: semEarned > 0 ? String(semEarned) : "—" },
        { label: "Term SGPA", value: sgpa != null ? sgpa.toFixed(2) : "—" },
        { label: "Cumulative CGPA", value: cgpa != null ? cgpa.toFixed(2) : "—" },
        { label: "Published", value: v.publication.publishedAt.toISOString().slice(0, 10) },
      ];

      return {
        heading: `${run.scopeLabel} (Publication v${v.publication.version})`,
        columns: [
          { key: "sno", label: "S.No.", width: 6, align: "center" as const },
          { key: "code", label: "Code", width: 10 },
          { key: "name", label: "Subject Name", width: 28 },
          { key: "credits", label: "Credits", width: 8, align: "center" as const },
          { key: "percent", label: "%", width: 8, align: "right" as const },
          { key: "grade", label: "Grade", width: 8, align: "center" as const },
          { key: "gp", label: "GP", width: 8, align: "center" as const },
          { key: "status", label: "Result", width: 10, align: "center" as const },
        ],
        rows,
        summary,
      };
    });

    const flatRows = sections.flatMap((sec) => sec.rows.map((r) => ({ run: sec.heading, ...r })));
    const policyName = versions[versions.length - 1]?.publication.run.policyVersion?.policy?.name ?? "Illustrative UAT Policy";

    if (!isPreviewFlag(f.preview)) {
      await prisma.transcriptRecord.create({ data: { cadetId: cadet.id, issuedById: req.auth!.userId } });
    }

    const doc: TableDoc = {
      title: "Academic Transcript",
      subtitle: `${cadet.academyNumber} · ${cadet.fullName}${cadet.fullNameHindi ? ` (${cadet.fullNameHindi})` : ""}`,
      docRef: `NDA-TRANS-${cadet.academyNumber}`,
      layout: "portrait",
      notice: `${NOTICE} · ${policyName}`,
      identity: [
        { label: "Academy Number", value: cadet.academyNumber },
        { label: "Full Name (English)", value: cadet.fullName },
        { label: "Full Name (Hindi)", value: cadet.fullNameHindi ?? "Not recorded" },
        { label: "Course / Batch", value: cadet.course ? `${cadet.course.code} — ${cadet.course.name}` : "—" },
        { label: "Academic Stream", value: cadet.course?.stream?.name ?? "—" },
        { label: "Squadron", value: cadet.squadron?.name ?? "—" },
      ],
      columns: [
        { key: "run", label: "Examination", width: 22 },
        { key: "code", label: "Code", width: 10 },
        { key: "name", label: "Subject", width: 24 },
        { key: "credits", label: "Cr", width: 6 },
        { key: "percent", label: "%", width: 8 },
        { key: "grade", label: "Grade", width: 8 },
        { key: "gp", label: "GP", width: 8 },
      ],
      rows: flatRows,
      sections,
      summary: [
        { label: "Completed Published Semesters", value: String(sections.length) },
        { label: "Total Earned Credits", value: totalEarnedCredits > 0 ? String(totalEarnedCredits) : "—" },
        { label: "Latest Cumulative CGPA", value: latestCgpa !== null ? (latestCgpa as number).toFixed(2) : "—" },
        { label: "Grading Policy", value: policyName },
      ],
      signatures: ["Prepared By (Academic Branch)", "Verified By (Controller of Examinations)", "Registrar / Principal (Template Pending Approval)"],
    };
    await emit(req, res, "transcript", cadet.id, doc, f.format, cadet.id, `NDA-Transcript-Acad-${cadet.academyNumber}`, isPreviewFlag(f.preview));
  })
);

/** Dynamic dossier: rebuilt from live records each time. */
documentsRouter.get(
  "/dossier/:cadetId",
  requirePermission("documents.generate", "cadet.read"),
  asyncHandler(async (req, res) => {
    const f = parse(q, req.query);
    const c = await prisma.cadet.findUnique({
      where: { id: req.params.cadetId! },
      include: {
        squadron: true,
        course: { include: { stream: true } },
        personal: true,
        schools: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
        allocations: { include: { classGroup: true }, orderBy: { fromDate: "asc" } },
      },
    });
    if (!c) throw notFound("Cadet not found");
    const versions = await prisma.resultPublicationVersion.findMany({
      where: { cadetId: c.id },
      include: { publication: { include: { run: { select: { scopeLabel: true } } } } },
    });
    const rows: Record<string, unknown>[] = [
      { section: "Identity", item: "Academy No.", value: c.academyNumber },
      { section: "Identity", item: "Name", value: c.fullName },
      { section: "Identity", item: "Name (Hindi)", value: c.fullNameHindi ?? "—" },
      { section: "Identity", item: "Father's name", value: c.fatherName ?? "—" },
      { section: "Identity", item: "Date of birth", value: c.dateOfBirth },
      { section: "Identity", item: "Date of reporting", value: c.dateOfReporting },
      { section: "Identity", item: "Aadhaar (masked)", value: c.personal?.aadhaarLast4 ? `XXXX XXXX ${c.personal.aadhaarLast4}` : "—" },
      { section: "Placement", item: "Squadron", value: c.squadron?.name ?? "—" },
      { section: "Placement", item: "Course", value: c.course ? `${c.course.code} — ${c.course.name}` : "—" },
      { section: "Placement", item: "Stream", value: c.course?.stream?.name ?? "—" },
      { section: "Placement", item: "Status", value: c.status },
      ...c.schools.map((s) => ({ section: "School", item: s.schoolName, value: [s.board, s.state, s.yearPassed].filter(Boolean).join(" · ") })),
      ...c.allocations.map((a) => ({ section: "Class history", item: a.classGroup.code, value: `${a.fromDate.toISOString().slice(0, 10)} -> ${a.toDate?.toISOString().slice(0, 10) ?? "present"}` })),
      ...c.statusHistory.map((s) => ({ section: "Status history", item: `${s.fromStatus ?? "—"} -> ${s.toStatus}`, value: `${s.effectiveOn.toISOString().slice(0, 10)} · ${s.reason}` })),
      ...versions.flatMap((x) =>
        ((x.payload as { subjects?: any[] }).subjects ?? []).map((s) => ({
          section: "Published results",
          item: `${x.publication.run.scopeLabel} · ${s.subject}`,
          value: `${s.percent ?? "—"}% · ${s.grade ?? "—"}`,
        }))
      ),
    ];
    if (!isPreviewFlag(f.preview)) {
      await prisma.cadetDossier.upsert({
        where: { cadetId: c.id },
        update: { lastBuiltAt: new Date(), version: { increment: 1 } },
        create: { cadetId: c.id, lastBuiltAt: new Date(), version: 1 },
      });
    }
    const doc: TableDoc = {
      title: "Comprehensive Cadet Dossier",
      subtitle: `${c.academyNumber} · ${c.fullName}${c.fullNameHindi ? ` (${c.fullNameHindi})` : ""}`,
      docRef: `NDA-DOSSIER-${c.academyNumber}`,
      layout: "portrait",
      notice: NOTICE,
      identity: [
        { label: "Academy Number", value: c.academyNumber },
        { label: "Full Name", value: c.fullName },
        { label: "Hindi Name", value: c.fullNameHindi ?? "Not recorded" },
        { label: "Course & Stream", value: c.course ? `${c.course.code} (${c.course.stream?.name ?? "—"})` : "—" },
      ],
      columns: [
        { key: "section", label: "Section", width: 16 },
        { key: "item", label: "Attribute", width: 26 },
        { key: "value", label: "Recorded Value", width: 40 },
      ],
      rows,
      signatures: ["Academic Branch", "Commandant's Secretariat (Template Pending Approval)"],
    };
    await emit(req, res, "dossier", c.id, doc, f.format, c.id, `NDA-Dossier-Acad-${c.academyNumber}`, isPreviewFlag(f.preview));
  })
);

documentsRouter.get(
  "/history",
  requirePermission("documents.generate"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.generatedDocument.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const out = await Promise.all(
      items.map(async (it) => {
        let retained = false;
        try {
          await fs.access(it.filePath);
          retained = true;
        } catch {
          retained = false;
        }
        return { ...it, retained };
      })
    );
    res.json({ items: out });
  })
);

documentsRouter.get(
  "/history/:id/download",
  requirePermission("documents.generate"),
  asyncHandler(async (req, res) => {
    const rec = await prisma.generatedDocument.findUnique({ where: { id: req.params.id! } });
    if (!rec) throw notFound("Generated document version not found");
    let buf: Buffer;
    try {
      buf = await fs.readFile(rec.filePath);
    } catch {
      throw notFound("The retained file for this historical document version is no longer available on disk");
    }
    const ext = (path.extname(rec.filePath).slice(1) || "pdf") as Format;
    res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${safeSlug(rec.kind)}-v${rec.version}.${ext}"`);
    res.setHeader("X-Document-Sha256", rec.sha256);
    res.send(buf);
  })
);
