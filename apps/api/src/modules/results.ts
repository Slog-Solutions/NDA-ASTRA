import { Router } from "express";
import { z } from "zod";
import { ACTIVE_STATES, canTransition, type ResultState } from "@nda/academic-domain";
import type { Permission } from "@nda/permissions";
import { prisma } from "../db.js";
import { HttpError, asyncHandler, badRequest, conflict, forbidden, notFound, pageQuery, paged, parse, unprocessable } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { createRuns, expandScope, isRunStale } from "../services/resultEngine/compile.js";
import { transitionRun } from "../services/resultEngine/lifecycle.js";
import { validateScope } from "../services/resultEngine/validation.js";
import { withIst } from "../utils/time.js";
import { resultReviewRouter } from "./resultReview.js";
import { activeChain, chainActors, chainPosition, missingStages, STAGE_LABEL } from "../services/resultEngine/reviewChain.js";

export { policiesRouter } from "./policies.js";
export const resultsRouter = Router();
// review workspace (chain, timeline, cadet/subject views, grade sheets, summary) — registered first so /summary precedes /:id
resultsRouter.use(resultReviewRouter);

const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));
const scopeBody = z.object({ classGroupId: z.string().optional(), courseId: z.string().optional(), streamId: z.string().optional(), semesterId: z.string().optional(), academicYearId: z.string().optional(), policyVersionId: z.string().optional() });
const strip = <T extends { snapshot?: unknown; validationReport?: unknown }>({ snapshot: _s, validationReport: _v, ...r }: T) => r;
const runView = (r: any) => withIst(strip(r), ["startedAt", "finishedAt"]);

/** Safe summary of a run's validation (the full report is available from /:id/validation). */
const summaryOf = (r: any) => ({ blocking: r.blockingCount, warning: r.warningCount });

/**
 * Persisted outcome aggregates per run (read from SubjectResult / SemesterResult / withholdings; nothing is recalculated
 * with any rule of its own). A cadet counts as failed when any subject row has isPass=false, as incomplete when any
 * row is incomplete (and none failed), otherwise as passed — exactly the stored per-subject outcomes.
 */
async function runStats(runIds: string[]) {
  const out = new Map<string, { cadets: number; passed: number; failed: number; incomplete: number; withheld: number; averageSgpa: number | null; highestSgpa: number | null }>();
  if (runIds.length === 0) return out;
  const [subj, sem, wh] = await Promise.all([
    prisma.subjectResult.findMany({ where: { runId: { in: runIds } }, select: { runId: true, cadetId: true, isPass: true, incomplete: true } }),
    prisma.semesterResult.findMany({ where: { runId: { in: runIds } }, select: { runId: true, sgpa: true } }),
    prisma.resultWithholdingReason.findMany({ where: { runId: { in: runIds }, releasedAt: null }, select: { runId: true, cadetId: true } }),
  ]);
  for (const id of runIds) {
    const cadets = new Map<string, { fail: boolean; inc: boolean }>();
    for (const r of subj) if (r.runId === id) {
      const c = cadets.get(r.cadetId) ?? { fail: false, inc: false };
      if (r.isPass === false) c.fail = true;
      if (r.incomplete) c.inc = true;
      cadets.set(r.cadetId, c);
    }
    const vals = [...cadets.values()];
    const sg = sem.filter((x) => x.runId === id && x.sgpa != null).map((x) => Number(x.sgpa));
    out.set(id, {
      cadets: cadets.size,
      failed: vals.filter((c) => c.fail).length,
      incomplete: vals.filter((c) => !c.fail && c.inc).length,
      passed: vals.filter((c) => !c.fail && !c.inc).length,
      withheld: new Set(wh.filter((w) => w.runId === id).map((w) => w.cadetId)).size,
      averageSgpa: sg.length ? Math.round((sg.reduce((a, b) => a + b, 0) / sg.length) * 100) / 100 : null,
      highestSgpa: sg.length ? Math.max(...sg) : null,
    });
  }
  return out;
}

