import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, conflict, HttpError, notFound, pageQuery, paged, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { transitionRun } from "../services/resultEngine/lifecycle.js";

/**
 * Moderation records DECISIONS only. The NDA moderation algorithm and Certificate Key
 * mechanism are undefined (pending decisions #7, #8), so nothing here changes a mark or grade.
 */
export const moderationRouter = Router();

moderationRouter.post(
  "/requests",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ runId: z.string(), rationale: z.string().trim().min(10).max(1000) }), req.body);
    const r = await prisma.$transaction(async (tx) => {
      const run = await tx.resultCompilationRun.findUnique({ where: { id: b.runId } });
      if (!run) throw notFound("Result run not found");
      if (run.state !== "UNDER_REVIEW") throw conflict(`Moderation can only be requested while the result is UNDER_REVIEW (now ${run.state})`);
      const open = await tx.moderationRequest.count({ where: { runId: run.id, status: { in: ["REQUESTED", "UNDER_REVIEW"] } } });
      if (open) throw conflict("An open moderation request already exists for this result");
      const c = await tx.moderationRequest.create({ data: { runId: run.id, requestedById: req.auth!.userId, rationale: b.rationale } });
      await transitionRun(tx, run.id, "MODERATION_PENDING", { from: "UNDER_REVIEW", actorId: req.auth!.userId, reason: b.rationale, approvalRef: c.id });
      await audit(req, { action: "moderation.requested", entityType: "ModerationRequest", entityId: c.id, after: c, reason: b.rationale }, tx);
      return c;
    });
    res.status(201).json(r);
  }),
);

/** Moderation-ready runs: reviewed results with their frozen snapshot hash and the policy versions behind them. */
moderationRouter.get(
  "/eligible",
  requirePermission("results.review"),
  asyncHandler(async (_req, res) => {
    const runs = await prisma.resultCompilationRun.findMany({ where: { state: "UNDER_REVIEW" }, orderBy: { startedAt: "desc" }, take: 100 });
    res.json({ items: runs.map((r) => ({ runId: r.id, scope: r.scopeLabel, version: r.version, snapshotHash: r.snapshotHash, blocking: r.blockingCount, allPoliciesConfirmed: r.allPoliciesConfirmed, policies: ((r.snapshot as { policies?: { id: string; version: number; status: string; name: string }[] } | null)?.policies ?? []).map((p) => ({ id: p.id, version: p.version, status: p.status, name: p.name })) })) });
  }),
);

moderationRouter.get(
  "/requests",
  requirePermission("results.review"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.moderationRequest.findMany({ include: { decisions: true, run: { select: { scopeLabel: true, state: true } } }, orderBy: { createdAt: "desc" }, take: 200 });
    const names = await userNames(items.flatMap((i) => [i.requestedById, ...i.decisions.map((d) => d.deciderId)]));
    res.json({ items: items.map((i) => ({ ...i, requestedByName: names.get(i.requestedById) ?? null, decisions: i.decisions.map((d) => ({ ...d, deciderName: names.get(d.deciderId) ?? null })) })) });
  }),
);

const userNames = async (ids: (string | null | undefined)[]) => new Map((await prisma.user.findMany({ where: { id: { in: [...new Set(ids.filter((x): x is string => !!x))] } }, select: { id: true, displayName: true } })).map((u) => [u.id, u.displayName]));

