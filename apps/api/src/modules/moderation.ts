import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, conflict, HttpError, notFound, parse } from "../http.js";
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
    res.json({ items });
  }),
);

moderationRouter.post(
  "/requests/:id/decide",
  requirePermission("results.moderate"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ decision: z.enum(["NO_CHANGE", "REFER_BACK", "REJECT_REQUEST"]), detail: z.string().trim().min(5).max(1000) }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const m = await tx.moderationRequest.findUnique({ where: { id: req.params.id! } });
      if (!m) throw notFound();
      if (m.status === "DECIDED" || m.status === "REJECTED") throw conflict("Request already decided");
      if (m.requestedById === req.auth!.userId) throw new HttpError(403, "FORBIDDEN", "You cannot decide a moderation request you raised");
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

resultsExtraRouter.get("/corrections", requirePermission("results.review"), asyncHandler(async (_req, res) => res.json({ items: await prisma.resultCorrectionRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200 }) })));
resultsExtraRouter.post(
  "/corrections",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ publicationId: z.string(), cadetId: z.string(), reason: z.string().trim().min(10).max(1000) }), req.body);
    const r = await prisma.$transaction(async (tx) => {
      if (!(await tx.resultPublication.findUnique({ where: { id: b.publicationId } }))) throw notFound("Publication not found");
      const c = await tx.resultCorrectionRequest.create({ data: { ...b, requestedById: req.auth!.userId } });
      await audit(req, { action: "results.amendment_requested", entityType: "ResultCorrectionRequest", entityId: c.id, reason: b.reason }, tx);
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
      if (cur.status !== "PENDING") throw conflict("Already decided");
      if (cur.requestedById === req.auth!.userId) throw new HttpError(403, "FORBIDDEN", "You cannot decide your own request");
      const u = await tx.resultCorrectionRequest.update({ where: { id: cur.id }, data: { status: b.approve ? "APPROVED_PENDING_APPLICATION" : "REJECTED" } });
      await audit(req, { action: b.approve ? "results.amendment_approved" : "results.amendment_rejected", entityType: "ResultCorrectionRequest", entityId: cur.id, reason: b.note }, tx);
      return u;
    });
    res.json(r);
  }),
);
