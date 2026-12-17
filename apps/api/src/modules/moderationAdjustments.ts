import { Router } from "express";
import { z } from "zod";
import { GradingPolicyService, SemesterResultService, CumulativeResultService, type SubjectComputed } from "@nda/academic-domain";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, conflict, forbidden, HttpError, notFound, pageQuery, paged, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { loadPolicy } from "../services/resultEngine/policies.js";

/**
 * Moderation ADJUSTMENTS.
 *
 * Infrastructure implemented: proposal (with the original values captured), annexure evidence, authorised review,
 * approved application through the academic engine (band lookup + credit-weighted SGPA/CGPA recomputation),
 * duplicate-application prevention, history.
 *
 * NOT invented: the moderation formula, who may moderate which scope, caps on the size of an adjustment, and the
 * Certificate Key. Application is therefore BLOCKED (409 POLICY_BLOCKED) until an authorised moderation policy
 * authority has been recorded with PUT /moderation/policy. Proposing and reviewing remain available.
 */
export const moderationPolicyRouter = Router();
export const adjustmentsRouter = Router();

const SETTING = "moderation.policy_authority";
const authority = async (db: typeof prisma | Parameters<Parameters<typeof prisma.$transaction>[0]>[0] = prisma) => {
  const v = (await db.systemSetting.findUnique({ where: { key: SETTING } }))?.value;
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

moderationPolicyRouter.get(
  "/policy",
  requirePermission("results.review"),
  asyncHandler(async (_req, res) => {
    const a = await authority();
    res.json({ configured: a !== null, authority: a, adjustmentApplication: a ? "ENABLED" : "POLICY_BLOCKED", certificateKey: "POLICY_BLOCKED", note: a ? undefined : "No moderation policy authority is recorded. Adjustments can be proposed and reviewed but not applied (pending NDA decision #7)." });
  }),
);

/** Records WHICH authority approved the moderation policy (free text, e.g. an order reference). It defines no formula. */
moderationPolicyRouter.put(
  "/policy",
  requirePermission("moderation.configure"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ authority: z.string().trim().min(5).max(300).nullable(), reason: z.string().trim().min(5).max(500) }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const before = await authority(tx);
      await tx.systemSetting.update({ where: { key: SETTING }, data: { value: (b.authority ?? null) as never, updatedById: req.auth!.userId } });
      await audit(req, { action: "moderation.policy_configured", entityType: "SystemSetting", entityId: SETTING, before: { authority: before }, after: { authority: b.authority }, reason: b.reason }, tx);
      return b.authority;
    });
    res.json({ configured: out !== null, authority: out });
  }),
);

const adjView = (a: any) => ({
  id: a.id, requestId: a.requestId, runId: a.runId, cadetId: a.cadetId, subjectId: a.subjectId,
  original: { percent: a.originalPercent === null ? null : Number(a.originalPercent), grade: a.originalGrade, gradePoint: a.originalGradePoint === null ? null : Number(a.originalGradePoint) },
  proposed: { percent: Number(a.proposedPercent) },
  applied: a.status === "APPLIED" ? { grade: a.appliedGrade, gradePoint: a.appliedGradePoint === null ? null : Number(a.appliedGradePoint) } : null,
  reason: a.reason, policyRef: a.policyRef, status: a.status, annexureIds: a.annexureIds, decisionNote: a.decisionNote,
  proposedById: a.proposedById, proposedAt: a.proposedAt, decidedById: a.decidedById, decidedAt: a.decidedAt, appliedById: a.appliedById, appliedAt: a.appliedAt,
});

const openRequest = async (tx: any, requestId: string) => {
  const m = await tx.moderationRequest.findUnique({ where: { id: requestId }, include: { run: true } });
  if (!m) throw notFound("Moderation request not found");
  if (!["REQUESTED", "UNDER_REVIEW"].includes(m.status)) throw conflict(`The moderation request is ${m.status}; adjustments can only change while it is open`, undefined, "MODERATION_CLOSED");
  if (m.run.state !== "MODERATION_PENDING") throw conflict(`The result is ${m.run.state}, not MODERATION_PENDING`, undefined, "RUN_STATE");
  return m;
};