// ── Pre-compilation validation report (writes nothing) ──
resultsRouter.post(
  "/validate",
  requirePermission("results.compile"),
  asyncHandler(async (req, res) => {
    const b = parse(scopeBody, req.body);
    const { scopes, skipped } = await expandScope(b);
    const reports = [];
    for (const s of scopes) reports.push((await validateScope(prisma, s, b.policyVersionId ?? null)).report);
    res.json({ reports, skipped, canCompileAll: reports.length > 0 && reports.every((r) => r.canCompile), canApproveAll: reports.length > 0 && reports.every((r) => r.canApprove) });
  }),
);

// ── Compile ──
resultsRouter.post(
  "/",
  requirePermission("results.compile"),
  asyncHandler(async (req, res) => {
    const b = parse(scopeBody.extend({ idempotencyKey: z.string().min(8).max(100), async: z.boolean().default(false), replaceRunId: z.string().optional() }), req.body);
    const { scopes, skipped } = await expandScope(b);
    if (scopes.length === 0) throw unprocessable("No class/semester matches the requested scope", { skipped }, "EMPTY_SCOPE");
    if (scopes.length > 50) throw unprocessable(`Scope covers ${scopes.length} classes; compile at most 50 at a time`, undefined, "SCOPE_TOO_LARGE");
    const created = await createRuns(req, { scopes, defaultPolicyVersionId: b.policyVersionId ?? null, idempotencyKey: b.idempotencyKey, replaceRunId: b.replaceRunId, async: b.async });
    const runs = await prisma.resultCompilationRun.findMany({ where: { id: { in: created.map((c) => c.id) } }, orderBy: { scopeLabel: "asc" } });
    const replayed = new Map(created.map((c) => [c.id, c.replayed]));
    const out: Record<string, any>[] = runs.map((r) => ({ ...runView(r), replayed: replayed.get(r.id) ?? false, validation: summaryOf(r), blockedBy: (r.validationReport as { issues?: { code: string; message: string; blocksCompile: boolean }[] } | null)?.issues?.filter((i) => i.blocksCompile).map((i) => ({ code: i.code, message: i.message })) ?? [] }));
    if (b.async) return res.status(202).json({ runs: out, skipped, note: "Poll GET /results/:id/status for progress." });
    const failedAll = out.every((r) => r.state === "VALIDATION_FAILED" || r.state === "FAILED");
    if (failedAll && out.length > 0 && out.every((r) => !r.replayed)) {
      const cfg = out.some((r) => r.blockedBy.some((x: { code: string }) => ["POLICY_MISSING", "POLICY_UNAVAILABLE", "RELATIVE_NOT_READY", "POLICY_CONFLICT"].includes(x.code)) || String(r.error ?? "").startsWith("RELATIVE_"));
      return res.status(422).json({ error: { code: cfg ? "POLICY_CONFIGURATION_REQUIRED" : "COMPILATION_BLOCKED", message: cfg ? "Policy Configuration Required: a grading policy is missing or cannot be applied; see validation." : "Compilation was blocked by validation errors; see validation.", details: { runs: out, skipped }, requestId: req.rid } });
    }
    res.status(out.length > 0 && out.every((r) => r.replayed) ? 200 : 201).json({ runs: out, skipped, run: out.length === 1 ? out[0] : undefined, replayed: out.length === 1 ? out[0]!.replayed : undefined });
  }),
);

// ── Overview endpoints (declared before /:id) ──
resultsRouter.get(
  "/status",
  requireAnyPermission("results.review", "results.compile"),
  asyncHandler(async (_req, res) => {
    const [byState, inProgress, active] = await Promise.all([
      prisma.resultCompilationRun.groupBy({ by: ["state"], _count: { _all: true } }),
      prisma.resultCompilationRun.findMany({ where: { state: { in: ["PENDING", "VALIDATING", "COMPILING"] } }, select: { id: true, scopeLabel: true, state: true, stage: true, progressPct: true, startedAt: true }, orderBy: { startedAt: "asc" }, take: 50 }),
      prisma.resultCompilationRun.findMany({ where: { state: { in: ACTIVE_STATES as never[] } }, select: { id: true, scopeKey: true, scopeLabel: true, state: true, version: true, blockingCount: true, isFinalizable: true } , orderBy: { scopeLabel: "asc" }, take: 200 }),
    ]);
    res.json({ byState: Object.fromEntries(byState.map((r) => [r.state, r._count._all])), inProgress, activeByScope: active });
  }),
);

