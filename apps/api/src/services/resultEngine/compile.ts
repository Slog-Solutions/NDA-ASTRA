import type { Request } from "express";
import {
  ACTIVE_STATES, CumulativeResultService, PolicyConfigurationRequired, SemesterResultService, SubjectResultService,
  type AssessmentScore, type GradingPolicy, type ResultState, type SubjectComputed, type SubjectScoreInput,
} from "@nda/academic-domain";
import { prisma } from "../../db.js";
import { HttpError, badRequest, conflict, notFound } from "../../http.js";
import { logger } from "../../logger.js";
import { sha256, stableStringify } from "../../security/crypto.js";
import { audit } from "../audit.js";
import { transitionRun } from "./lifecycle.js";
import { buildReport, inputHash, loadContext, type CompilationContext } from "./validation.js";

const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));
const scopeKeyOf = (classGroupId: string, semesterId: string) => `${classGroupId}:${semesterId}`;

// ───────────────────────── Scope expansion ─────────────────────────
export interface ScopeFilter { classGroupId?: string; courseId?: string; streamId?: string; semesterId?: string; academicYearId?: string }


const scopeMismatch = (m: string, d?: unknown) => new HttpError(422, "SCOPE_MISMATCH", m, d);

/**
 * The selected filters must be mutually consistent (checked against the real mappings, never silently widened/narrowed):
 * course ↔ stream, class ↔ course/stream, class ↔ semester, semester ↔ academic year.
 */
async function assertScopeConsistent(f: ScopeFilter) {
  const [cls, course, sem] = await Promise.all([
    f.classGroupId ? prisma.classGroup.findUnique({ where: { id: f.classGroupId }, select: { id: true, code: true, active: true, courseId: true, semesterId: true, course: { select: { code: true, streamId: true } }, semester: { select: { label: true, academicYearId: true } } } }) : null,
    f.courseId ? prisma.academyCourse.findUnique({ where: { id: f.courseId }, select: { code: true, streamId: true } }) : null,
    f.semesterId ? prisma.semester.findUnique({ where: { id: f.semesterId }, select: { label: true, academicYearId: true } }) : null,
  ]);
  if (f.courseId && !course) throw scopeMismatch("The selected course does not exist");
  if (f.semesterId && !sem) throw scopeMismatch("The selected semester does not exist");
  if (course && f.streamId && course.streamId !== f.streamId) throw scopeMismatch(`Course ${course.code} does not belong to the selected stream`);
  if (sem && f.academicYearId && sem.academicYearId !== f.academicYearId) throw scopeMismatch(`Semester ${sem.label} does not belong to the selected academic year`);
  if (cls) {
    if (!cls.active) throw notFound("Class not found or inactive");
    if (f.courseId && cls.courseId !== f.courseId) throw scopeMismatch(`Class ${cls.code} does not belong to the selected course`);
    if (f.streamId && cls.course.streamId !== f.streamId) throw scopeMismatch(`Class ${cls.code} does not belong to the selected stream`);
    if (f.semesterId && cls.semesterId && cls.semesterId !== f.semesterId) throw scopeMismatch(`Class ${cls.code} is mapped to ${cls.semester?.label ?? "another semester"}, not the selected semester`);
    if (f.academicYearId && cls.semester && cls.semester.academicYearId !== f.academicYearId) throw scopeMismatch(`Class ${cls.code} is not part of the selected academic year`);
  }
}