/** Propose an adjustment for one cadet's subject result inside an open moderation request. */
adjustmentsRouter.post(
  "/requests/:id/adjustments",
  requirePermission("moderation.propose"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({
      cadetId: z.string(), subjectId: z.string(),
      proposedPercent: z.coerce.number().min(0).max(100).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "at most 2 decimals"),
      reason: z.string().trim().min(10).max(1000), annexureIds: z.array(z.string()).max(10).default([]),
    }), req.body);
    const row = await prisma.$transaction(async (tx) => {
      const m = await openRequest(tx, req.params.id!);
      const sr = await tx.subjectResult.findUnique({ where: { runId_cadetId_subjectId: { runId: m.runId, cadetId: b.cadetId, subjectId: b.subjectId } } });
      if (!sr) throw notFound("No compiled subject result exists for that cadet and subject in this run");
      if (sr.incomplete || sr.percent === null) throw conflict("An incomplete subject result cannot be moderated", undefined, "INCOMPLETE_RESULT");
      if (Number(sr.percent) === b.proposedPercent) throw badRequest("The proposed percentage equals the current one");
      if (await tx.resultWithholdingReason.findFirst({ where: { runId: m.runId, cadetId: b.cadetId, releasedAt: null } })) throw conflict("This cadet's result is withheld", undefined, "WITHHELD");
      if (b.annexureIds.length && (await tx.annexureFile.count({ where: { id: { in: b.annexureIds } } })) !== new Set(b.annexureIds).size) throw badRequest("An annexure does not exist");
      const dup = await tx.moderationAdjustment.findUnique({ where: { requestId_cadetId_subjectId: { requestId: m.id, cadetId: b.cadetId, subjectId: b.subjectId } } });
      if (dup) throw conflict("An adjustment for this cadet and subject already exists in this request", { adjustmentId: dup.id, status: dup.status }, "DUPLICATE");
      const a = await tx.moderationAdjustment.create({
        data: { requestId: m.id, runId: m.runId, cadetId: b.cadetId, subjectId: b.subjectId, originalPercent: sr.percent, originalGrade: sr.grade, originalGradePoint: sr.gradePoint, proposedPercent: b.proposedPercent, reason: b.reason, policyRef: (await authority(tx)) ?? "UNCONFIGURED", proposedById: req.auth!.userId, annexureIds: b.annexureIds },
      });
      await audit(req, { action: "moderation.adjustment_proposed", entityType: "ModerationAdjustment", entityId: a.id, after: adjView(a), reason: b.reason }, tx);
      return a;
    });
    res.status(201).json(adjView(row));
  }),
);

adjustmentsRouter.get(
  "/adjustments",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ requestId: z.string().optional(), runId: z.string().optional(), cadetId: z.string().optional(), status: z.enum(["PROPOSED", "APPROVED", "REJECTED", "APPLIED", "WITHDRAWN"]).optional() }), req.query);
    const where = { ...(q.requestId ? { requestId: q.requestId } : {}), ...(q.runId ? { runId: q.runId } : {}), ...(q.cadetId ? { cadetId: q.cadetId } : {}), ...(q.status ? { status: q.status } : {}) };
    const [items, total] = await Promise.all([prisma.moderationAdjustment.findMany({ where, orderBy: { proposedAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }), prisma.moderationAdjustment.count({ where })]);
    res.json(paged(items.map(adjView), total, q.page, q.pageSize));
  }),
);

adjustmentsRouter.get(
  "/adjustments/:aid",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const a = await prisma.moderationAdjustment.findUnique({ where: { id: req.params.aid! } });
    if (!a) throw notFound("Adjustment not found");
    const history = await prisma.auditEvent.findMany({ where: { entityType: "ModerationAdjustment", entityId: a.id }, orderBy: { at: "asc" }, select: { action: true, actorUsername: true, at: true, reason: true } });
    res.json({ ...adjView(a), history });
  }),
);

