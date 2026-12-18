import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, asyncHandler, conflict, forbidden, notFound, parse, unprocessable } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { isRunStale } from "../services/resultEngine/compile.js";
import { transitionRun } from "../services/resultEngine/lifecycle.js";
import { STAGES, STAGE_LABEL, STAGE_ROLE, activeChain, chainActors, chainPosition, missingStages, parseDecision, type Stage } from "../services/resultEngine/reviewChain.js";
import { withIst } from "../utils/time.js";

/**
 * Result review workspace: the verification → Principal → DCCI chain (recorded, enforced, auditable), the lifecycle timeline,
 * cadet-wise / subject-wise views and individual grade sheets. Everything here is READ from the stored, immutable run records;
 * nothing is recalculated with current master data or with any rule of its own.
 */
export const resultReviewRouter = Router();
const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));

const nameMap = async (ids: (string | null | undefined)[]) => {
  const u = await prisma.user.findMany({ where: { id: { in: [...new Set(ids.filter((x): x is string => !!x))] } }, select: { id: true, displayName: true, username: true } });
  return new Map(u.map((x) => [x.id, x.displayName || x.username]));
};

// ── Dashboard metrics: every figure is a count of actual stored runs, with a precise definition ──
resultReviewRouter.get(
  "/summary",
  requirePermission("results.review"),
  asyncHandler(async (_req, res) => {
    const runs = await prisma.resultCompilationRun.findMany({ select: { id: true, state: true, blockingCount: true, warningCount: true, allPoliciesConfirmed: true } });
    const reviewing = runs.filter((r) => r.state === "UNDER_REVIEW").map((r) => r.id);
    const rows = reviewing.length ? await prisma.resultApproval.findMany({ where: { runId: { in: reviewing } }, select: { id: true, runId: true, approverId: true, decision: true, note: true, at: true } }) : [];
    let awaitingVerification = 0, awaitingPrincipal = 0, awaitingDcci = 0;
    for (const id of reviewing) {
      const p = chainPosition("UNDER_REVIEW", activeChain(rows.filter((x) => x.runId === id)));
      if (p === "AWAITING_VERIFICATION") awaitingVerification++; else if (p === "AWAITING_PRINCIPAL") awaitingPrincipal++; else if (p === "AWAITING_DCCI") awaitingDcci++;
    }
    const count = (s: string) => runs.filter((r) => r.state === s).length;
    const live = runs.filter((r) => ["COMPILED", "UNDER_REVIEW", "MODERATION_PENDING", "APPROVED"].includes(r.state));
    const withheld = await prisma.resultWithholdingReason.count({ where: { releasedAt: null, run: { state: { in: ["COMPILED", "UNDER_REVIEW", "MODERATION_PENDING", "APPROVED", "PUBLISHED"] } } } });
    res.json({
      totalRuns: runs.length,
      superseded: count("SUPERSEDED"),
      compilationFailed: count("FAILED") + count("VALIDATION_FAILED"),
      compilingNow: count("PENDING") + count("VALIDATING") + count("COMPILING"),
      /** current (not superseded) results that have been calculated but not yet sent for review */
      compiledNotSubmitted: count("COMPILED"),
      awaitingVerification, awaitingPrincipal, awaitingDcci, inModeration: count("MODERATION_PENDING"),
      approvedNotPublished: count("APPROVED"), published: count("PUBLISHED"),
      withheldCadets: withheld,
      reconciliationExceptions: live.reduce((n, r) => n + r.blockingCount + r.warningCount, 0),
      previewOnly: live.filter((r) => !r.allPoliciesConfirmed).length,
    });
  }),
);

