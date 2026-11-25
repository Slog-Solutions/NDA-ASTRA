import { Router } from "express";
import { z } from "zod";
import { COMPARISON_GROUPS, listRelativeStrategies } from "@nda/academic-domain";
import { prisma } from "../db.js";
import { asyncHandler, conflict, notFound, parse, unprocessable } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { validatePolicyDefinition } from "../services/resultEngine/policies.js";
import { instDate, withIst } from "../utils/time.js";

export const policiesRouter = Router();
const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));

const band = z.object({ grade: z.string().trim().min(1).max(8), minPercent: z.number().min(0).max(100), maxPercent: z.number().min(0).max(100).nullable().optional(), gradePoint: z.number().min(0).max(100), isPass: z.boolean() });
const definition = z.object({
  mode: z.enum(["ABSOLUTE", "RELATIVE"]).default("ABSOLUTE"),
  roundingDecimals: z.number().int().min(0).max(4), roundingMode: z.enum(["HALF_UP", "HALF_EVEN", "DOWN", "UP"]),
  bands: z.array(band).min(1),
  /** relative: {method, comparisonGroup, minPopulation, ...method-specific}; absenceTreatments: {CODE: {action:"EXCLUDE"|"AWARD_PERCENT", percent?}} */
  config: z.record(z.unknown()).optional(),
  effectiveFrom: instDate.nullable().optional(), effectiveTo: instDate.nullable().optional(),
}).refine((v) => !v.effectiveFrom || !v.effectiveTo || v.effectiveFrom < v.effectiveTo, { message: "effectiveTo must be after effectiveFrom", path: ["effectiveTo"] });

const view = (v: any) => withIst({
  ...v, bands: (v.bands ?? []).map((b: any) => ({ grade: b.grade, minPercent: num(b.minPercent), maxPercent: num(b.maxPercent), gradePoint: num(b.gradePoint), isPass: b.isPass })).sort((a: any, b: any) => b.minPercent - a.minPercent),
  usableForFinalResults: v.status === "CONFIRMED",
}, ["effectiveFrom", "effectiveTo", "confirmedAt", "createdAt"]);

policiesRouter.get(
  "/versions",
  requirePermission("grading.read"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ status: z.string().optional(), code: z.string().optional() }), req.query);
    const items = await prisma.policyVersion.findMany({
      where: { ...(q.status ? { status: q.status as never } : {}), ...(q.code ? { policy: { code: q.code } } : {}) },
      include: { policy: true, bands: true, _count: { select: { runs: true, assignments: true } } }, orderBy: [{ policy: { code: "asc" } }, { version: "desc" }],
    });
    res.json({ items: items.map(view) });
  }),
);

/** What a relative-grading policy needs. No method ships with the engine: the NDA formula is not known. */
policiesRouter.get("/relative-methods", requirePermission("grading.read"), (_req, res) =>
  res.json({
    registeredMethods: listRelativeStrategies(),
    required: { method: "name of a registered method", comparisonGroup: COMPARISON_GROUPS, minPopulation: "integer ≥ 1" },
    note: "Until an approved method is implemented and registered, relative-graded subjects cannot be compiled (validation reports RELATIVE_NOT_READY).",
  }),
);

policiesRouter.get(
  "/versions/:id",
  requirePermission("grading.read"),
  asyncHandler(async (req, res) => {
    const v = await prisma.policyVersion.findUnique({ where: { id: req.params.id! }, include: { policy: true, bands: true, assignments: true, _count: { select: { runs: true } } } });
    if (!v) throw notFound();
    res.json({ ...view(v), validation: validatePolicyDefinition({ mode: v.mode === "RELATIVE" ? "RELATIVE" : "ABSOLUTE", roundingDecimals: v.roundingDecimals, bands: v.bands.map((b) => ({ grade: b.grade, minPercent: Number(b.minPercent), maxPercent: num(b.maxPercent), gradePoint: Number(b.gradePoint), isPass: b.isPass })), config: v.config as Record<string, unknown> | null }) });
  }),
);