/** Authorised review. The proposer cannot review their own adjustment. */
adjustmentsRouter.post(
  "/adjustments/:aid/decide",
  requirePermission("results.moderate"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ approve: z.boolean(), note: z.string().trim().min(5).max(500) }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const a = await tx.moderationAdjustment.findUnique({ where: { id: req.params.aid! } });
      if (!a) throw notFound("Adjustment not found");
      await openRequest(tx, a.requestId);
      if (a.proposedById === req.auth!.userId) throw forbidden("You cannot review an adjustment you proposed (separation of duties)");
      const claimed = await tx.moderationAdjustment.updateMany({ where: { id: a.id, status: "PROPOSED" }, data: { status: b.approve ? "APPROVED" : "REJECTED", decidedById: req.auth!.userId, decidedAt: new Date(), decisionNote: b.note } });
      if (claimed.count !== 1) throw conflict(`Adjustment is already ${a.status}`, undefined, "ALREADY_DECIDED");
      const u = await tx.moderationAdjustment.findUniqueOrThrow({ where: { id: a.id } });
      await audit(req, { action: b.approve ? "moderation.adjustment_approved" : "moderation.adjustment_rejected", entityType: "ModerationAdjustment", entityId: a.id, reason: b.note }, tx);
      return u;
    });
    res.json(adjView(out));
  }),
);

adjustmentsRouter.post(
  "/adjustments/:aid/withdraw",
  requirePermission("moderation.propose"),
  asyncHandler(async (req, res) => {
    const { note } = parse(z.object({ note: z.string().trim().min(5).max(500) }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const a = await tx.moderationAdjustment.findUnique({ where: { id: req.params.aid! } });
      if (!a) throw notFound("Adjustment not found");
      if (a.proposedById !== req.auth!.userId) throw forbidden("Only the proposer can withdraw an adjustment");
      const c = await tx.moderationAdjustment.updateMany({ where: { id: a.id, status: { in: ["PROPOSED", "APPROVED"] } }, data: { status: "WITHDRAWN", decisionNote: note } });
      if (c.count !== 1) throw conflict(`Adjustment is ${a.status} and can no longer be withdrawn`, undefined, "NOT_WITHDRAWABLE");
      await audit(req, { action: "moderation.adjustment_withdrawn", entityType: "ModerationAdjustment", entityId: a.id, reason: note }, tx);
      return tx.moderationAdjustment.findUniqueOrThrow({ where: { id: a.id } });
    });
    res.json(adjView(out));
  }),
);

/**
 * Apply an APPROVED adjustment. Allowed only while the run is MODERATION_PENDING (a published result is never edited — use
 * the amendment process), only with a configured policy authority, and only for ABSOLUTE grading policies (relative grading
 * would need NDA-defined rules for re-ranking).
 */