/** Runs awaiting a human: compiled, under review, in moderation or approved (not yet published). */
resultsRouter.get(
  "/review",
  requirePermission("results.review"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.resultCompilationRun.findMany({ where: { state: { in: ["COMPILED", "UNDER_REVIEW", "MODERATION_PENDING", "APPROVED"] } }, orderBy: { startedAt: "desc" }, take: 200 });
    res.json({ items: items.map((r) => ({ ...runView(r), validation: summaryOf(r), needs: r.state === "COMPILED" ? "REVIEW" : r.state === "UNDER_REVIEW" ? "APPROVAL_OR_MODERATION" : r.state === "MODERATION_PENDING" ? "MODERATION_DECISION" : "PUBLICATION" })) });
  }),
);

/**
 * Cross-run reconciliation: every BLOCKING/WARNING issue from the validation report of each run that has not
 * reached a terminal state, plus whether the run is stale. Read-only; nothing here resolves an issue.
 */
resultsRouter.get(
  "/reconciliation",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ severity: z.enum(["BLOCKING", "WARNING"]).optional() }), req.query);
    const runs = await prisma.resultCompilationRun.findMany({ where: { state: { in: ["VALIDATION_FAILED", "COMPILED", "UNDER_REVIEW", "MODERATION_PENDING", "APPROVED"] } }, orderBy: { startedAt: "desc" }, take: 50 });
    const items: Record<string, unknown>[] = [];
    const runsOut = [];
    for (const r of runs) {
      const stale = ["COMPILED", "UNDER_REVIEW", "APPROVED"].includes(r.state) ? await isRunStale(r.id) : false;
      runsOut.push({ runId: r.id, scope: r.scopeLabel, state: r.state, version: r.version, stale, blocking: r.blockingCount, warning: r.warningCount });
      const rep = r.validationReport as { issues?: { code: string; severity: string; message: string; count?: number; subjectCode?: string; cadets?: unknown[] }[] } | null;
      for (const i of rep?.issues ?? []) {
        if (i.severity === "INFO" || (q.severity && i.severity !== q.severity)) continue;
        items.push({ runId: r.id, scope: r.scopeLabel, state: r.state, code: i.code, severity: i.severity, message: i.message, subjectCode: i.subjectCode ?? null, count: i.count ?? null, cadets: (i.cadets ?? []).slice(0, 10) });
      }
      if (stale) items.push({ runId: r.id, scope: r.scopeLabel, state: r.state, code: "STALE_RESULT_RUN", severity: "BLOCKING", message: "Marks, absence resolutions, assessments, credits or roster changed after this run was compiled. Recompile before approval.", subjectCode: null, count: null, cadets: [] });
    }
    res.json({ runs: runsOut, items, total: items.length });
  }),
);