/** Create a new DRAFT version from NDA-supplied values. Values are data, never code. */
policiesRouter.post(
  "/versions",
  requirePermission("grading.configure"),
  asyncHandler(async (req, res) => {
    const b = parse(definition.and(z.object({ policyCode: z.string().trim().min(2).max(40), name: z.string().trim().min(3).max(160), kind: z.enum(["GRADING", "PASS_FAIL", "ROUNDING", "CREDIT", "ELIGIBILITY", "MODERATION"]).default("GRADING"), authority: z.string().trim().min(5).max(300) })), req.body);
    const check = validatePolicyDefinition({ mode: b.mode, roundingDecimals: b.roundingDecimals, bands: b.bands, config: b.config });
    if (!check.valid) throw unprocessable("The policy definition is invalid", check, "POLICY_INVALID");
    const v = await prisma.$transaction(async (tx) => {
      const pol = await tx.academicPolicy.upsert({ where: { code: b.policyCode }, update: {}, create: { code: b.policyCode, kind: b.kind, name: b.name } });
      const last = await tx.policyVersion.findFirst({ where: { policyId: pol.id }, orderBy: { version: "desc" } });
      const created = await tx.policyVersion.create({
        data: { policyId: pol.id, version: (last?.version ?? 0) + 1, status: "DRAFT", mode: b.mode, roundingDecimals: b.roundingDecimals, roundingMode: b.roundingMode, config: { ...(b.config ?? {}), authority: b.authority } as never, effectiveFrom: b.effectiveFrom ?? null, effectiveTo: b.effectiveTo ?? null, createdById: req.auth!.userId, bands: { create: b.bands.map((x) => ({ ...x, maxPercent: x.maxPercent ?? null })) } },
        include: { policy: true, bands: true },
      });
      await audit(req, { action: "policy.draft_created", entityType: "PolicyVersion", entityId: created.id, after: { code: b.policyCode, version: created.version, authority: b.authority, mode: b.mode } }, tx);
      return created;
    });
    res.status(201).json({ ...view(v), validation: check });
  }),
);

/** Only a DRAFT may be edited. A confirmed version is immutable history; changes mean a new version. */
policiesRouter.patch(
  "/versions/:id",
  requirePermission("grading.configure"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ mode: z.enum(["ABSOLUTE", "RELATIVE"]).optional(), roundingDecimals: z.number().int().min(0).max(4).optional(), roundingMode: z.enum(["HALF_UP", "HALF_EVEN", "DOWN", "UP"]).optional(), bands: z.array(band).min(1).optional(), config: z.record(z.unknown()).optional(), effectiveFrom: instDate.nullable().optional(), effectiveTo: instDate.nullable().optional(), reason: z.string().trim().min(5).max(300) }), req.body);
    const v = await prisma.$transaction(async (tx) => {
      const cur = await tx.policyVersion.findUnique({ where: { id: req.params.id! }, include: { bands: true } });
      if (!cur) throw notFound();
      if (cur.status !== "DRAFT") throw conflict(`Policy v${cur.version} is ${cur.status} and immutable. Create a new version instead.`, undefined, "POLICY_IMMUTABLE");
      const def = { mode: b.mode ?? (cur.mode === "RELATIVE" ? "RELATIVE" as const : "ABSOLUTE" as const), roundingDecimals: b.roundingDecimals ?? cur.roundingDecimals, bands: b.bands ?? cur.bands.map((x) => ({ grade: x.grade, minPercent: Number(x.minPercent), maxPercent: num(x.maxPercent), gradePoint: Number(x.gradePoint), isPass: x.isPass })), config: { ...((cur.config as object) ?? {}), ...(b.config ?? {}) } };
      const check = validatePolicyDefinition(def);
      if (!check.valid) throw unprocessable("The policy definition is invalid", check, "POLICY_INVALID");
      if (b.bands) { await tx.gradeBand.deleteMany({ where: { policyVersionId: cur.id } }); await tx.gradeBand.createMany({ data: b.bands.map((x) => ({ ...x, maxPercent: x.maxPercent ?? null, policyVersionId: cur.id })) }); }
      const u = await tx.policyVersion.update({ where: { id: cur.id }, data: { mode: def.mode, roundingDecimals: def.roundingDecimals, roundingMode: b.roundingMode, config: def.config as never, effectiveFrom: b.effectiveFrom, effectiveTo: b.effectiveTo }, include: { policy: true, bands: true } });
      await audit(req, { action: "policy.draft_updated", entityType: "PolicyVersion", entityId: cur.id, before: { bands: cur.bands.length, mode: cur.mode }, after: { bands: u.bands.length, mode: u.mode }, reason: b.reason }, tx);
      return u;
    });
    res.json(view(v));
  }),
);