/** One request with everything the moderation workspace needs: decisions, adjustments (readable), and the compiled subject results adjustments can target. */
moderationRouter.get(
  "/requests/:id",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const m = await prisma.moderationRequest.findUnique({ where: { id: req.params.id! }, include: { decisions: { orderBy: { at: "desc" } }, run: { select: { id: true, scopeLabel: true, state: true, version: true, snapshotHash: true } } } });
    if (!m) throw notFound();
    const adjustments = await prisma.moderationAdjustment.findMany({ where: { requestId: m.id }, orderBy: { proposedAt: "asc" } });
    const results = await prisma.subjectResult.findMany({ where: { runId: m.runId }, include: { cadet: { select: { academyNumber: true, fullName: true } }, subject: { select: { code: true, name: true } } }, orderBy: [{ cadet: { academyNumber: "asc" } }, { subject: { code: "asc" } }] });
    const names = await userNames([m.requestedById, ...m.decisions.map((d) => d.deciderId), ...adjustments.flatMap((a) => [a.proposedById, a.decidedById, a.appliedById])]);
    const cadetOf = new Map(results.map((r) => [r.cadetId, r.cadet])); const subjectOf = new Map(results.map((r) => [r.subjectId, r.subject]));
    res.json({
      id: m.id, status: m.status, rationale: m.rationale, createdAt: m.createdAt, requestedById: m.requestedById, requestedByName: names.get(m.requestedById) ?? null, run: m.run,
      decisions: m.decisions.map((d) => ({ id: d.id, decision: d.decision, detail: (d.detail as { text?: string } | null)?.text ?? null, deciderId: d.deciderId, deciderName: names.get(d.deciderId) ?? null, decidedAt: d.at })),
      adjustments: adjustments.map((a) => ({
        id: a.id, status: a.status, cadetId: a.cadetId, cadet: cadetOf.get(a.cadetId) ?? null, subjectId: a.subjectId, subject: subjectOf.get(a.subjectId) ?? null,
        originalPercent: a.originalPercent === null ? null : Number(a.originalPercent), originalGrade: a.originalGrade, proposedPercent: Number(a.proposedPercent), appliedGrade: a.appliedGrade,
        reason: a.reason, policyRef: a.policyRef, decisionNote: a.decisionNote, proposedById: a.proposedById, proposedByName: names.get(a.proposedById) ?? null, decidedByName: a.decidedById ? names.get(a.decidedById) ?? null : null, appliedByName: a.appliedById ? names.get(a.appliedById) ?? null : null,
      })),
      results: results.map((r) => ({ cadetId: r.cadetId, academyNumber: r.cadet.academyNumber, cadetName: r.cadet.fullName, subjectId: r.subjectId, subjectCode: r.subject.code, subjectName: r.subject.name, percent: r.percent === null ? null : Number(r.percent), grade: r.grade, incomplete: r.incomplete })),
    });
  }),
);

moderationRouter.post(
  "/requests/:id/decide",
  requirePermission("results.moderate"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ decision: z.enum(["NO_CHANGE", "ADJUSTED", "REFER_BACK", "REJECT_REQUEST"]), detail: z.string().trim().min(5).max(1000) }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const m = await tx.moderationRequest.findUnique({ where: { id: req.params.id! } });
      if (!m) throw notFound();
      if (m.status === "DECIDED" || m.status === "REJECTED") throw conflict("Request already decided");
      if (m.requestedById === req.auth!.userId) throw new HttpError(403, "FORBIDDEN", "You cannot decide a moderation request you raised");
      const adj = await tx.moderationAdjustment.findMany({ where: { requestId: m.id }, select: { status: true } });
      const count = (st: string) => adj.filter((x) => x.status === st).length;
      if (b.decision === "NO_CHANGE" && count("APPLIED")) throw conflict("Adjustments were applied; record the outcome as ADJUSTED", undefined, "ADJUSTMENTS_APPLIED");
      if (b.decision === "ADJUSTED") {
        if (!count("APPLIED")) throw conflict("ADJUSTED needs at least one applied adjustment", undefined, "NO_APPLIED_ADJUSTMENT");
        if (count("PROPOSED") || count("APPROVED")) throw conflict("Review/apply or withdraw every open adjustment before deciding", undefined, "OPEN_ADJUSTMENTS");
      }
      if ((b.decision === "REFER_BACK" || b.decision === "REJECT_REQUEST") && count("APPLIED")) throw conflict("Applied adjustments cannot be discarded by this decision; record ADJUSTED, or recompile via a new run", undefined, "ADJUSTMENTS_APPLIED");
      if (b.decision === "REFER_BACK" || b.decision === "REJECT_REQUEST") await tx.moderationAdjustment.updateMany({ where: { requestId: m.id, status: { in: ["PROPOSED", "APPROVED"] } }, data: { status: "WITHDRAWN", decisionNote: `Request ${b.decision}` } });
      await tx.moderationDecision.create({ data: { requestId: m.id, deciderId: req.auth!.userId, decision: b.decision, detail: { text: b.detail } } });
      const u = await tx.moderationRequest.update({ where: { id: m.id }, data: { status: b.decision === "REJECT_REQUEST" ? "REJECTED" : "DECIDED" } });
      // decisions are recorded, never calculated: NO_CHANGE / rejected request → back to review; REFER_BACK → recompile
      await transitionRun(tx, m.runId, b.decision === "REFER_BACK" ? "COMPILED" : "UNDER_REVIEW", { from: "MODERATION_PENDING", actorId: req.auth!.userId, reason: b.detail, approvalRef: m.id });
      await audit(req, { action: `moderation.${b.decision.toLowerCase()}`, entityType: "ModerationRequest", entityId: m.id, reason: b.detail }, tx);
      return u;
    });
    res.json(out);
  }),
);