// ── The recorded chain for one run ──
async function chainView(runId: string) {
  const run = await prisma.resultCompilationRun.findUnique({ where: { id: runId }, select: { id: true, state: true, version: true, startedById: true, scopeLabel: true } });
  if (!run) throw notFound();
  const rows = await prisma.resultApproval.findMany({ where: { runId }, orderBy: [{ at: "asc" }, { id: "asc" }], select: { id: true, approverId: true, decision: true, note: true, at: true } });
  const audits = await prisma.auditEvent.findMany({ where: { entityType: "ResultCompilationRun", entityId: runId, action: { startsWith: "results.stage." } }, select: { after: true, at: true } });
  const roleAt = new Map<string, string[]>(); // approval id -> roles recorded at decision time
  for (const a of audits) { const x = a.after as { approvalId?: string; roles?: string[] } | null; if (x?.approvalId) roleAt.set(x.approvalId, x.roles ?? []); }
  const names = await nameMap([run.startedById, ...rows.map((r) => r.approverId)]);
  const chain = activeChain(rows);
  const stages = STAGES.map((s) => {
    const r = chain[s];
    return { stage: s, label: STAGE_LABEL[s], requiredRole: STAGE_ROLE[s], status: r ? "APPROVED" : "PENDING", actor: r ? { id: r.approverId, name: names.get(r.approverId) ?? null } : null, roles: r ? roleAt.get(r.id) ?? null : null, at: r?.at ?? null, remarks: r?.note ?? null, resultVersion: run.version };
  });
  const history = rows.map((r) => { const p = parseDecision(r.decision); return { id: r.id, stage: p?.stage ?? null, outcome: p?.outcome ?? r.decision, actor: names.get(r.approverId) ?? null, roles: roleAt.get(r.id) ?? null, at: r.at, remarks: r.note, legacy: !p }; });
  return { runId, state: run.state, version: run.version, compiledBy: names.get(run.startedById) ?? null, position: chainPosition(run.state, chain), complete: missingStages(chain).length === 0, missing: missingStages(chain), stages, history: history.map((h) => withIst(h, ["at"])), lastReferral: chain.referral ? { at: chain.referral.at, remarks: chain.referral.note, by: names.get(chain.referral.approverId) ?? null } : null };
}

resultReviewRouter.get("/:id/chain", requirePermission("results.review"), asyncHandler(async (req, res) => { const v = await chainView(req.params.id!); res.json({ ...v, stages: v.stages.map((s) => withIst(s, ["at"])) }); }));

/**
 * Record one stage decision. Enforced here (server-side, regardless of what the UI offers):
 *  - the run must be UNDER_REVIEW (not in an open moderation, not already approved/published);
 *  - stages are sequential (verification → Principal → DCCI) and each can only be recorded once per chain;
 *  - the PRINCIPAL and DCCI stages need the actual PRINCIPAL / DCCI role (a Super Admin without that role cannot satisfy them);
 *  - the compiler cannot take part, and one person cannot satisfy more than one stage (separation of duties);
 *  - an approval needs the same finalisation guarantees as before: confirmed policy, no blocking issues, marks not changed since compilation;
 *  - a referral back returns the run to COMPILED and voids every earlier stage decision;
 *  - the DCCI approval is the final approval: it moves the run to APPROVED, ready for publication by someone outside the chain.
 */