policiesRouter.post(
  "/versions/:id/validate",
  requirePermission("grading.read"),
  asyncHandler(async (req, res) => {
    const v = await prisma.policyVersion.findUnique({ where: { id: req.params.id! }, include: { bands: true } });
    if (!v) throw notFound();
    const check = validatePolicyDefinition({ mode: v.mode === "RELATIVE" ? "RELATIVE" : "ABSOLUTE", roundingDecimals: v.roundingDecimals, bands: v.bands.map((b) => ({ grade: b.grade, minPercent: Number(b.minPercent), maxPercent: num(b.maxPercent), gradePoint: Number(b.gradePoint), isPass: b.isPass })), config: v.config as Record<string, unknown> | null });
    res.json({ ...check, status: v.status, finalizable: v.status === "CONFIRMED" && check.valid });
  }),
);

/** Only a human with grading.configure can mark a policy CONFIRMED. DEMO policies can never be confirmed. */
policiesRouter.post(
  "/versions/:id/confirm",
  requirePermission("grading.configure"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(10, "Cite the NDA authority/reference for this policy").max(500) }), req.body);
    const v = await prisma.$transaction(async (tx) => {
      const cur = await tx.policyVersion.findUnique({ where: { id: req.params.id! }, include: { bands: true } });
      if (!cur) throw notFound();
      if (cur.status === "DEMO") throw conflict("Fictional DEMO policies can never be confirmed. Create a new DRAFT version from NDA-supplied values.", undefined, "DEMO_NOT_CONFIRMABLE");
      if (cur.status !== "DRAFT") throw conflict(`Policy is ${cur.status}`);
      const check = validatePolicyDefinition({ mode: cur.mode === "RELATIVE" ? "RELATIVE" : "ABSOLUTE", roundingDecimals: cur.roundingDecimals, bands: cur.bands.map((b) => ({ grade: b.grade, minPercent: Number(b.minPercent), maxPercent: num(b.maxPercent), gradePoint: Number(b.gradePoint), isPass: b.isPass })), config: cur.config as Record<string, unknown> | null });
      if (!check.valid) throw unprocessable("Policy has validation errors and cannot be confirmed", check, "POLICY_INVALID");
      const u = await tx.policyVersion.update({ where: { id: cur.id }, data: { status: "CONFIRMED", confirmedBy: req.auth!.username, confirmedAt: new Date() } });
      await audit(req, { action: "policy.confirmed", entityType: "PolicyVersion", entityId: cur.id, before: { status: cur.status }, after: { status: "CONFIRMED" }, reason }, tx);
      return u;
    });
    res.json(v);
  }),
);

