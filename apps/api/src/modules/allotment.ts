import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, conflict, notFound, parse, unprocessable } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { sha256 } from "../security/crypto.js";
import { audit } from "../services/audit.js";
import { planAllotment, type Plan, type PlanCadet, type PlanRule } from "../services/allotment.js";

type Db = Parameters<Parameters<typeof prisma.$transaction>[0]>[0] | typeof prisma;

/**
 * Automatic class allotment. NO allotment policy ships with the system:
 *  - rules are data created by authorised officers;
 *  - a preview can be produced from DRAFT rules (clearly labelled) but a COMMIT needs every rule used to be CONFIRMED,
 *    which in turn needs a cited authority;
 *  - commit is atomic, re-validated against current data, idempotent and keeps the allocation history.
 */
export const allotmentRouter = Router();

const criteria = z.object({ squadronIds: z.array(z.string()).max(50).optional(), order: z.enum(["ACADEMY_NUMBER", "NAME"]).optional() }).strict();
const ruleBody = z.object({
  name: z.string().trim().min(2).max(120), academicYearId: z.string(), courseId: z.string(), semesterId: z.string().nullable().optional(),
  targetClassId: z.string(), priority: z.number().int().min(1).max(10000).default(100), maxCapacity: z.number().int().min(1).max(5000).nullable().optional(),
  criteria: criteria.default({}),
});

/** Structural validation only (no policy): the class must exist, be active and belong to the rule's course/semester/year. */
async function validateRule(db: Db, b: z.infer<typeof ruleBody>) {
  const cls = await db.classGroup.findUnique({ where: { id: b.targetClassId }, include: { semester: true } });
  if (!cls || !cls.active) throw unprocessable("Target class not found or inactive", undefined, "INVALID_TARGET_CLASS");
  if (cls.courseId !== b.courseId) throw unprocessable("The target class belongs to a different course", undefined, "COURSE_MISMATCH");
  if (b.semesterId && cls.semesterId !== b.semesterId) throw unprocessable("The target class belongs to a different semester", undefined, "SEMESTER_MISMATCH");
  if (cls.semester && cls.semester.academicYearId !== b.academicYearId) throw unprocessable("The target class belongs to a different academic year", undefined, "YEAR_MISMATCH");
  if (!(await db.academicYear.findUnique({ where: { id: b.academicYearId } }))) throw notFound("Academic year not found");
  if (b.criteria.squadronIds?.length && (await db.squadron.count({ where: { id: { in: b.criteria.squadronIds } } })) !== new Set(b.criteria.squadronIds).size) throw badRequest("A squadron in the criteria does not exist");
}

allotmentRouter.get(
  "/rules",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ academicYearId: z.string().optional(), courseId: z.string().optional(), status: z.string().optional() }), req.query);
    const items = await prisma.allotmentRule.findMany({ where: { ...q }, orderBy: [{ priority: "asc" }, { createdAt: "asc" }], take: 500 });
    res.json({ items, notice: "No allotment rule is built in. Rules are supplied and confirmed by authorised officers." });
  }),
);

allotmentRouter.post(
  "/rules",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const b = parse(ruleBody, req.body);
    const r = await prisma.$transaction(async (tx) => {
      await validateRule(tx, b);
      const c = await tx.allotmentRule.create({ data: { ...b, semesterId: b.semesterId ?? null, maxCapacity: b.maxCapacity ?? null, criteria: b.criteria as never, createdById: req.auth!.userId } });
      await audit(req, { action: "allotment.rule_created", entityType: "AllotmentRule", entityId: c.id, after: c }, tx);
      return c;
    });
    res.status(201).json(r);
  }),
);

allotmentRouter.patch(
  "/rules/:id",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const b = parse(ruleBody.partial(), req.body);
    const r = await prisma.$transaction(async (tx) => {
      const cur = await tx.allotmentRule.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Rule not found");
      if (cur.status !== "DRAFT") throw conflict(`A ${cur.status} rule cannot be edited; create a new rule`, undefined, "RULE_IMMUTABLE");
      const merged = ruleBody.parse({ ...cur, criteria: cur.criteria, ...b });
      await validateRule(tx, merged);
      const u = await tx.allotmentRule.update({ where: { id: cur.id }, data: { ...b, criteria: (b.criteria ?? cur.criteria) as never } });
      await audit(req, { action: "allotment.rule_updated", entityType: "AllotmentRule", entityId: cur.id, before: cur, after: u }, tx);
      return u;
    });
    res.json(r);
  }),
);