adjustmentsRouter.post(
  "/adjustments/:aid/apply",
  requirePermission("moderation.apply"),
  asyncHandler(async (req, res) => {
    const out = await prisma.$transaction(
      async (tx) => {
        const auth = await authority(tx);
        if (!auth) throw new HttpError(409, "POLICY_BLOCKED", "Policy Configuration Required: no moderation policy authority has been recorded (pending NDA decision #7). Adjustments cannot be applied.");
        const a = await tx.moderationAdjustment.findUnique({ where: { id: req.params.aid! } });
        if (!a) throw notFound("Adjustment not found");
        const m = await openRequest(tx, a.requestId);
        if (a.status === "APPLIED") throw conflict("This adjustment was already applied", undefined, "ALREADY_APPLIED");
        if (a.status !== "APPROVED") throw conflict(`Only an APPROVED adjustment can be applied (it is ${a.status})`, undefined, "NOT_APPROVED");
        if (a.proposedById === req.auth!.userId) throw forbidden("The proposer cannot apply their own adjustment (separation of duties)");

        const sr = await tx.subjectResult.findUnique({ where: { runId_cadetId_subjectId: { runId: a.runId, cadetId: a.cadetId, subjectId: a.subjectId } } });
        if (!sr || sr.percent === null || Number(sr.percent) !== Number(a.originalPercent)) throw conflict("The compiled subject result changed after the adjustment was proposed; propose it again", undefined, "STALE_ADJUSTMENT");
        if (!sr.policyVersionId) throw conflict("The subject result has no recorded grading policy", undefined, "NO_POLICY");
        if (await tx.resultWithholdingReason.findFirst({ where: { runId: a.runId, cadetId: a.cadetId, releasedAt: null } })) throw conflict("This cadet's result is withheld", undefined, "WITHHELD");
        const lp = await loadPolicy(tx, sr.policyVersionId);
        if (lp.policy.mode === "RELATIVE") throw new HttpError(409, "POLICY_BLOCKED", "Policy Configuration Required: moderating relatively-graded subjects needs NDA-defined re-ranking rules.");

        // claim first: of two concurrent applications exactly one proceeds
        const claim = await tx.moderationAdjustment.updateMany({ where: { id: a.id, status: "APPROVED" }, data: { status: "APPLIED", appliedAt: new Date(), appliedById: req.auth!.userId } });
        if (claim.count !== 1) throw conflict("This adjustment was already applied", undefined, "ALREADY_APPLIED");

        const band = GradingPolicyService.gradeForPercent(Number(a.proposedPercent), lp.policy);
        const prevExpl = (sr.explanation && typeof sr.explanation === "object" ? sr.explanation : {}) as Record<string, unknown>;
        await tx.subjectResult.update({
          where: { id: sr.id },
          data: { percent: a.proposedPercent, grade: band.grade, gradePoint: band.gradePoint, isPass: band.isPass, incomplete: false, explanation: { ...prevExpl, moderation: { adjustmentId: a.id, originalPercent: Number(a.originalPercent), originalGrade: a.originalGrade, originalGradePoint: a.originalGradePoint === null ? null : Number(a.originalGradePoint), proposedPercent: Number(a.proposedPercent), authority: auth, appliedById: req.auth!.userId } } as never },
        });

        // recompute the cadet's SGPA/CGPA with the same engine functions and rounding policy the compilation used
        const snap = (m.run.snapshot ?? {}) as { semesterRoundingPolicyId?: string };
        const roundingPolicy = snap.semesterRoundingPolicyId ? (await loadPolicy(tx, snap.semesterRoundingPolicyId)).policy : lp.policy;
        const rows = await tx.subjectResult.findMany({ where: { runId: a.runId, cadetId: a.cadetId } });
        const cur: SubjectComputed[] = rows.map((r) => ({ subjectId: r.subjectId, credits: Number(r.credits), percent: r.percent === null ? null : Number(r.percent), grade: r.grade, gradePoint: r.gradePoint === null ? null : Number(r.gradePoint), isPass: r.isPass, incomplete: r.incomplete }));
        const sgpa = SemesterResultService.gradePointAverage(cur, roundingPolicy);
        const prior = await tx.subjectResult.findMany({ where: { cadetId: a.cadetId, gradePoint: { not: null }, run: { state: "PUBLISHED", NOT: { semesterId: m.run.semesterId } } } });
        const old: SubjectComputed[] = prior.map((p) => ({ subjectId: p.subjectId, credits: Number(p.credits), percent: Number(p.percent), grade: p.grade, gradePoint: Number(p.gradePoint), isPass: p.isPass, incomplete: false }));
        const cgpa = CumulativeResultService.gradePointAverage([...old, ...cur], roundingPolicy);
        await tx.semesterResult.updateMany({ where: { runId: a.runId, cadetId: a.cadetId }, data: { sgpa, incomplete: sgpa === null } });
        await tx.cumulativeResult.updateMany({ where: { runId: a.runId, cadetId: a.cadetId }, data: { cgpa } });
        await tx.moderationAdjustment.update({ where: { id: a.id }, data: { appliedGrade: band.grade, appliedGradePoint: band.gradePoint } });
        await audit(req, { action: "moderation.adjustment_applied", entityType: "ModerationAdjustment", entityId: a.id, before: { percent: Number(a.originalPercent), grade: a.originalGrade, gradePoint: a.originalGradePoint === null ? null : Number(a.originalGradePoint) }, after: { percent: Number(a.proposedPercent), grade: band.grade, gradePoint: band.gradePoint, sgpa, cgpa, policyAuthority: auth } }, tx);
        return { adjustment: await tx.moderationAdjustment.findUniqueOrThrow({ where: { id: a.id } }), sgpa, cgpa };
      },
      { timeout: 30_000 },
    );
    res.json({ adjustment: adjView(out.adjustment), recalculated: { sgpa: out.sgpa, cgpa: out.cgpa } });
  }),
);