policiesRouter.post(
  "/versions/:id/retire",
  requirePermission("grading.configure"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(300) }), req.body);
    const v = await prisma.$transaction(async (tx) => {
      const cur = await tx.policyVersion.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound();
      if (cur.status === "RETIRED") throw conflict("Already retired");
      const u = await tx.policyVersion.update({ where: { id: cur.id }, data: { status: "RETIRED", effectiveTo: cur.effectiveTo ?? new Date() } }); // old results keep their snapshot
      await tx.gradingPolicyAssignment.updateMany({ where: { policyVersionId: cur.id, active: true }, data: { active: false, effectiveTo: new Date() } });
      await audit(req, { action: "policy.retired", entityType: "PolicyVersion", entityId: cur.id, before: { status: cur.status }, after: { status: "RETIRED" }, reason }, tx);
      return u;
    });
    res.json(v);
  }),
);

// ── Which policy governs which subject ──
policiesRouter.get(
  "/assignments",
  requirePermission("grading.read"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ subjectId: z.string().optional(), activeOnly: z.enum(["true", "false"]).default("true") }), req.query);
    const items = await prisma.gradingPolicyAssignment.findMany({ where: { ...(q.subjectId ? { subjectId: q.subjectId } : {}), ...(q.activeOnly === "true" ? { active: true } : {}) }, include: { policyVersion: { select: { version: true, status: true, policy: { select: { code: true, name: true } } } }, subject: { select: { code: true } } }, orderBy: { createdAt: "desc" }, take: 300 });
    res.json({ items: items.map((i) => withIst(i, ["effectiveFrom", "effectiveTo"])) });
  }),
);

policiesRouter.post(
  "/assignments",
  requirePermission("grading.configure"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ policyVersionId: z.string(), subjectId: z.string().optional(), streamId: z.string().optional(), semesterId: z.string().optional(), effectiveFrom: instDate.optional(), effectiveTo: instDate.nullable().optional(), reason: z.string().trim().min(5).max(300) })
      .refine((v) => v.subjectId || v.streamId || v.semesterId, "Scope the assignment to a subject, stream and/or semester")
      .refine((v) => !v.effectiveFrom || !v.effectiveTo || v.effectiveFrom < v.effectiveTo, "effectiveTo must be after effectiveFrom"), req.body);
    const { reason, ...data } = b;
    const a = await prisma.$transaction(async (tx) => {
      const pv = await tx.policyVersion.findUnique({ where: { id: b.policyVersionId } });
      if (!pv || pv.status === "RETIRED") throw unprocessable("Policy version not found or retired", undefined, "POLICY_UNAVAILABLE");
      const clash = await tx.gradingPolicyAssignment.findFirst({ where: { active: true, subjectId: b.subjectId ?? null, streamId: b.streamId ?? null, semesterId: b.semesterId ?? null, OR: [{ effectiveTo: null }, { effectiveTo: { gt: b.effectiveFrom ?? new Date() } }] } });
      if (clash) throw conflict("An active assignment with the same scope already exists; end it first", { assignmentId: clash.id }, "ASSIGNMENT_CLASH");
      const created = await tx.gradingPolicyAssignment.create({ data: { ...data, createdById: req.auth!.userId } });
      await audit(req, { action: "policy.assigned", entityType: "GradingPolicyAssignment", entityId: created.id, after: created, reason }, tx);
      return created;
    });
    res.status(201).json(withIst(a, ["effectiveFrom", "effectiveTo"]));
  }),
);

policiesRouter.post(
  "/assignments/:id/end",
  requirePermission("grading.configure"),
  asyncHandler(async (req, res) => {
    const a = await prisma.$transaction(async (tx) => {
      const cur = await tx.gradingPolicyAssignment.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound();
      if (!cur.active) throw conflict("Assignment already ended");
      const u = await tx.gradingPolicyAssignment.update({ where: { id: cur.id }, data: { active: false, effectiveTo: new Date() } });
      await audit(req, { action: "policy.unassigned", entityType: "GradingPolicyAssignment", entityId: cur.id, before: cur }, tx);
      return u;
    });
    res.json(withIst(a, ["effectiveFrom", "effectiveTo"]));
  }),
);