resultReviewRouter.post(
  "/:id/stages",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ stage: z.enum(STAGES), decision: z.enum(["APPROVE", "REFER_BACK"]), remarks: z.string().trim().min(5, "Record the reason or remarks (at least 5 characters)").max(1000) }), req.body);
    const stage = b.stage as Stage; const role = STAGE_ROLE[stage]; const auth = req.auth!;
    if (role && !auth.roles.includes(role)) throw forbidden(`${STAGE_LABEL[stage]} can only be recorded by a person holding the ${role} role`);
    const pre = await prisma.resultCompilationRun.findUnique({ where: { id: req.params.id! } });
    if (!pre) throw notFound();
    const stale = b.decision === "APPROVE" && pre.state === "UNDER_REVIEW" ? await isRunStale(pre.id) : false;
    const out = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ResultCompilationRun" WHERE id = ${pre.id} FOR UPDATE`;
      const run = await tx.resultCompilationRun.findUniqueOrThrow({ where: { id: pre.id } });
      if (run.state !== "UNDER_REVIEW") throw new HttpError(409, "ILLEGAL_TRANSITION", `Review decisions can only be recorded while the result is under review (it is ${run.state})`, { from: run.state, to: stage });
      if (run.startedById === auth.userId) throw forbidden("The person who compiled the result cannot take part in its review chain (separation of duties)");
      const rows = await tx.resultApproval.findMany({ where: { runId: run.id }, select: { id: true, approverId: true, decision: true, note: true, at: true } });
      const chain = activeChain(rows);
      if (chain[stage]) throw conflict(`${STAGE_LABEL[stage]} has already been recorded for this result version`, undefined, "ALREADY_RECORDED");
      const idx = STAGES.indexOf(stage);
      const prior = STAGES[idx - 1];
      if (prior && !chain[prior]) throw new HttpError(409, "PRIOR_STAGE_REQUIRED", `${STAGE_LABEL[prior]} must be recorded before ${STAGE_LABEL[stage]}`, { missing: prior });
      if (chainActors(chain).includes(auth.userId)) throw forbidden("One person cannot satisfy more than one review stage (separation of duties)");
      if (b.decision === "APPROVE") {
        if (!run.allPoliciesConfirmed) throw unprocessable("Policy Configuration Required: this run used a policy that is not CONFIRMED, so it is a preview and cannot be approved.", { note: run.notes }, "POLICY_CONFIGURATION_REQUIRED");
        if (run.blockingCount > 0 || !run.isFinalizable) {
          const rep = run.validationReport as { issues?: { severity: string; code: string; message: string }[] } | null;
          throw unprocessable("Unresolved blocking validation issues prevent approval", { blocking: rep?.issues?.filter((i) => i.severity === "BLOCKING").slice(0, 20) }, "BLOCKING_ISSUES");
        }
        if (stale) throw conflict("Marks, absentee resolutions, assessments or credits changed after this run was compiled. Recompile (replaceRunId) before approval.", undefined, "STALE_RESULT_RUN");
        const modRequired = (await tx.systemSetting.findUnique({ where: { key: "results.moderation_required" } }))?.value === true;
        if (modRequired && !(await tx.moderationRequest.findFirst({ where: { runId: run.id, status: "DECIDED", decisions: { some: { decision: { in: ["NO_CHANGE", "ADJUSTED"] } } } } }))) throw conflict("This deployment requires a completed moderation before approval", undefined, "MODERATION_REQUIRED");
      }
      const rec = await tx.resultApproval.create({ data: { runId: run.id, approverId: auth.userId, decision: `${stage}:${b.decision === "APPROVE" ? "APPROVED" : "REFERRED_BACK"}`, note: b.remarks } });
      await audit(req, { action: `results.stage.${stage.toLowerCase()}`, entityType: "ResultCompilationRun", entityId: run.id, after: { approvalId: rec.id, stage, decision: b.decision, roles: auth.roles, resultVersion: run.version }, reason: b.remarks }, tx);
      let state = run.state as string;
      if (b.decision === "REFER_BACK") { await transitionRun(tx, run.id, "COMPILED", { actorId: auth.userId, reason: `${STAGE_LABEL[stage]} referred the result back: ${b.remarks}`, approvalRef: rec.id, data: { stage: "RETURNED" } }); state = "COMPILED"; }
      else if (stage === "DCCI_REVIEW") { await transitionRun(tx, run.id, "APPROVED", { actorId: auth.userId, reason: b.remarks, approvalRef: rec.id }); state = "APPROVED"; }
      return { state, approvalId: rec.id };
    });
    res.status(201).json({ ...out, chain: await chainView(pre.id) });
  }),
);