resultsRouter.get(
  "/",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ state: z.string().optional(), classGroupId: z.string().optional(), semesterId: z.string().optional(), scopeKey: z.string().optional() }), req.query);
    const where: any = { ...(q.state ? { state: q.state } : {}), ...(q.classGroupId ? { classGroupId: q.classGroupId } : {}), ...(q.semesterId ? { semesterId: q.semesterId } : {}), ...(q.scopeKey ? { scopeKey: q.scopeKey } : {}) };
    const [items, total] = await Promise.all([
      prisma.resultCompilationRun.findMany({ where, orderBy: { startedAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { _count: { select: { subjectResults: true } } } }),
      prisma.resultCompilationRun.count({ where }),
    ]);
    const stats = await runStats(items.map((r) => r.id));
    const starters = new Map((await prisma.user.findMany({ where: { id: { in: [...new Set(items.map((r) => r.startedById).filter((x): x is string => !!x))] } }, select: { id: true, displayName: true } })).map((u) => [u.id, u.displayName]));
    // scope names (class → course → stream, semester → academic year), policy label from the run's own snapshot, and review-chain position
    const classes = await prisma.classGroup.findMany({ where: { id: { in: [...new Set(items.map((r) => r.classGroupId).filter((x): x is string => !!x))] } }, select: { id: true, code: true, course: { select: { id: true, code: true, name: true, stream: { select: { id: true, name: true } } } } } });
    const sems = await prisma.semester.findMany({ where: { id: { in: [...new Set(items.map((r) => r.semesterId).filter((x): x is string => !!x))] } }, select: { id: true, label: true, academicYear: { select: { id: true, label: true } } } });
    const underReview = items.filter((r) => r.state === "UNDER_REVIEW").map((r) => r.id);
    const chainRows = underReview.length ? await prisma.resultApproval.findMany({ where: { runId: { in: underReview } }, select: { id: true, runId: true, approverId: true, decision: true, note: true, at: true } }) : [];
    res.json(paged(items.map((r) => {
      const c = classes.find((x) => x.id === r.classGroupId); const sm = sems.find((x) => x.id === r.semesterId);
      const pols = ((r.snapshot as { policies?: { name?: string; version?: number; status?: string }[] } | null)?.policies ?? []).map((p) => `${p.name ?? "Policy"} v${p.version ?? "?"}`);
      return {
        ...runView(r), validation: summaryOf(r), stats: stats.get(r.id), startedByName: (r.startedById && starters.get(r.startedById)) || null,
        scope: { classCode: c?.code ?? null, courseId: c?.course.id ?? null, course: c?.course.name ?? null, streamId: c?.course.stream?.id ?? null, stream: c?.course.stream?.name ?? null, semesterId: r.semesterId, semester: sm?.label ?? null, academicYearId: sm?.academicYear.id ?? null, academicYear: sm?.academicYear.label ?? null },
        policyLabel: pols.length ? [...new Set(pols)].join(", ") : null,
        chainPosition: chainPosition(r.state, activeChain(chainRows.filter((x) => x.runId === r.id))),
      };
    }), total, q.page, q.pageSize));
  }),
);

// ── One run ──
resultsRouter.get(
  "/:id/status",
  requireAnyPermission("results.review", "results.compile"),
  asyncHandler(async (req, res) => {
    const r = await prisma.resultCompilationRun.findUnique({ where: { id: req.params.id! }, select: { id: true, state: true, stage: true, progressPct: true, error: true, startedAt: true, finishedAt: true, blockingCount: true, warningCount: true, isFinalizable: true } });
    if (!r) throw notFound();
    res.json({ ...withIst(r, ["startedAt", "finishedAt"]), done: !["PENDING", "VALIDATING", "COMPILING"].includes(r.state), failed: r.state === "FAILED" || r.state === "VALIDATION_FAILED" });
  }),
);

resultsRouter.get(
  "/:id/validation",
  requireAnyPermission("results.review", "results.compile"),
  asyncHandler(async (req, res) => {
    const r = await prisma.resultCompilationRun.findUnique({ where: { id: req.params.id! }, select: { validationReport: true, state: true } });
    if (!r) throw notFound();
    res.json({ state: r.state, report: r.validationReport });
  }),
);

resultsRouter.get(
  "/:id/transitions",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const items = await prisma.resultStateTransition.findMany({ where: { runId: req.params.id! }, orderBy: { at: "asc" } });
    res.json({ items: items.map((t) => withIst(t, ["at"])) });
  }),
);

/** How a result was produced: exact inputs, weights, absence treatment, policy and band. */
resultsRouter.get(
  "/:id/explain",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ cadetId: z.string(), subjectId: z.string().optional() }), req.query);
    const run = await prisma.resultCompilationRun.findUnique({ where: { id: req.params.id! } });
    if (!run) throw notFound();
    const rows = await prisma.subjectResult.findMany({ where: { runId: run.id, cadetId: q.cadetId, ...(q.subjectId ? { subjectId: q.subjectId } : {}) }, include: { subject: { select: { code: true, name: true } } } });
    const policies = (run.snapshot as { policies?: { id: string; version: number; name: string; status: string }[] } | null)?.policies ?? [];
    res.json({ run: { id: run.id, version: run.version, state: run.state, snapshotHash: run.snapshotHash }, items: rows.map((r) => ({ subject: r.subject, credits: num(r.credits), percent: num(r.percent), grade: r.grade, gradePoint: num(r.gradePoint), isPass: r.isPass, incomplete: r.incomplete, reason: r.reason, policy: policies.find((p) => p.id === r.policyVersionId) ?? null, explanation: r.explanation })) });
  }),
);