for (const [path, to] of [["confirm", "CONFIRMED"], ["retire", "RETIRED"]] as const) {
  allotmentRouter.post(
    `/rules/:id/${path}`,
    requirePermission("class.allocate"),
    asyncHandler(async (req, res) => {
      const b = parse(z.object({ authority: z.string().trim().min(5).max(300).optional(), reason: z.string().trim().min(5).max(300) }), req.body);
      if (to === "CONFIRMED" && !b.authority) throw badRequest("authority is required to confirm a rule: cite the NDA instruction that defines it");
      const r = await prisma.$transaction(async (tx) => {
        const cur = await tx.allotmentRule.findUnique({ where: { id: req.params.id! } });
        if (!cur) throw notFound("Rule not found");
        if (to === "CONFIRMED" && cur.status !== "DRAFT") throw conflict("Only a DRAFT rule can be confirmed");
        if (to === "RETIRED" && cur.status === "RETIRED") throw conflict("Already retired");
        if (to === "CONFIRMED" && cur.createdById === req.auth!.userId) throw new (await import("../http.js")).HttpError(403, "FORBIDDEN", "A rule must be confirmed by someone other than its author");
        const u = await tx.allotmentRule.update({ where: { id: cur.id }, data: to === "CONFIRMED" ? { status: to, authority: b.authority, confirmedById: req.auth!.userId, confirmedAt: new Date() } : { status: to } });
        await audit(req, { action: `allotment.rule_${path}ed`, entityType: "AllotmentRule", entityId: cur.id, before: { status: cur.status }, after: { status: to, authority: b.authority }, reason: b.reason }, tx);
        return u;
      });
      res.json(r);
    }),
  );
}

// ── planning ─────────────────────────────────────────────────────────────
const scope = z.object({ academicYearId: z.string(), courseId: z.string(), semesterId: z.string().nullable().optional() });

async function computePlan(db: Db, s: z.infer<typeof scope>) {
  const rules = await db.allotmentRule.findMany({ where: { academicYearId: s.academicYearId, courseId: s.courseId, status: { in: ["DRAFT", "CONFIRMED"] }, ...(s.semesterId ? { OR: [{ semesterId: s.semesterId }, { semesterId: null }] } : {}) } });
  if (rules.length === 0) throw unprocessable("Policy Configuration Required: no allotment rules are configured for this course and academic year. NDA's allotment rules must be entered and confirmed first.", undefined, "POLICY_CONFIGURATION_REQUIRED");
  const cadets = await db.cadet.findMany({ where: { courseId: s.courseId, status: "ACTIVE" }, select: { id: true, academyNumber: true, fullName: true, squadronId: true, allocations: { where: { toDate: null }, select: { classGroupId: true } } } });
  const cadetIds = new Set(cadets.map((c) => c.id));
  const targets = [...new Set(rules.map((r) => r.targetClassId))];
  const open = await db.cadetClassAllocation.findMany({ where: { classGroupId: { in: targets }, toDate: null }, select: { cadetId: true, classGroupId: true } });
  const occ = (classId: string) => open.filter((o) => o.classGroupId === classId && !cadetIds.has(o.cadetId)).length;
  const pc: PlanCadet[] = cadets.map((c) => ({ id: c.id, academyNumber: c.academyNumber, fullName: c.fullName, squadronId: c.squadronId, currentClassId: c.allocations[0]?.classGroupId ?? null }));
  const pr: PlanRule[] = rules.map((r) => ({ id: r.id, name: r.name, targetClassId: r.targetClassId, priority: r.priority, maxCapacity: r.maxCapacity, occupied: occ(r.targetClassId), criteria: r.criteria as PlanRule["criteria"] }));
  const plan = planAllotment(pc, pr);
  const usedRuleIds = new Set([...plan.assignments.map((a) => a.ruleId), ...plan.perRule.filter((p) => p.assigned > 0).map((p) => p.ruleId)]);
  return { plan, rules, allConfirmed: rules.filter((r) => usedRuleIds.has(r.id)).every((r) => r.status === "CONFIRMED"), eligible: cadets.length, hash: sha256(JSON.stringify({ a: plan.assignments, u: plan.unallocated, p: plan.alreadyPlaced })) };
}