/** Certificate Key verification is intentionally NOT implemented: no mechanism has been defined. */
moderationRouter.post("/certificate-key/verify", requirePermission("results.moderate"), (_req, _res, next) =>
  next(new HttpError(501, "POLICY_BLOCKED", "Policy Configuration Required: the Certificate Key mechanism has not been defined by NDA (pending decision #8). No ordinary string is accepted as a certificate.")),
);

moderationRouter.get("/advisory-board", requirePermission("results.moderate"), asyncHandler(async (_req, res) => res.json({ items: await prisma.advisoryBoardRecord.findMany({ orderBy: { createdAt: "desc" }, take: 100 }) })));
moderationRouter.post(
  "/advisory-board",
  requirePermission("results.moderate"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ runId: z.string().optional(), heldOn: z.coerce.date().optional(), minutes: z.string().trim().min(5).max(5000) }), req.body);
    const r = await prisma.$transaction(async (tx) => { const c = await tx.advisoryBoardRecord.create({ data: b }); await audit(req, { action: "advisory_board.recorded", entityType: "AdvisoryBoardRecord", entityId: c.id }, tx); return c; });
    res.status(201).json(r);
  }),
);

// ── Withholding, publications, amendment requests (mounted under /results, before /:id) ──
export const resultsExtraRouter = Router();

resultsExtraRouter.get(
  "/publications",
  requirePermission("results.review"),
  asyncHandler(async (_req, res) => res.json({ items: await prisma.resultPublication.findMany({ include: { run: { select: { scopeLabel: true } }, _count: { select: { versions: true } } }, orderBy: { publishedAt: "desc" }, take: 100 }) })),
);

resultsExtraRouter.post(
  "/:id/withhold",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ cadetId: z.string(), reason: z.string().trim().min(5).max(500) }), req.body);
    const w = await prisma.$transaction(async (tx) => {
      const run = await tx.resultCompilationRun.findUnique({ where: { id: req.params.id! } });
      if (!run) throw notFound("Result run not found");
      if (run.state === "PUBLISHED") throw conflict("Already published; use the amendment process");
      if (await tx.resultWithholdingReason.findFirst({ where: { runId: run.id, cadetId: b.cadetId, releasedAt: null } })) throw conflict("This cadet's result is already withheld");
      const c = await tx.resultWithholdingReason.create({ data: { runId: run.id, cadetId: b.cadetId, reason: b.reason, setById: req.auth!.userId } });
      await audit(req, { action: "results.withheld", entityType: "ResultCompilationRun", entityId: run.id, after: { cadetId: b.cadetId }, reason: b.reason }, tx);
      return c;
    });
    res.status(201).json(w);
  }),
);