// ── Lifecycle timeline: transitions + stage decisions + moderation + publication, all from stored records ──
resultReviewRouter.get(
  "/:id/timeline",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const run = await prisma.resultCompilationRun.findUnique({ where: { id: req.params.id! }, include: { transitions: { orderBy: { at: "asc" } }, publications: true, approvals: true } });
    if (!run) throw notFound();
    const [mods, audits] = await Promise.all([
      prisma.moderationRequest.findMany({ where: { runId: run.id }, include: { decisions: true } }),
      prisma.auditEvent.findMany({ where: { entityType: "ResultCompilationRun", entityId: run.id, action: { startsWith: "results.stage." } }, select: { after: true } }),
    ]);
    const roleAt = new Map<string, string[]>(); for (const a of audits) { const x = a.after as { approvalId?: string; roles?: string[] } | null; if (x?.approvalId) roleAt.set(x.approvalId, x.roles ?? []); }
    const names = await nameMap([run.startedById, ...run.transitions.map((t) => t.actorId), ...run.approvals.map((a) => a.approverId), ...run.publications.map((p) => p.publishedById), ...mods.flatMap((m) => [m.requestedById, ...m.decisions.map((d) => d.deciderId)])]);
    type Ev = { at: Date; kind: string; title: string; actor: string | null; roles: string[] | null; decision: string | null; reason: string | null; version: number; ref: string | null };
    const ev: Ev[] = [];
    const stageApprovalIds = new Set(run.approvals.filter((a) => parseDecision(a.decision)).map((a) => a.id));
    const pubIds = new Set(run.publications.map((p) => p.id));
    for (const t of run.transitions) {
      if (t.approvalRef && (stageApprovalIds.has(t.approvalRef) || pubIds.has(t.approvalRef))) continue; // shown as the stage decision / publication itself
      const title = ({ PENDING: "Compilation requested", VALIDATING: "Validation started", COMPILING: "Calculation started", COMPILED: t.toState === "COMPILED" && t.fromState === "COMPILING" ? "Calculated and validated" : "Returned for correction", UNDER_REVIEW: "Sent for review", MODERATION_PENDING: "Moderation requested", APPROVED: "Approved", PUBLISHED: "Published", SUPERSEDED: "Superseded", FAILED: "Compilation failed", VALIDATION_FAILED: "Validation blocked compilation" } as Record<string, string>)[t.toState] ?? t.toState;
      ev.push({ at: t.at, kind: "TRANSITION", title, actor: t.actorId ? names.get(t.actorId) ?? null : null, roles: null, decision: `${t.fromState} → ${t.toState}`, reason: t.reason, version: t.resultVersion, ref: t.approvalRef });
    }
    for (const a of run.approvals) {
      const p = parseDecision(a.decision);
      ev.push({ at: a.at, kind: p ? "STAGE" : "LEGACY_APPROVAL", title: p ? `${STAGE_LABEL[p.stage]} — ${p.outcome === "APPROVED" ? "approved" : "referred back"}` : "Approval (recorded before the review chain existed)", actor: names.get(a.approverId) ?? null, roles: roleAt.get(a.id) ?? null, decision: a.decision, reason: a.note, version: run.version, ref: a.id });
    }
    for (const m of mods) {
      ev.push({ at: m.createdAt, kind: "MODERATION", title: "Moderation request raised", actor: names.get(m.requestedById) ?? null, roles: null, decision: m.status, reason: m.rationale ?? null, version: run.version, ref: m.id });
      for (const d of m.decisions) ev.push({ at: d.at, kind: "MODERATION", title: `Moderation decision: ${d.decision}`, actor: names.get(d.deciderId) ?? null, roles: null, decision: d.decision, reason: typeof d.detail === "string" ? d.detail : d.detail ? JSON.stringify(d.detail) : null, version: run.version, ref: d.id });
    }
    for (const p of run.publications) ev.push({ at: p.publishedAt, kind: "PUBLICATION", title: `Published (publication version ${p.version})`, actor: names.get(p.publishedById) ?? null, roles: null, decision: "PUBLISHED", reason: null, version: run.version, ref: p.id });
    ev.sort((a, b) => a.at.getTime() - b.at.getTime());
    res.json({ run: { id: run.id, state: run.state, version: run.version, scopeLabel: run.scopeLabel, supersedesRunId: run.supersedesRunId }, events: ev.map((e) => withIst(e, ["at"])), note: "Role is shown only where it was recorded at the time of the action; otherwise it is not available." });
  }),
);

// ── Cadet-wise results (stored rows only) ──
const latestRoleScope = async (runId: string) => { const r = await prisma.resultCompilationRun.findUnique({ where: { id: runId } }); if (!r) throw notFound(); return r; };

resultReviewRouter.get(
  "/:id/cadets",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ q: z.string().optional(), status: z.enum(["PASS", "FAIL", "INCOMPLETE", "WITHHELD"]).optional() }), req.query);
    const run = await latestRoleScope(req.params.id!);
    const [subj, sem, cum, wh] = await Promise.all([
      prisma.subjectResult.findMany({ where: { runId: run.id }, include: { cadet: { select: { academyNumber: true, fullName: true, fullNameHindi: true, squadron: { select: { name: true } } } }, subject: { select: { code: true, name: true } } } }),
      prisma.semesterResult.findMany({ where: { runId: run.id } }), prisma.cumulativeResult.findMany({ where: { runId: run.id } }),
      prisma.resultWithholdingReason.findMany({ where: { runId: run.id, releasedAt: null } }),
    ]);
    const by = new Map<string, typeof subj>(); for (const r of subj) by.set(r.cadetId, [...(by.get(r.cadetId) ?? []), r]);
    const items = [...by].map(([cadetId, rows]) => {
      const c = rows[0]!.cadet; const s = sem.find((x) => x.cadetId === cadetId); const cg = cum.find((x) => x.cadetId === cadetId); const w = wh.find((x) => x.cadetId === cadetId);
      const failed = rows.filter((r) => r.isPass === false); const inc = rows.filter((r) => r.incomplete);
      const status = w ? "WITHHELD" : failed.length ? "FAIL" : inc.length ? "INCOMPLETE" : "PASS";
      return { cadetId, academyNumber: c.academyNumber, name: c.fullName, nameHindi: c.fullNameHindi, squadron: c.squadron?.name ?? null, subjects: rows.length, creditsAttempted: rows.filter((r) => !r.incomplete).reduce((n, r) => n + Number(r.credits), 0), creditsEarned: rows.filter((r) => r.isPass === true).reduce((n, r) => n + Number(r.credits), 0), sgpa: num(s?.sgpa), cgpa: num(cg?.cgpa), status, failureReasons: failed.map((r) => `${r.subject.code}${r.reason ? `: ${r.reason}` : ""}`), incompleteReasons: inc.map((r) => `${r.subject.code}${r.reason ? `: ${r.reason}` : ""}`), withheldReason: w?.reason ?? null };
    }).filter((x) => (!q.status || x.status === q.status) && (!q.q || `${x.academyNumber} ${x.name} ${x.nameHindi ?? ""}`.toLowerCase().includes(q.q.toLowerCase())))
      .sort((a, b) => a.academyNumber.localeCompare(b.academyNumber, undefined, { numeric: true }));
    res.json({ run: { id: run.id, version: run.version, state: run.state, scopeLabel: run.scopeLabel }, items, total: items.length });
  }),
);