/** Resolve year / course / stream / semester / class filters into (class, semester) compilation scopes. One run per scope. */
export async function expandScope(f: ScopeFilter) {
  if (!f.classGroupId && !f.courseId && !f.streamId && !f.semesterId && !f.academicYearId) throw badRequest("Provide at least one of classGroupId, courseId, streamId, semesterId, academicYearId");
  await assertScopeConsistent(f);
  const classes = await prisma.classGroup.findMany({
    where: {
      active: true,
      ...(f.classGroupId ? { id: f.classGroupId } : {}), ...(f.courseId ? { courseId: f.courseId } : {}), ...(f.streamId ? { course: { streamId: f.streamId } } : {}),
      ...(f.semesterId ? { OR: [{ semesterId: f.semesterId }, { semesterId: null }] } : {}), ...(f.academicYearId ? { semester: { academicYearId: f.academicYearId } } : {}),
    },
    select: { id: true, code: true, semesterId: true }, orderBy: { code: "asc" }, take: 200,
  });
  if (f.classGroupId && classes.length === 0) throw notFound("Class not found or inactive");
  if (classes.length === 0) throw scopeMismatch("No active class matches the selected Academic Year / Course / Stream / Semester combination. Choose a combination that exists in the class structure.");
  const scopes: { classGroupId: string; semesterId: string; classCode: string }[] = [];
  const skipped: { classGroupId: string; classCode: string; reason: string }[] = [];
  for (const c of classes) {
    const semesterId = c.semesterId ?? f.semesterId;
    if (!semesterId) { skipped.push({ classGroupId: c.id, classCode: c.code, reason: "Class has no semester; pass semesterId" }); continue; }
    if (f.semesterId && c.semesterId && c.semesterId !== f.semesterId) { skipped.push({ classGroupId: c.id, classCode: c.code, reason: "Class belongs to a different semester" }); continue; }
    scopes.push({ classGroupId: c.id, semesterId, classCode: c.code });
  }
  return { scopes, skipped };
}

// ───────────────────────── Run creation ─────────────────────────
export interface CreateRunsInput {
  scopes: { classGroupId: string; semesterId: string }[];
  defaultPolicyVersionId: string | null;
  idempotencyKey: string;
  replaceRunId?: string | null;
  async: boolean;
}