resultsRouter.get(
  "/:id",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const run = await prisma.resultCompilationRun.findUnique({
      where: { id: req.params.id! },
      include: { subjectResults: { include: { cadet: { select: { academyNumber: true, fullName: true } }, subject: { select: { code: true } } }, orderBy: { cadet: { academyNumber: "asc" } } }, semesterResults: true, transitions: { orderBy: { at: "asc" } } },
    });
    if (!run) throw notFound();
    const { subjectResults, semesterResults, transitions, ...rest } = run;
    const cum = await prisma.cumulativeResult.findMany({ where: { runId: run.id } });
    const policies = (run.snapshot as { policies?: unknown[] } | null)?.policies ?? [];
    res.json({
      ...runView(rest), validation: summaryOf(run), policies,
      subjectResults: subjectResults.map(({ explanation: _e, ...r }) => ({ ...r, credits: num(r.credits), percent: num(r.percent), gradePoint: num(r.gradePoint) })),
      semesterResults: semesterResults.map((r) => ({ ...r, sgpa: num(r.sgpa) })), cumulativeResults: cum.map((r) => ({ ...r, cgpa: num(r.cgpa) })),
      transitions: transitions.map((t) => withIst(t, ["at"])),
    });
  }),
);

// ── Lifecycle actions (the only way a run reaches review/approved/published) ──
const advancePermission: Partial<Record<ResultState, Permission>> = { UNDER_REVIEW: "results.review", COMPILED: "results.review", APPROVED: "results.approve", PUBLISHED: "results.publish", SUPERSEDED: "results.approve" };