resultsExtraRouter.post(
  "/withholdings/:wid/release",
  requirePermission("results.approve"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(500) }), req.body);
    const w = await prisma.$transaction(async (tx) => {
      const cur = await tx.resultWithholdingReason.findUnique({ where: { id: req.params.wid! } });
      if (!cur) throw notFound();
      if (cur.releasedAt) throw conflict("Already released");
      const u = await tx.resultWithholdingReason.update({ where: { id: cur.id }, data: { releasedAt: new Date() } });
      await audit(req, { action: "results.withholding_released", entityType: "ResultWithholdingReason", entityId: cur.id, reason }, tx);
      return u;
    });
    res.json(w);
  }),
);

resultsExtraRouter.get(
  "/corrections",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ status: z.enum(["PENDING", "APPROVED_PENDING_APPLICATION", "REJECTED", "APPLIED"]).optional(), cadetId: z.string().optional(), publicationId: z.string().optional() }), req.query);
    const where = { ...(q.status ? { status: q.status } : {}), ...(q.cadetId ? { cadetId: q.cadetId } : {}), ...(q.publicationId ? { publicationId: q.publicationId } : {}) };
    const [items, total] = await Promise.all([prisma.resultCorrectionRequest.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }), prisma.resultCorrectionRequest.count({ where })]);
    res.json({ ...paged(items, total, q.page, q.pageSize) });
  }),
);

/**
 * Amendment of a PUBLISHED result. A published result is never edited in place: the amendment is requested (with the
 * original values captured), reviewed by someone else, and APPLIED by linking it to a newer PUBLISHED version of the
 * same scope that was produced through the normal pipeline (marks correction → recompile with replaceRunId → approval → publication).
 */
resultsExtraRouter.post(
  "/corrections",
  requirePermission("results.amend"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ publicationId: z.string(), cadetId: z.string(), reason: z.string().trim().min(10).max(1000), proposedChange: z.record(z.unknown()).optional(), annexureIds: z.array(z.string()).max(10).default([]) }), req.body);
    const r = await prisma.$transaction(async (tx) => {
      const pub = await tx.resultPublication.findUnique({ where: { id: b.publicationId }, include: { run: { select: { state: true } } } });
      if (!pub) throw notFound("Publication not found");
      if (pub.run.state !== "PUBLISHED") throw conflict(`This publication is ${pub.run.state}; only the current published version can be amended`, undefined, "NOT_CURRENT");
      const version = await tx.resultPublicationVersion.findFirst({ where: { publicationId: pub.id, cadetId: b.cadetId } });
      if (!version) throw notFound("That cadet has no published result in this publication");
      if (await tx.resultCorrectionRequest.findFirst({ where: { publicationId: pub.id, cadetId: b.cadetId, status: { in: ["PENDING", "APPROVED_PENDING_APPLICATION"] } } })) throw conflict("An open amendment already exists for this cadet and publication", undefined, "DUPLICATE");
      if (b.annexureIds.length && (await tx.annexureFile.count({ where: { id: { in: b.annexureIds } } })) !== new Set(b.annexureIds).size) throw badRequest("An annexure does not exist");
      const c = await tx.resultCorrectionRequest.create({ data: { publicationId: pub.id, cadetId: b.cadetId, reason: b.reason, requestedById: req.auth!.userId, originalValues: version.payload as never, proposedChange: (b.proposedChange ?? null) as never, annexureIds: b.annexureIds } });
      await audit(req, { action: "results.amendment_requested", entityType: "ResultCorrectionRequest", entityId: c.id, after: { publicationId: pub.id, cadetId: b.cadetId }, reason: b.reason }, tx);
      return c;
    });
    res.status(201).json(r);
  }),
);
resultsExtraRouter.post(
  "/corrections/:cid/decide",
  requirePermission("results.approve"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ approve: z.boolean(), note: z.string().trim().min(5).max(500) }), req.body);
    const r = await prisma.$transaction(async (tx) => {
      const cur = await tx.resultCorrectionRequest.findUnique({ where: { id: req.params.cid! } });
      if (!cur) throw notFound();
      if (cur.requestedById === req.auth!.userId) throw new HttpError(403, "FORBIDDEN", "You cannot decide your own request");
      const c = await tx.resultCorrectionRequest.updateMany({ where: { id: cur.id, status: "PENDING" }, data: { status: b.approve ? "APPROVED_PENDING_APPLICATION" : "REJECTED", decidedById: req.auth!.userId, decidedAt: new Date(), decisionNote: b.note } });
      if (c.count !== 1) throw conflict("Already decided", undefined, "ALREADY_DECIDED");
      await audit(req, { action: b.approve ? "results.amendment_approved" : "results.amendment_rejected", entityType: "ResultCorrectionRequest", entityId: cur.id, reason: b.note }, tx);
      return tx.resultCorrectionRequest.findUniqueOrThrow({ where: { id: cur.id } });
    });
    res.json(r);
  }),
);

