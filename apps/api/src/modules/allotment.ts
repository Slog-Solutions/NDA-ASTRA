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
}).strict(); // unknown keys are an error: a misnamed field (e.g. "priorityLevel") must never be silently dropped and replaced by a default
type RuleBody = z.infer<typeof ruleBody>;
const bodyOf = (r: { name: string; academicYearId: string; courseId: string; semesterId: string | null; targetClassId: string; priority: number; maxCapacity: number | null; criteria: unknown }): RuleBody =>
  ruleBody.parse({ name: r.name, academicYearId: r.academicYearId, courseId: r.courseId, semesterId: r.semesterId, targetClassId: r.targetClassId, priority: r.priority, maxCapacity: r.maxCapacity, criteria: r.criteria });

/** Human-readable context for rules, so the UI never has to show raw ids. */
async function describeRules<T extends { academicYearId: string; courseId: string; semesterId: string | null; targetClassId: string; criteria: unknown }>(rules: T[]) {
  const uniq = <K>(xs: K[]) => [...new Set(xs)];
  const sq = uniq(rules.flatMap((r) => ((r.criteria as { squadronIds?: string[] })?.squadronIds ?? [])));
  const [years, courses, sems, classes, squadrons] = await Promise.all([
    prisma.academicYear.findMany({ where: { id: { in: uniq(rules.map((r) => r.academicYearId)) } }, select: { id: true, label: true } }),
    prisma.academyCourse.findMany({ where: { id: { in: uniq(rules.map((r) => r.courseId)) } }, select: { id: true, code: true, name: true } }),
    prisma.semester.findMany({ where: { id: { in: uniq(rules.map((r) => r.semesterId).filter((x): x is string => !!x)) } }, select: { id: true, label: true, number: true } }),
    prisma.classGroup.findMany({ where: { id: { in: uniq(rules.map((r) => r.targetClassId)) } }, select: { id: true, code: true, name: true, active: true, course: { select: { code: true } }, semester: { select: { label: true } } } }),
    prisma.squadron.findMany({ where: { id: { in: sq } }, select: { id: true, code: true, name: true } }),
  ]);
  const m = <X extends { id: string }>(xs: X[]) => new Map(xs.map((x) => [x.id, x]));
  const [Y, C, S, K, Q] = [m(years), m(courses), m(sems), m(classes), m(squadrons)];
  return rules.map((r) => ({
    ...r,
    academicYear: Y.get(r.academicYearId) ?? null, course: C.get(r.courseId) ?? null, semester: r.semesterId ? S.get(r.semesterId) ?? null : null,
    targetClass: K.get(r.targetClassId) ? { id: r.targetClassId, code: K.get(r.targetClassId)!.code, name: K.get(r.targetClassId)!.name, active: K.get(r.targetClassId)!.active, courseCode: K.get(r.targetClassId)!.course.code, semesterLabel: K.get(r.targetClassId)!.semester?.label ?? null } : null,
    squadrons: ((r.criteria as { squadronIds?: string[] })?.squadronIds ?? []).map((id) => Q.get(id)).filter(Boolean),
  }));
}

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
    const q = parse(z.object({ academicYearId: z.string().optional(), courseId: z.string().optional(), semesterId: z.string().optional(), status: z.string().optional() }), req.query);
    const items = await prisma.allotmentRule.findMany({ where: { ...q }, orderBy: [{ priority: "asc" }, { createdAt: "asc" }], take: 500 });
    res.json({ items: await describeRules(items), notice: "No allotment rule is built in. Rules are supplied and confirmed by authorised officers." });
  }),
);

allotmentRouter.get(
  "/rules/:id",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const r = await prisma.allotmentRule.findUnique({ where: { id: req.params.id! } });
    if (!r) throw notFound("Rule not found");
    const [d] = await describeRules([r]);
    const [revisedFrom, revisions] = await Promise.all([
      r.revisedFromId ? prisma.allotmentRule.findUnique({ where: { id: r.revisedFromId }, select: { id: true, name: true, status: true, priority: true } }) : null,
      prisma.allotmentRule.findMany({ where: { revisedFromId: r.id }, select: { id: true, name: true, status: true, priority: true } }),
    ]);
    res.json({ ...d, revisedFrom, revisions });
  }),
);