export async function createRuns(req: Request, p: CreateRunsInput) {
  if (p.replaceRunId && p.scopes.length !== 1) throw badRequest("replaceRunId can only be used when compiling a single class");
  if (p.defaultPolicyVersionId) {
    const pv = await prisma.policyVersion.findUnique({ where: { id: p.defaultPolicyVersionId } });
    if (!pv || pv.status === "RETIRED") throw new HttpError(422, "POLICY_UNAVAILABLE", "The selected grading policy version does not exist or is retired");
  }
  const created: { id: string; replayed: boolean }[] = [];
  for (const s of p.scopes) {
    const key = `${p.idempotencyKey}:${s.classGroupId}`;
    const scopeKey = scopeKeyOf(s.classGroupId, s.semesterId);
    const r = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"run-scope:" + scopeKey}, 0))`; // two simultaneous requests cannot both pass the checks below
      const dup = await tx.resultCompilationRun.findUnique({ where: { idempotencyKey: key } });
      if (dup) return { id: dup.id, replayed: true };
      const cls = await tx.classGroup.findUnique({ where: { id: s.classGroupId }, select: { code: true } });
      const sem = await tx.semester.findUnique({ where: { id: s.semesterId }, select: { label: true } });
      if (!cls || !sem) throw notFound("Class or semester not found");
      const active = await tx.resultCompilationRun.findMany({ where: { scopeKey, state: { in: ACTIVE_STATES as never[] } } });
      if (active.length) {
        const target = p.replaceRunId ? active.find((a) => a.id === p.replaceRunId) : undefined;
        if (!target) throw conflict("A result run for this class and semester is already in progress. Pass replaceRunId to supersede it, or finish/withdraw it first.", { runIds: active.map((a) => ({ id: a.id, state: a.state })) }, "ACTIVE_RUN_EXISTS");
        if (target.state === "MODERATION_PENDING") throw conflict("Resolve the pending moderation request before replacing this run", undefined, "MODERATION_PENDING");
        await transitionRun(tx, target.id, "SUPERSEDED", { actorId: req.auth!.userId, reason: `Replaced by a new compilation (${key})` });
      } else if (p.replaceRunId) throw conflict("replaceRunId does not refer to an active run for this scope", undefined, "NOT_ACTIVE");
      const last = await tx.resultCompilationRun.findFirst({ where: { scopeKey }, orderBy: { version: "desc" } });
      const run = await tx.resultCompilationRun.create({
        data: {
          scopeLabel: `${cls.code} / ${sem.label}`, classGroupId: s.classGroupId, semesterId: s.semesterId, scopeKey, version: (last?.version ?? 0) + 1, supersedesRunId: p.replaceRunId ?? null,
          policyVersionId: p.defaultPolicyVersionId, state: "PENDING", snapshotHash: "pending", snapshot: {}, idempotencyKey: key, startedById: req.auth!.userId, stage: "QUEUED",
        },
      });
      await audit(req, { action: "results.compile_requested", entityType: "ResultCompilationRun", entityId: run.id, after: { scopeKey, version: run.version, defaultPolicyVersionId: p.defaultPolicyVersionId } }, tx);
      return { id: run.id, replayed: false };
    });
    created.push(r);
  }
  const fresh = created.filter((c) => !c.replayed).map((c) => c.id);
  if (p.async) {
    // internal job: runs in-process, state/progress persisted in the database; no external queue
    setImmediate(async () => { for (const id of fresh) await executeRun(id).catch((e) => logger.error({ err: e, runId: id }, "compilation job crashed")); });
  } else {
    for (const id of fresh) await executeRun(id);
  }
  return created;
}

// ───────────────────────── Execution ─────────────────────────
const stage = (id: string, stageName: string, pct: number) => prisma.resultCompilationRun.update({ where: { id }, data: { stage: stageName, progressPct: pct } });

function scoresFor(ctx: CompilationContext, policy: GradingPolicy, cadetId: string, subjectId: string): AssessmentScore[] {
  const byKey = new Map(ctx.entries.map((e) => [`${e.cadetId}:${e.assessmentId}`, e]));
  return ctx.assessments.filter((a) => a.subjectId === subjectId).map((a) => {
    const e = byKey.get(`${cadetId}:${a.id}`);
    const base = { assessmentId: a.id, max: Number(a.maxMarks), weightage: Number(a.weightage) };
    // DRAFTS NEVER FEED A RESULT: an uncounted entry is simply "missing"
    if (!e || e.status === "DRAFT") return { ...base, obtained: null };
    if (e.isAbsent || e.isAtc) {
      const rec = ctx.absences.get(e.id);
      const treatment = rec?.resolutionStatus === "RESOLVED" && rec.treatmentCode ? policy.absenceTreatments?.[rec.treatmentCode] ?? null : null;
      return { ...base, obtained: null, absence: e.isAtc ? ("ATC" as const) : ("ABSENT" as const), treatment };
    }
    return { ...base, obtained: e.marks };
  });
}

/** Runs the pipeline for one PENDING run. Every outcome — success, validation failure, crash — ends in a recorded state. */
export async function executeRun(runId: string): Promise<void> {
  const run = await prisma.resultCompilationRun.findUnique({ where: { id: runId } });
  if (!run || run.state !== "PENDING") return;
  const actor = run.startedById;
  const fail = async (e: unknown) => {
    const msg = e instanceof PolicyConfigurationRequired ? `${e.code}: ${e.message}` : (e as Error).message;
    logger.error({ err: e, runId }, "compilation failed");
    try {
      await prisma.$transaction(async (tx) => {
        const cur = await tx.resultCompilationRun.findUnique({ where: { id: runId } });
        if (cur && !["FAILED", "COMPILED", "SUPERSEDED", "VALIDATION_FAILED"].includes(cur.state)) await transitionRun(tx, runId, "FAILED", { actorId: actor, reason: msg.slice(0, 500), data: { error: msg.slice(0, 1000), stage: "FAILED", finishedAt: new Date() } });
        await audit(null, { action: "results.compile_failed", entityType: "ResultCompilationRun", entityId: runId, reason: msg.slice(0, 500) }, tx);
      });
    } catch (e2) { logger.error({ err: e2, runId }, "could not record compilation failure"); }
  };
  try {
    await prisma.$transaction((tx) => transitionRun(tx, runId, "VALIDATING", { from: "PENDING", actorId: actor, data: { stage: "VALIDATING", progressPct: 5 } }));
    const ctx = await loadContext(prisma, { classGroupId: run.classGroupId!, semesterId: run.semesterId! }, run.policyVersionId);
    const report = buildReport(ctx);
    await prisma.resultCompilationRun.update({ where: { id: runId }, data: { validationReport: report as never, blockingCount: report.summary.blocking, warningCount: report.summary.warning } });
    if (report.summary.blocksCompile) {
      await prisma.$transaction(async (tx) => {
        await transitionRun(tx, runId, "VALIDATION_FAILED", { from: "VALIDATING", actorId: actor, reason: `${report.issues.filter((i) => i.blocksCompile).map((i) => i.code).join(", ")}`.slice(0, 500), data: { stage: "VALIDATION_FAILED", finishedAt: new Date(), notes: "Compilation blocked by validation errors; see validationReport." } });
        await audit(null, { action: "results.validation_failed", entityType: "ResultCompilationRun", entityId: runId, after: report.summary }, tx);
      });
      return;
    }
    await prisma.$transaction((tx) => transitionRun(tx, runId, "COMPILING", { from: "VALIDATING", actorId: actor, data: { stage: "COMPILING", progressPct: 15 } }));

    // ── calculate (pure, in memory — nothing is written until the end) ──
    const subjectIds = [...new Set(ctx.assessments.map((a) => a.subjectId))];
    const perCadet = new Map<string, SubjectComputed[]>(ctx.cadets.map((c) => [c.id, []]));
    const rows: { cadetId: string; subjectId: string; r: SubjectComputed; policyVersionId: string }[] = [];
    let i = 0;
    for (const sid of subjectIds) {
      const choice = ctx.subjectPolicy.get(sid)!;
      const lp = ctx.policies.get(choice.policyVersionId!)!;
      const inputs = new Map<string, SubjectScoreInput>(ctx.cadets.map((c) => [c.id, { subjectId: sid, credits: ctx.credits.get(sid)!, assessments: scoresFor(ctx, lp.policy, c.id, sid) }]));
      const out = SubjectResultService.computePopulation(inputs, lp.policy); // relative mode throws a structured error if unconfigured
      for (const [cadetId, r] of out) { perCadet.get(cadetId)!.push(r); rows.push({ cadetId, subjectId: sid, r, policyVersionId: lp.row!.id }); }
      i++;
      await stage(runId, `COMPILING:${ctx.assessments.find((a) => a.subjectId === sid)!.subject.code}`, 15 + Math.round((65 * i) / subjectIds.length));
    }
    // semester rounding follows the run's default policy, else the first policy used (documented in the snapshot)
    const roundingPolicy = (run.policyVersionId && ctx.policies.get(run.policyVersionId)?.policy) || [...ctx.policies.values()][0]!.policy;
    const prior = await prisma.subjectResult.findMany({ where: { cadetId: { in: ctx.cadets.map((c) => c.id) }, gradePoint: { not: null }, run: { state: "PUBLISHED", NOT: { semesterId: ctx.scope.semesterId } } } });
    const semRows = ctx.cadets.map((c) => ({ cadetId: c.id, sgpa: SemesterResultService.gradePointAverage(perCadet.get(c.id)!, roundingPolicy) }));
    const cumRows = ctx.cadets.map((c) => {
      const old: SubjectComputed[] = prior.filter((p2) => p2.cadetId === c.id).map((p2) => ({ subjectId: p2.subjectId, credits: Number(p2.credits), percent: Number(p2.percent), grade: p2.grade, gradePoint: Number(p2.gradePoint), isPass: p2.isPass, incomplete: false }));
      return { cadetId: c.id, cgpa: CumulativeResultService.gradePointAverage([...old, ...perCadet.get(c.id)!], roundingPolicy) };
    });

    const allConfirmed = [...ctx.policies.values()].every((p) => p.row!.status === "CONFIRMED");
    const anyIncomplete = rows.some((x) => x.r.incomplete);
    const snapshot = {
      inputHash: inputHash(ctx),
      policies: [...ctx.policies.values()].map((p) => ({ id: p.row!.id, version: p.row!.version, status: p.row!.status, name: p.policy.name, mode: p.policy.mode, rounding: p.policy.rounding, bands: p.policy.bands, relative: p.policy.relative ?? null, absenceTreatments: p.policy.absenceTreatments ?? null })),
      subjectPolicies: Object.fromEntries([...ctx.subjectPolicy].map(([k, v]) => [k, v])),
      semesterRoundingPolicyId: roundingPolicy.id,
      assessments: ctx.assessments.map((a) => ({ id: a.id, title: a.title, subjectId: a.subjectId, max: Number(a.maxMarks), weightage: Number(a.weightage), version: a.version })).sort((x, y) => x.id.localeCompare(y.id)),
      credits: Object.fromEntries([...ctx.credits].sort(([a], [b]) => a.localeCompare(b))),
      roster: ctx.cadets.map((c) => c.id),
      entries: ctx.entries.map((e) => ({ cadetId: e.cadetId, assessmentId: e.assessmentId, marks: e.marks, isAbsent: e.isAbsent, isAtc: e.isAtc, status: e.status, version: e.version, treatment: ctx.absences.get(e.id)?.treatmentCode ?? null })).sort((x, y) => (x.cadetId + x.assessmentId).localeCompare(y.cadetId + y.assessmentId)),
    };
    const snapshotHash = sha256(stableStringify(snapshot));

    // ── persist everything atomically, together with the state change ──
    await prisma.$transaction(async (tx) => {
      for (let k = 0; k < rows.length; k += 500)
        await tx.subjectResult.createMany({ data: rows.slice(k, k + 500).map((x) => ({ runId, cadetId: x.cadetId, subjectId: x.subjectId, credits: x.r.credits, percent: x.r.percent, grade: x.r.grade, gradePoint: x.r.gradePoint, isPass: x.r.isPass, incomplete: x.r.incomplete, reason: x.r.reason ?? null, policyVersionId: x.policyVersionId, explanation: (x.r.explanation ?? null) as never })) });
      await tx.semesterResult.createMany({ data: semRows.map((r) => ({ runId, cadetId: r.cadetId, sgpa: r.sgpa, incomplete: r.sgpa === null })) });
      await tx.cumulativeResult.createMany({ data: cumRows.map((r) => ({ runId, cadetId: r.cadetId, cgpa: r.cgpa })) });
      const finalizable = allConfirmed && report.summary.blocking === 0;
      await transitionRun(tx, runId, "COMPILED", {
        from: "COMPILING", actorId: actor, reason: finalizable ? "compiled; no blocking issues" : "compiled as preview",
        data: {
          snapshot: snapshot as never, snapshotHash, isFinalizable: finalizable, allPoliciesConfirmed: allConfirmed, stage: "DONE", progressPct: 100, finishedAt: new Date(),
          notes: !allConfirmed ? "At least one policy is not CONFIRMED: preview only, cannot be approved." : report.summary.blocking ? `${report.summary.blocking} blocking issue(s) must be resolved before approval.` : anyIncomplete ? "Some subject results are incomplete." : null,
        },
      });
      await audit(null, { action: "results.compiled", entityType: "ResultCompilationRun", entityId: runId, after: { snapshotHash, version: run.version, cadets: ctx.cadets.length, subjects: subjectIds.length, finalizable, blocking: report.summary.blocking, policies: snapshot.policies.map((p) => `${p.name} v${p.version} (${p.status})`) } }, tx);
    }, { timeout: 120_000, maxWait: 30_000 });
  } catch (e) {
    await fail(e);
  }
}

/** True when marks, absence resolutions, assessments or credits changed after the run was compiled. */
export async function isRunStale(runId: string): Promise<boolean> {
  const run = await prisma.resultCompilationRun.findUnique({ where: { id: runId } });
  const snap = run?.snapshot as { inputHash?: string } | null;
  if (!run || !run.classGroupId || !run.semesterId || !snap?.inputHash) return true;
  const ctx = await loadContext(prisma, { classGroupId: run.classGroupId, semesterId: run.semesterId }, run.policyVersionId);
  return inputHash(ctx) !== snap.inputHash;
}

/** Jobs interrupted by a restart must not stay "running" forever: they are marked FAILED, visibly. */
export async function recoverInterruptedRuns(olderThanMs = 2 * 60_000) {
  const stuck = await prisma.resultCompilationRun.findMany({ where: { state: { in: ["PENDING", "VALIDATING", "COMPILING"] }, startedAt: { lt: new Date(Date.now() - olderThanMs) } } });
  for (const r of stuck) {
    try {
      await prisma.$transaction(async (tx) => {
        const st = r.state as ResultState;
        // PENDING can only fail; VALIDATING/COMPILING likewise
        await transitionRun(tx, r.id, "FAILED", { from: st, reason: "Interrupted by a server restart or crash; start a new compilation", data: { error: "Interrupted by a server restart or crash", stage: "FAILED", finishedAt: new Date() } });
        await audit(null, { action: "results.compile_interrupted", entityType: "ResultCompilationRun", entityId: r.id }, tx);
      });
    } catch (e) { logger.error({ err: e, runId: r.id }, "could not recover run"); }
  }
  return stuck.length;
}
void num;