/** Apply an approved amendment by linking the NEWER published version that carries the corrected result. Nothing is overwritten. */
resultsExtraRouter.post(
  "/corrections/:cid/apply",
  requirePermission("results.amend"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ newPublicationId: z.string() }), req.body);
    const r = await prisma.$transaction(async (tx) => {
      const cur = await tx.resultCorrectionRequest.findUnique({ where: { id: req.params.cid! } });
      if (!cur) throw notFound();
      if (cur.status === "APPLIED") throw conflict("Already applied", undefined, "ALREADY_APPLIED");
      if (cur.status !== "APPROVED_PENDING_APPLICATION") throw conflict(`The amendment is ${cur.status}; it must be approved before it is applied`, undefined, "NOT_APPROVED");
      if (cur.requestedById === req.auth!.userId) throw new HttpError(403, "FORBIDDEN", "The requester cannot apply their own amendment (separation of duties)");
      const oldPub = await tx.resultPublication.findUniqueOrThrow({ where: { id: cur.publicationId }, include: { run: true } });
      const newPub = await tx.resultPublication.findUnique({ where: { id: b.newPublicationId }, include: { run: true } });
      if (!newPub) throw notFound("The newer publication was not found");
      if (newPub.run.scopeKey !== oldPub.run.scopeKey || newPub.version <= oldPub.version) throw conflict("The newer publication must be a later version of the same result scope", undefined, "NOT_A_NEWER_VERSION");
      if (newPub.run.state !== "PUBLISHED") throw conflict("The newer publication must be the current PUBLISHED version", undefined, "NOT_CURRENT");
      const nv = await tx.resultPublicationVersion.findFirst({ where: { publicationId: newPub.id, cadetId: cur.cadetId } });
      if (!nv) throw conflict("The newer publication does not contain a result for this cadet", undefined, "CADET_NOT_PUBLISHED");
      const claim = await tx.resultCorrectionRequest.updateMany({ where: { id: cur.id, status: "APPROVED_PENDING_APPLICATION" }, data: { status: "APPLIED", appliedPublicationId: newPub.id, appliedById: req.auth!.userId, appliedAt: new Date() } });
      if (claim.count !== 1) throw conflict("Already applied", undefined, "ALREADY_APPLIED");
      await audit(req, { action: "results.amendment_applied", entityType: "ResultCorrectionRequest", entityId: cur.id, before: cur.originalValues, after: { appliedPublicationId: newPub.id, newVersion: newPub.version, result: nv.payload } }, tx);
      return tx.resultCorrectionRequest.findUniqueOrThrow({ where: { id: cur.id } });
    });
    res.json(r);
  }),
);