/** Audit history of one rule (created / updated / confirmed / retired / revised), oldest first. */
allotmentRouter.get(
  "/rules/:id/history",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    if (!(await prisma.allotmentRule.findUnique({ where: { id: req.params.id! }, select: { id: true } })) && (await prisma.auditEvent.count({ where: { entityType: "AllotmentRule", entityId: req.params.id! } })) === 0) throw notFound("Rule not found");
    const items = await prisma.auditEvent.findMany({ where: { entityType: "AllotmentRule", entityId: req.params.id! }, orderBy: { at: "asc" }, select: { id: true, at: true, action: true, actorId: true, reason: true, before: true, after: true } });
    res.json({ items });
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
      const merged = ruleBody.parse({ ...bodyOf(cur), ...b });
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
        const now = new Date();
        if (to === "CONFIRMED") {
          await validateRule(tx, bodyOf(cur)); // the target class / course may have changed since the draft was written
          const u = await tx.allotmentRule.update({ where: { id: cur.id }, data: { status: to, authority: b.authority, confirmedById: req.auth!.userId, confirmedAt: now } });
          // a confirmed REVISION replaces its predecessor in the same transaction: there is never a gap or two competing versions
          if (cur.revisedFromId) {
            const prev = await tx.allotmentRule.findUnique({ where: { id: cur.revisedFromId } });
            if (prev && prev.status === "CONFIRMED") {
              await tx.allotmentRule.update({ where: { id: prev.id }, data: { status: "RETIRED", retiredAt: now, retiredReason: `Superseded by revised rule ${cur.id}` } });
              await audit(req, { action: "allotment.rule_superseded", entityType: "AllotmentRule", entityId: prev.id, before: { status: "CONFIRMED" }, after: { status: "RETIRED", supersededBy: cur.id }, reason: b.reason }, tx);
            }
          }
          await audit(req, { action: "allotment.rule_confirmed", entityType: "AllotmentRule", entityId: cur.id, before: { status: cur.status }, after: { status: to, authority: b.authority }, reason: b.reason }, tx);
          return u;
        }
        const u = await tx.allotmentRule.update({ where: { id: cur.id }, data: { status: to, retiredAt: now, retiredReason: b.reason } });
        await audit(req, { action: "allotment.rule_retired", entityType: "AllotmentRule", entityId: cur.id, before: { status: cur.status }, after: { status: to }, reason: b.reason }, tx);
        return u;
      });
      res.json(r);
    }),
  );
}

/** Delete an UNUSED DRAFT. Confirmed/retired rules are history and can only be retired or revised. */
allotmentRouter.delete(
  "/rules/:id",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(300) }), { ...(req.query as object), ...(req.body && typeof req.body === "object" ? req.body : {}) });
    await prisma.$transaction(async (tx) => {
      const cur = await tx.allotmentRule.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Rule not found");
      if (cur.status !== "DRAFT") throw conflict(`A ${cur.status} rule is history and cannot be deleted; retire it or create a revision`, undefined, "RULE_IMMUTABLE");
      await tx.allotmentRule.delete({ where: { id: cur.id } });
      await audit(req, { action: "allotment.rule_deleted", entityType: "AllotmentRule", entityId: cur.id, before: cur, reason }, tx);
    });
    res.json({ ok: true });
  }),
);