// ── Subject-wise performance (aggregates of the stored subject rows) ──
resultReviewRouter.get(
  "/:id/subjects",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const run = await latestRoleScope(req.params.id!);
    const rows = await prisma.subjectResult.findMany({ where: { runId: run.id }, include: { subject: { select: { code: true, name: true } } } });
    const by = new Map<string, typeof rows>(); for (const r of rows) by.set(r.subjectId, [...(by.get(r.subjectId) ?? []), r]);
    const items = [...by.values()].map((g) => {
      const pct = g.map((r) => num(r.percent)).filter((x): x is number => x !== null);
      return { subjectCode: g[0]!.subject.code, subjectName: g[0]!.subject.name, credits: Number(g[0]!.credits), cadets: g.length, passed: g.filter((r) => r.isPass === true).length, failed: g.filter((r) => r.isPass === false).length, incomplete: g.filter((r) => r.incomplete).length, averagePercent: pct.length ? Math.round((pct.reduce((a, b) => a + b, 0) / pct.length) * 100) / 100 : null, highestPercent: pct.length ? Math.max(...pct) : null, lowestPercent: pct.length ? Math.min(...pct) : null };
    }).sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
    res.json({ run: { id: run.id, version: run.version, scopeLabel: run.scopeLabel }, items });
  }),
);

// ── Individual grade sheet exactly as stored for this run (policy snapshot, inputs and outcome per subject) ──
resultReviewRouter.get(
  "/:id/grade-sheet",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ cadetId: z.string() }), req.query);
    const run = await latestRoleScope(req.params.id!);
    const [rows, sem, cum, cadet, wh] = await Promise.all([
      prisma.subjectResult.findMany({ where: { runId: run.id, cadetId: q.cadetId }, include: { subject: { select: { code: true, name: true } } }, orderBy: { subject: { code: "asc" } } }),
      prisma.semesterResult.findFirst({ where: { runId: run.id, cadetId: q.cadetId } }), prisma.cumulativeResult.findFirst({ where: { runId: run.id, cadetId: q.cadetId } }),
      prisma.cadet.findUnique({ where: { id: q.cadetId }, select: { academyNumber: true, fullName: true, fullNameHindi: true, squadron: { select: { name: true } } } }),
      prisma.resultWithholdingReason.findFirst({ where: { runId: run.id, cadetId: q.cadetId, releasedAt: null } }),
    ]);
    if (!cadet || rows.length === 0) throw notFound("No stored result for this cadet in this run");
    const policies = (run.snapshot as { policies?: { id: string; version: number; name: string; status: string }[] } | null)?.policies ?? [];
    res.json({
      run: { id: run.id, version: run.version, state: run.state, scopeLabel: run.scopeLabel, snapshotHash: run.snapshotHash },
      cadet: { academyNumber: cadet.academyNumber, name: cadet.fullName, nameHindi: cadet.fullNameHindi, squadron: cadet.squadron?.name ?? null },
      subjects: rows.map((r) => ({ subjectCode: r.subject.code, subjectName: r.subject.name, credits: Number(r.credits), percent: num(r.percent), grade: r.grade, gradePoint: num(r.gradePoint), isPass: r.isPass, incomplete: r.incomplete, reason: r.reason, policy: policies.find((p) => p.id === r.policyVersionId) ?? null, explanation: r.explanation })),
      sgpa: num(sem?.sgpa), sgpaIncomplete: sem?.incomplete ?? null, cgpa: num(cum?.cgpa),
      withheld: wh ? { reason: wh.reason, since: wh.setAt } : null, policies,
      note: "Values are the stored results of this run version, produced under its policy snapshot; nothing is recalculated here.",
    });
  }),
);