resultsRouter.post(
  "/:id/advance",
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ to: z.enum(["UNDER_REVIEW", "COMPILED", "APPROVED", "PUBLISHED", "SUPERSEDED"]), note: z.string().trim().max(500).optional(), approvalRef: z.string().trim().max(100).optional() }), req.body);
    const need = advancePermission[b.to]!;
    if (!req.auth?.permissions.has(need)) throw forbidden(`Moving a result to ${b.to} requires ${need}`);
    if ((b.to === "COMPILED" || b.to === "SUPERSEDED") && !b.note) throw badRequest(`A note explaining why is required to move a result to ${b.to}`);

    // Slow checks (staleness reads current marks) happen before the short transaction.
    const pre = await prisma.resultCompilationRun.findUnique({ where: { id: req.params.id! } });
    if (!pre) throw notFound();
    let stale = false;
    if (b.to === "APPROVED" || b.to === "PUBLISHED") stale = await isRunStale(pre.id);

    const out = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ResultCompilationRun" WHERE id = ${pre.id} FOR UPDATE`;
      const run = await tx.resultCompilationRun.findUniqueOrThrow({ where: { id: pre.id } });
      // legality first: a skipped step is an illegal transition regardless of what else is wrong with the run
      if (!canTransition(run.state as ResultState, b.to)) throw new HttpError(409, "ILLEGAL_TRANSITION", `Illegal transition ${run.state} → ${b.to}`, { from: run.state, to: b.to });
      if (b.to === "APPROVED" || b.to === "PUBLISHED") {
        if (!run.allPoliciesConfirmed) throw unprocessable("Policy Configuration Required: this run used a policy that is not CONFIRMED, so it is a preview and cannot be finalized.", { note: run.notes }, "POLICY_CONFIGURATION_REQUIRED");
        if (run.blockingCount > 0 || !run.isFinalizable) {
          const rep = run.validationReport as { issues?: { severity: string; code: string; message: string }[] } | null;
          throw unprocessable("Unresolved blocking validation issues prevent approval", { blocking: rep?.issues?.filter((i) => i.severity === "BLOCKING").slice(0, 20) }, "BLOCKING_ISSUES");
        }
        if (stale) throw conflict("Marks, absentee resolutions, assessments or credits changed after this run was compiled. Recompile (replaceRunId) before approval.", undefined, "STALE_RESULT_RUN");
      }
      let approvalRef = b.approvalRef ?? null;
      if (b.to === "APPROVED") {
        // Approval is only ever the result of the recorded chain (verification → Principal → DCCI) — see POST /:id/stages.
        throw new HttpError(409, "USE_REVIEW_STAGES", "A result is approved by recording the review stages (verification, Principal review, DCCI review); it cannot be approved directly.", { stages: "POST /results/:id/stages" });
      }
      if (b.to === "PUBLISHED") {
        const chainRows = await tx.resultApproval.findMany({ where: { runId: run.id }, select: { id: true, approverId: true, decision: true, note: true, at: true } });
        const chain = activeChain(chainRows);
        const missing = missingStages(chain);
        if (missing.length) throw new HttpError(409, "REVIEW_CHAIN_INCOMPLETE", `Publication requires the complete review chain. Not yet recorded: ${missing.map((m) => STAGE_LABEL[m]).join(", ")}.`, { missing });
        if (chainActors(chain).includes(req.auth!.userId)) throw forbidden("A person who took part in the review chain cannot also publish the result (separation of duties)");
        const prev = await tx.resultPublication.findMany({ where: { run: { scopeKey: run.scopeKey } }, orderBy: { version: "desc" }, take: 1 });
        const pub = await tx.resultPublication.create({ data: { runId: run.id, publishedById: req.auth!.userId, version: (prev[0]?.version ?? 0) + 1, supersedesId: prev[0]?.id ?? null } });
        approvalRef = approvalRef ?? pub.id;
        // an earlier PUBLISHED run for the same scope is replaced (kept as history), never edited
        const earlier = await tx.resultCompilationRun.findMany({ where: { scopeKey: run.scopeKey, state: "PUBLISHED", id: { not: run.id } } });
        for (const e of earlier) await transitionRun(tx, e.id, "SUPERSEDED", { actorId: req.auth!.userId, reason: `Superseded by published version ${run.version}`, approvalRef: pub.id });
        const rows = await tx.subjectResult.findMany({ where: { runId: run.id }, include: { subject: { select: { code: true, name: true } } } });
        // withheld cadets are never published (withholding must be released first)
        const withheld = new Set((await tx.resultWithholdingReason.findMany({ where: { runId: run.id, releasedAt: null } })).map((w) => w.cadetId));
        const byCadet = new Map<string, unknown[]>();
        for (const r of rows.filter((x) => !withheld.has(x.cadetId))) byCadet.set(r.cadetId, [...(byCadet.get(r.cadetId) ?? []), { subject: r.subject.code, percent: num(r.percent), grade: r.grade, gradePoint: num(r.gradePoint) }]);
        // Snapshot the term SGPA / CGPA / completeness as computed for THIS run so the published payload is self-contained.
        const sem = new Map((await tx.semesterResult.findMany({ where: { runId: run.id } })).map((x) => [x.cadetId, x]));
        const cum = new Map((await tx.cumulativeResult.findMany({ where: { runId: run.id } })).map((x) => [x.cadetId, x]));
        await tx.resultPublicationVersion.createMany({ data: [...byCadet].map(([cadetId, subjects]) => ({ publicationId: pub.id, cadetId, payload: { subjects, runVersion: run.version, sgpa: num(sem.get(cadetId)?.sgpa ?? null), cgpa: num(cum.get(cadetId)?.cgpa ?? null), incomplete: sem.get(cadetId)?.incomplete ?? false } as never })) });
      }
      const { after } = await transitionRun(tx, run.id, b.to, { actorId: req.auth!.userId, reason: b.note, approvalRef, ...(b.to === "COMPILED" ? { data: { stage: "RETURNED" } } : {}) });
      await audit(req, { action: `results.${b.to.toLowerCase()}`, entityType: "ResultCompilationRun", entityId: run.id, before: { state: run.state }, after: { state: b.to, version: run.version }, reason: b.note }, tx);
      return after;
    });
    res.json({ run: runView(out) });
  }),
);

void HttpError;