/** Controlled revision of a CONFIRMED rule: a new DRAFT copy (author = reviser) that replaces the original when it is confirmed. */
allotmentRouter.post(
  "/rules/:id/revise",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(300) }).strict(), req.body);
    const out = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`allotrule:${req.params.id!}`}))`;
      const src = await tx.allotmentRule.findUnique({ where: { id: req.params.id! } });
      if (!src) throw notFound("Rule not found");
      if (src.status !== "CONFIRMED") throw conflict(`Only a CONFIRMED rule can be revised; this one is ${src.status}. Edit a DRAFT directly.`, undefined, "NOT_CONFIRMED");
      const open = await tx.allotmentRule.findFirst({ where: { revisedFromId: src.id, status: "DRAFT" }, select: { id: true } });
      if (open) throw conflict("A draft revision of this rule already exists", { draftId: open.id }, "DRAFT_EXISTS");
      const draft = await tx.allotmentRule.create({ data: { ...bodyOf(src), criteria: src.criteria as never, name: src.name, createdById: req.auth!.userId, revisedFromId: src.id, revisionReason: reason } });
      await audit(req, { action: "allotment.rule_revised", entityType: "AllotmentRule", entityId: draft.id, before: { sourceId: src.id }, after: draft, reason }, tx);
      return draft;
    });
    res.status(201).json((await describeRules([out]))[0]);
  }),
);

// ── planning ─────────────────────────────────────────────────────────────
const scope = z.object({ academicYearId: z.string(), courseId: z.string(), semesterId: z.string().nullable().optional() });

async function computePlan(db: Db, s: z.infer<typeof scope>) {
  const rules = await db.allotmentRule.findMany({ where: { academicYearId: s.academicYearId, courseId: s.courseId, status: { in: ["DRAFT", "CONFIRMED"] }, ...(s.semesterId ? { OR: [{ semesterId: s.semesterId }, { semesterId: null }] } : {}) } });
  if (rules.length === 0) throw unprocessable("Policy Configuration Required: no allotment rules are configured for this course and academic year. NDA's allotment rules must be entered and confirmed first.", undefined, "POLICY_CONFIGURATION_REQUIRED");
  const targetSem = s.semesterId ? await db.semester.findUnique({ where: { id: s.semesterId }, select: { id: true, number: true } }) : null;
  const allCadets = await db.cadet.findMany({
    where: { courseId: s.courseId, status: "ACTIVE" },
    select: {
      id: true, academyNumber: true, fullName: true, squadronId: true,
      allocations: { where: { toDate: null }, select: { classGroupId: true, academicYearId: true, classGroup: { select: { semesterId: true } } } },
      enrollments: { where: { state: "ACTIVE", toDate: null }, select: { semesterNo: true } },
    },
  });
  const cadets: typeof allCadets = [];
  const excluded: { cadetId: string; reason: "SEMESTER_MISMATCH" }[] = [];
  for (const c of allCadets) {
    if (s.semesterId) {
      const hasOtherSemInYear = c.allocations.some((a) => a.academicYearId === s.academicYearId && a.classGroup.semesterId !== s.semesterId);
      const hasTargetEnrolment = targetSem ? c.enrollments.some((e) => e.semesterNo === targetSem.number) : false;
      if (hasOtherSemInYear && !hasTargetEnrolment) {
        excluded.push({ cadetId: c.id, reason: "SEMESTER_MISMATCH" });
        continue;
      }
    }
    cadets.push(c);
  }
  const cadetIds = new Set(cadets.map((c) => c.id));
  const targets = [...new Set(rules.map((r) => r.targetClassId))];
  const open = await db.cadetClassAllocation.findMany({ where: { classGroupId: { in: targets }, toDate: null }, select: { cadetId: true, classGroupId: true } });
  const occ = (classId: string) => open.filter((o) => o.classGroupId === classId && !cadetIds.has(o.cadetId)).length;
  const pc: PlanCadet[] = cadets.map((c) => {
    const sameSemAlloc = s.semesterId ? c.allocations.find((a) => a.classGroup.semesterId === s.semesterId) : c.allocations[0];
    return { id: c.id, academyNumber: c.academyNumber, fullName: c.fullName, squadronId: c.squadronId, currentClassId: sameSemAlloc?.classGroupId ?? null };
  });
  const pr: PlanRule[] = rules.map((r) => ({ id: r.id, name: r.name, targetClassId: r.targetClassId, priority: r.priority, maxCapacity: r.maxCapacity, occupied: occ(r.targetClassId), criteria: r.criteria as PlanRule["criteria"] }));
  const plan = planAllotment(pc, pr);
  const usedRuleIds = new Set([...plan.assignments.map((a) => a.ruleId), ...plan.perRule.filter((p) => p.assigned > 0).map((p) => p.ruleId)]);
  return { plan, excluded, rules, allConfirmed: rules.filter((r) => usedRuleIds.has(r.id)).every((r) => r.status === "CONFIRMED"), eligible: cadets.length, hash: sha256(JSON.stringify({ a: plan.assignments, u: plan.unallocated, p: plan.alreadyPlaced, e: excluded })) };
}

const REASON_TEXT: Record<string, string> = {
  NO_MATCHING_RULE: "No rule's criteria match this cadet (e.g. squadron not listed); the cadet keeps their current class.",
  CAPACITY_FULL: "Every matching rule's target class is at its maximum capacity; the cadet keeps their current class.",
  SEMESTER_MISMATCH: "Cadet holds an active allocation in another semester of this academic year without semester progression enrolment.",
};
/** Names for everything in a plan, so the UI can show class codes, cadet names and rule names instead of ids. Read-only. */
async function resolvePlan(plan: Plan, ruleIds: string[], excluded: { cadetId: string; reason: string }[] = []) {
  const cadetIds = [...new Set([...plan.assignments.map((a) => a.cadetId), ...plan.unallocated.map((u) => u.cadetId), ...plan.alreadyPlaced.map((a) => a.cadetId), ...excluded.map((e) => e.cadetId)])];
  const classIds = [...new Set([...plan.assignments.map((a) => a.classGroupId), ...plan.alreadyPlaced.map((a) => a.classGroupId)])];
  const [cadets, classes, rules] = await Promise.all([
    prisma.cadet.findMany({ where: { id: { in: cadetIds } }, select: { id: true, academyNumber: true, fullName: true, allocations: { where: { toDate: null }, select: { classGroup: { select: { code: true, name: true } } } } } }),
    prisma.classGroup.findMany({ where: { id: { in: classIds } }, select: { id: true, code: true, name: true } }),
    prisma.allotmentRule.findMany({ where: { id: { in: ruleIds } }, select: { id: true, name: true, priority: true, status: true, maxCapacity: true } }),
  ]);
  const C = new Map(cadets.map((c) => [c.id, c])), K = new Map(classes.map((c) => [c.id, c])), R = new Map(rules.map((r) => [r.id, r]));
  const who = (id: string) => ({ cadetId: id, academyNumber: C.get(id)?.academyNumber ?? null, fullName: C.get(id)?.fullName ?? null, currentClass: C.get(id)?.allocations[0]?.classGroup ?? null });
  return {
    assignments: plan.assignments.map((a) => ({ ...who(a.cadetId), toClass: K.get(a.classGroupId) ?? null, rule: R.get(a.ruleId) ?? null })),
    alreadyPlaced: plan.alreadyPlaced.map((a) => ({ ...who(a.cadetId), class: K.get(a.classGroupId) ?? null })),
    unallocated: plan.unallocated.map((u) => ({ ...who(u.cadetId), reason: u.reason, explanation: REASON_TEXT[u.reason] ?? u.reason })),
    excluded: excluded.map((e) => ({ ...who(e.cadetId), reason: e.reason, explanation: REASON_TEXT[e.reason] ?? e.reason })),
    perRule: plan.perRule.map((p) => ({ ...p, rule: R.get(p.ruleId) ?? null })),
  };
}

allotmentRouter.post(
  "/preview",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const s = parse(scope, req.body);
    const out = await computePlan(prisma, s);
    const run = await prisma.$transaction(async (tx) => {
      const r = await tx.allotmentRun.create({ data: { ...s, semesterId: s.semesterId ?? null, plan: out.plan as never, planHash: out.hash, allConfirmed: out.allConfirmed, createdById: req.auth!.userId } });
      await audit(req, { action: "allotment.previewed", entityType: "AllotmentRun", entityId: r.id, after: { eligible: out.eligible, assignments: out.plan.assignments.length, unallocated: out.plan.unallocated.length, excluded: out.excluded.length } }, tx);
      return r;
    });
    res.status(201).json({
      run, resolved: await resolvePlan(out.plan, out.rules.map((r) => r.id), out.excluded), eligible: out.eligible, summary: { toAllocate: out.plan.assignments.length, alreadyPlaced: out.plan.alreadyPlaced.length, unallocated: out.plan.unallocated.length, excluded: out.excluded.length },
      canCommit: out.allConfirmed, notice: out.allConfirmed ? undefined : "PREVIEW ONLY: at least one rule used is not CONFIRMED, so this plan cannot be committed.",
    });
  }),
);

allotmentRouter.get("/runs", requirePermission("class.allocate"), asyncHandler(async (_req, res) => res.json({ items: await prisma.allotmentRun.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, academicYearId: true, courseId: true, semesterId: true, state: true, allConfirmed: true, createdAt: true, committedAt: true } }) })));
allotmentRouter.get("/runs/:id", requirePermission("class.allocate"), asyncHandler(async (req, res) => {
  const r = await prisma.allotmentRun.findUnique({ where: { id: req.params.id! } });
  if (!r) throw notFound("Run not found");
  const plan = r.plan as unknown as Plan;
  res.json({ ...r, resolved: await resolvePlan(plan, (plan.perRule ?? []).map((p) => p.ruleId)) });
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
        await tx.cadetClassAllocation.updateMany({ where: { cadetId: a.cadetId, toDate: null, ...(run.semesterId ? { classGroup: { semesterId: run.semesterId } } : {}) }, data: { toDate: now } }); // historical other-semester allocations are kept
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