allotmentRouter.post(
  "/preview",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const s = parse(scope, req.body);
    const out = await computePlan(prisma, s);
    const run = await prisma.$transaction(async (tx) => {
      const r = await tx.allotmentRun.create({ data: { ...s, semesterId: s.semesterId ?? null, plan: out.plan as never, planHash: out.hash, allConfirmed: out.allConfirmed, createdById: req.auth!.userId } });
      await audit(req, { action: "allotment.previewed", entityType: "AllotmentRun", entityId: r.id, after: { eligible: out.eligible, assignments: out.plan.assignments.length, unallocated: out.plan.unallocated.length } }, tx);
      return r;
    });
    res.status(201).json({
      run, eligible: out.eligible, summary: { toAllocate: out.plan.assignments.length, alreadyPlaced: out.plan.alreadyPlaced.length, unallocated: out.plan.unallocated.length },
      canCommit: out.allConfirmed, notice: out.allConfirmed ? undefined : "PREVIEW ONLY: at least one rule used is not CONFIRMED, so this plan cannot be committed.",
    });
  }),
);

allotmentRouter.get("/runs", requirePermission("class.allocate"), asyncHandler(async (_req, res) => res.json({ items: await prisma.allotmentRun.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, academicYearId: true, courseId: true, semesterId: true, state: true, allConfirmed: true, createdAt: true, committedAt: true } }) })));
allotmentRouter.get("/runs/:id", requirePermission("class.allocate"), asyncHandler(async (req, res) => {
  const r = await prisma.allotmentRun.findUnique({ where: { id: req.params.id! } });
  if (!r) throw notFound("Run not found");
  res.json(r);
}));

allotmentRouter.post(
  "/runs/:id/discard",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const r = await prisma.$transaction(async (tx) => {
      const cur = await tx.allotmentRun.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Run not found");
      if (cur.state !== "PREVIEW") throw conflict(`A ${cur.state} run cannot be discarded`);
      const u = await tx.allotmentRun.update({ where: { id: cur.id }, data: { state: "DISCARDED" } });
      await audit(req, { action: "allotment.discarded", entityType: "AllotmentRun", entityId: cur.id }, tx);
      return u;
    });
    res.json(r);
  }),
);

allotmentRouter.post(
  "/runs/:id/commit",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(300) }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "AllotmentRun" WHERE id = ${req.params.id!} FOR UPDATE`;
      const run = await tx.allotmentRun.findUnique({ where: { id: req.params.id! } });
      if (!run) throw notFound("Run not found");
      if (run.state === "COMMITTED") throw conflict("This allotment has already been committed", { committedAt: run.committedAt }, "ALREADY_COMMITTED");
      if (run.state !== "PREVIEW") throw conflict(`A ${run.state} run cannot be committed`);
      if (!run.allConfirmed) throw unprocessable("Policy Configuration Required: a rule used by this plan is not CONFIRMED with a cited authority.", undefined, "POLICY_CONFIGURATION_REQUIRED");
      // serialise allotments for the scope, then re-plan from CURRENT data: a changed roster/occupancy makes the preview stale
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`allot:${run.academicYearId}:${run.courseId}`}))`;
      const fresh = await computePlan(tx, { academicYearId: run.academicYearId, courseId: run.courseId, semesterId: run.semesterId });
      if (fresh.hash !== run.planHash || !fresh.allConfirmed) throw conflict("The cadets, classes or rules changed since this preview. Generate a new preview.", undefined, "STALE_PLAN");
      const now = new Date();
      let applied = 0;
      for (const a of fresh.plan.assignments) {
        await tx.cadetClassAllocation.updateMany({ where: { cadetId: a.cadetId, toDate: null }, data: { toDate: now } }); // history is kept
        await tx.cadetClassAllocation.create({ data: { cadetId: a.cadetId, classGroupId: a.classGroupId, academicYearId: run.academicYearId, method: "AUTO", reason: `${reason} [rule ${a.ruleId}]`, allocatedById: req.auth!.userId, fromDate: now } });
        applied++;
      }
      const u = await tx.allotmentRun.update({ where: { id: run.id }, data: { state: "COMMITTED", committedById: req.auth!.userId, committedAt: now } });
      await audit(req, { action: "allotment.committed", entityType: "AllotmentRun", entityId: run.id, after: { applied, unallocated: fresh.plan.unallocated.length }, reason }, tx);
      return { run: u, applied, unallocated: fresh.plan.unallocated as Plan["unallocated"] };
    });
    res.json(out);
  }),
);
