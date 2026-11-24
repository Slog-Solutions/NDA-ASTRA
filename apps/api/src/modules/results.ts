import { Router } from "express";
import { z } from "zod";
import {
  canTransition, computeSubject, gradePointAverage, PolicyConfigurationRequired,
  type GradingPolicy, type ResultState, type SubjectComputed,
} from "@nda/academic-domain";
import type { Permission } from "@nda/permissions";
import { prisma } from "../db.js";
import { asyncHandler, conflict, forbidden, notFound, parse, unprocessable } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { sha256, stableStringify } from "../security/crypto.js";

export const resultsRouter = Router();
export const policiesRouter = Router();

// ── Policies ────────────────────────────────────────────────────────────
policiesRouter.get(
  "/versions",
  requirePermission("grading.read"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.policyVersion.findMany({ include: { policy: true, bands: { orderBy: { minPercent: "desc" } }, _count: { select: { runs: true } } }, orderBy: [{ policy: { code: "asc" } }, { version: "desc" }] });
    res.json({
      items: items.map((v) => ({
        ...v,
        bands: v.bands.map((b) => ({ grade: b.grade, minPercent: Number(b.minPercent), gradePoint: Number(b.gradePoint), isPass: b.isPass })),
        usableForFinalResults: v.status === "CONFIRMED",
      })),
    });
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
      if (cur.bands.length === 0) throw unprocessable("Policy has no grade bands", undefined, "POLICY_INCOMPLETE");
      const u = await tx.policyVersion.update({ where: { id: cur.id }, data: { status: "CONFIRMED", confirmedBy: req.auth!.username, confirmedAt: new Date() } });
      await audit(req, { action: "policy.confirmed", entityType: "PolicyVersion", entityId: cur.id, before: { status: cur.status }, after: { status: "CONFIRMED" }, reason }, tx);
      return u;
    });
    res.json(v);
  }),
);

/** Create a new DRAFT policy version from NDA-supplied values. Values are data, never code. */
policiesRouter.post(
  "/versions",
  requirePermission("grading.configure"),
  asyncHandler(async (req, res) => {
    const b = parse(
      z.object({
        policyCode: z.string().trim().min(2).max(40), name: z.string().trim().min(3).max(160),
        kind: z.enum(["GRADING", "PASS_FAIL", "ROUNDING", "CREDIT", "ELIGIBILITY", "MODERATION"]).default("GRADING"),
        mode: z.enum(["ABSOLUTE", "RELATIVE"]).default("ABSOLUTE"),
        roundingDecimals: z.number().int().min(0).max(4), roundingMode: z.enum(["HALF_UP", "HALF_EVEN", "DOWN", "UP"]),
        bands: z.array(z.object({ grade: z.string().trim().min(1).max(8), minPercent: z.number().min(0).max(100), gradePoint: z.number().min(0).max(100), isPass: z.boolean() })).min(1),
        config: z.record(z.unknown()).optional(),
        authority: z.string().trim().min(5).max(300),
      }),
      req.body,
    );
    const grades = new Set(b.bands.map((x) => x.grade));
    if (grades.size !== b.bands.length) throw unprocessable("Grade labels must be unique", undefined, "BANDS_INVALID");
    if (!b.bands.some((x) => x.minPercent === 0)) throw unprocessable("A band starting at 0% is required so every percentage maps to a grade", undefined, "BANDS_INVALID");
    const v = await prisma.$transaction(async (tx) => {
      const pol = await tx.academicPolicy.upsert({ where: { code: b.policyCode }, update: {}, create: { code: b.policyCode, kind: b.kind, name: b.name } });
      const last = await tx.policyVersion.findFirst({ where: { policyId: pol.id }, orderBy: { version: "desc" } });
      const created = await tx.policyVersion.create({
        data: { policyId: pol.id, version: (last?.version ?? 0) + 1, status: "DRAFT", mode: b.mode, roundingDecimals: b.roundingDecimals, roundingMode: b.roundingMode, config: { ...(b.config ?? {}), authority: b.authority } as never, createdById: req.auth!.userId, bands: { create: b.bands } },
      });
      await audit(req, { action: "policy.draft_created", entityType: "PolicyVersion", entityId: created.id, after: { code: b.policyCode, version: created.version, authority: b.authority } }, tx);
      return created;
    });
    res.status(201).json(v);
  }),
);

// ── Compilation ─────────────────────────────────────────────────────────
function toPolicy(v: Awaited<ReturnType<typeof loadPolicyVersion>>): GradingPolicy {
  return {
    id: v.id, version: v.version, name: v.policy.name, status: v.status, mode: v.mode === "RELATIVE" ? "RELATIVE" : "ABSOLUTE",
    rounding: { decimals: v.roundingDecimals, mode: v.roundingMode as never },
    bands: v.bands.map((b) => ({ grade: b.grade, minPercent: Number(b.minPercent), gradePoint: Number(b.gradePoint), isPass: b.isPass })),
  };
}
async function loadPolicyVersion(id: string) {
  const v = await prisma.policyVersion.findUnique({ where: { id }, include: { policy: true, bands: true } });
  if (!v) throw notFound("Policy version not found");
  return v;
}

resultsRouter.post(
  "/",
  requirePermission("results.compile"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ classGroupId: z.string(), semesterId: z.string(), policyVersionId: z.string(), idempotencyKey: z.string().min(8).max(100) }), req.body);

    const existing = await prisma.resultCompilationRun.findUnique({ where: { idempotencyKey: b.idempotencyKey } });
    if (existing) return res.status(200).json({ run: existing, replayed: true });

    const pv = await loadPolicyVersion(b.policyVersionId);
    const policy = toPolicy(pv);

    const [cls, assessments, roster] = await Promise.all([
      prisma.classGroup.findUnique({ where: { id: b.classGroupId } }),
      prisma.assessment.findMany({ where: { classGroupId: b.classGroupId, semesterId: b.semesterId, status: { not: "CANCELLED" } }, include: { subject: true } }),
      prisma.cadetClassAllocation.findMany({ where: { classGroupId: b.classGroupId, toDate: null, cadet: { status: "ACTIVE" } }, select: { cadetId: true } }),
    ]);
    if (!cls) throw notFound("Class not found");
    if (assessments.length === 0) throw unprocessable("No assessments are configured for this class and semester", undefined, "NO_ASSESSMENTS");

    const cadetIds = roster.map((r) => r.cadetId);
    const entries = await prisma.marksEntry.findMany({ where: { assessmentId: { in: assessments.map((a) => a.id) }, cadetId: { in: cadetIds }, attempt: 1 } });
    const credits = await prisma.curriculumSubject.findMany({ where: { semesterId: b.semesterId, subjectId: { in: [...new Set(assessments.map((a) => a.subjectId))] } } });
    const creditBySubject = new Map(credits.map((c) => [c.subjectId, Number(c.credits)]));
    const noCredit = [...new Set(assessments.map((a) => a.subject.code))].filter((code) => !creditBySubject.has(assessments.find((a) => a.subject.code === code)!.subjectId));
    if (noCredit.length) throw unprocessable("Credits are not configured for some subjects in the curriculum", { subjects: noCredit }, "CREDITS_MISSING");

    // Counted marks: only SUBMITTED/LOCKED entries. Drafts never feed a result.
    const entryKey = (cadetId: string, assessmentId: string) => `${cadetId}:${assessmentId}`;
    const eMap = new Map(entries.map((e) => [entryKey(e.cadetId, e.assessmentId), e]));

    const subjects = [...new Map(assessments.map((a) => [a.subjectId, a.subject])).values()];
    const perCadet = new Map<string, SubjectComputed[]>();
    const subjectRows: any[] = [];
    try {
      for (const cadetId of cadetIds) {
        const computed: SubjectComputed[] = [];
        for (const s of subjects) {
          const asmts = assessments.filter((a) => a.subjectId === s.id);
          let absentPolicyGap = false;
          const scores = asmts.map((a) => {
            const e = eMap.get(entryKey(cadetId, a.id));
            const counted = e && e.status !== "DRAFT";
            if (counted && (e!.isAbsent || e!.isAtc)) absentPolicyGap = true;
            return { assessmentId: a.id, max: Number(a.maxMarks), weightage: Number(a.weightage), obtained: counted && !e!.isAbsent && !e!.isAtc && e!.marks !== null ? Number(e!.marks) : null, absent: !!e?.isAbsent };
          });
          const r = computeSubject({ subjectId: s.id, credits: creditBySubject.get(s.id)!, assessments: scores }, policy);
          // Absent/ATC treatment is an undecided NDA policy: never silently count as zero.
          if (absentPolicyGap) { r.incomplete = true; r.reason = "Absent/ATC treatment policy not configured"; r.grade = null; r.gradePoint = null; r.isPass = null; r.percent = null; }
          computed.push(r);
          subjectRows.push({ cadetId, subjectId: s.id, credits: r.credits, percent: r.percent, grade: r.grade, gradePoint: r.gradePoint, isPass: r.isPass, incomplete: r.incomplete, reason: r.reason ?? null });
        }
        perCadet.set(cadetId, computed);
      }
    } catch (e) {
      if (e instanceof PolicyConfigurationRequired) throw unprocessable(e.message, undefined, "POLICY_CONFIGURATION_REQUIRED");
      throw e;
    }

    const semRows = cadetIds.map((cadetId) => {
      const sgpa = gradePointAverage(perCadet.get(cadetId)!, policy);
      return { cadetId, sgpa, incomplete: sgpa === null };
    });
    // Cumulative (CGPA): this semester + the cadet's earlier PUBLISHED semesters. Repeat/backlog treatment is an
    // undecided NDA policy, so every earlier published subject result counts as-is.
    const prior = await prisma.subjectResult.findMany({ where: { cadetId: { in: cadetIds }, gradePoint: { not: null }, run: { state: "PUBLISHED", semesterId: { not: b.semesterId } } } });
    const cumRows = cadetIds.map((cadetId) => {
      const old: SubjectComputed[] = prior.filter((p) => p.cadetId === cadetId).map((p) => ({ subjectId: p.subjectId, credits: Number(p.credits), percent: Number(p.percent), grade: p.grade, gradePoint: Number(p.gradePoint), isPass: p.isPass, incomplete: false }));
      return { cadetId, cgpa: gradePointAverage([...old, ...perCadet.get(cadetId)!], policy) };
    });
    const anyIncomplete = subjectRows.some((r) => r.incomplete);
    const snapshot = {
      policy: { id: pv.id, version: pv.version, status: pv.status, bands: policy.bands, rounding: policy.rounding },
      entries: entries.map((e) => ({ cadetId: e.cadetId, assessmentId: e.assessmentId, marks: e.marks === null ? null : Number(e.marks), isAbsent: e.isAbsent, isAtc: e.isAtc, status: e.status, version: e.version })).sort((x, y) => (x.cadetId + x.assessmentId).localeCompare(y.cadetId + y.assessmentId)),
      assessments: assessments.map((a) => ({ id: a.id, max: Number(a.maxMarks), weightage: Number(a.weightage) })).sort((x, y) => x.id.localeCompare(y.id)),
    };
    const snapshotHash = sha256(stableStringify(snapshot));

    const run = await prisma.$transaction(async (tx) => {
      const run = await tx.resultCompilationRun.create({
        data: {
          scopeLabel: `${cls.code} / ${b.semesterId}`, classGroupId: b.classGroupId, semesterId: b.semesterId, policyVersionId: pv.id,
          state: "PRELIMINARY", snapshotHash, snapshot: snapshot as never, idempotencyKey: b.idempotencyKey, startedById: req.auth!.userId, finishedAt: new Date(),
          isFinalizable: pv.status === "CONFIRMED" && !anyIncomplete,
          notes: pv.status !== "CONFIRMED" ? `Policy status is ${pv.status}: preview only, cannot be finalized.` : anyIncomplete ? "Incomplete marks present." : null,
        },
      });
      await tx.subjectResult.createMany({ data: subjectRows.map((r) => ({ ...r, runId: run.id })) });
      await tx.semesterResult.createMany({ data: semRows.map((r) => ({ ...r, runId: run.id })) });
      await tx.cumulativeResult.createMany({ data: cumRows.map((r) => ({ ...r, runId: run.id })) });
      await audit(req, { action: "results.compiled", entityType: "ResultCompilationRun", entityId: run.id, after: { snapshotHash, policy: `${pv.policy.code} v${pv.version} (${pv.status})`, cadets: cadetIds.length, finalizable: run.isFinalizable } }, tx);
      return run;
    });
    res.status(201).json({ run, replayed: false });
  }),
);

resultsRouter.get(
  "/",
  requirePermission("results.review"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.resultCompilationRun.findMany({ orderBy: { startedAt: "desc" }, take: 100, include: { policyVersion: { include: { policy: { select: { name: true } } } }, _count: { select: { subjectResults: true } } }, });
    res.json({ items: items.map(({ snapshot: _s, ...r }) => r) });
  }),
);

resultsRouter.get(
  "/:id",
  requirePermission("results.review"),
  asyncHandler(async (req, res) => {
    const run = await prisma.resultCompilationRun.findUnique({
      where: { id: req.params.id! },
      include: { policyVersion: { include: { policy: { select: { name: true, code: true } } } }, subjectResults: { include: { cadet: { select: { academyNumber: true, fullName: true } }, subject: { select: { code: true } } }, orderBy: { cadet: { academyNumber: "asc" } } }, semesterResults: true },
    });
    if (!run) throw notFound();
    const { snapshot: _s, ...rest } = run;
    res.json({ ...rest, subjectResults: run.subjectResults.map((r) => ({ ...r, credits: Number(r.credits), percent: r.percent === null ? null : Number(r.percent), gradePoint: r.gradePoint === null ? null : Number(r.gradePoint) })), semesterResults: run.semesterResults.map((r) => ({ ...r, sgpa: r.sgpa === null ? null : Number(r.sgpa) })) });
  }),
);

const advancePermission: Partial<Record<ResultState, Permission>> = {
  UNDER_REVIEW: "results.review", MODERATED: "results.moderate", APPROVED: "results.approve", PUBLISHED: "results.publish",
};

resultsRouter.post(
  "/:id/advance",
  asyncHandler(async (req, res) => {
    const { to, note } = parse(z.object({ to: z.enum(["UNDER_REVIEW", "MODERATED", "APPROVED", "PUBLISHED"]), note: z.string().max(500).optional() }), req.body);
    const need = advancePermission[to]!;
    if (!req.auth?.permissions.has(need)) throw forbidden(`Moving a result to ${to} requires ${need}`);
    const out = await prisma.$transaction(async (tx) => {
      const run = await tx.resultCompilationRun.findUnique({ where: { id: req.params.id! }, include: { policyVersion: true } });
      if (!run) throw notFound();
      const from = run.state as ResultState;
      if (!canTransition(from, to)) throw conflict(`Illegal transition ${from} → ${to}`, undefined, "ILLEGAL_TRANSITION");
      if ((to === "APPROVED" || to === "PUBLISHED") && !run.isFinalizable)
        throw unprocessable("Policy Configuration Required: this run uses a non-CONFIRMED policy or has incomplete marks and cannot be finalized.", { policyStatus: run.policyVersion.status, note: run.notes }, "POLICY_CONFIGURATION_REQUIRED");
      if (to === "APPROVED" && run.startedById === req.auth!.userId) throw forbidden("The person who compiled the result cannot also approve it (separation of duties)");
      const u = await tx.resultCompilationRun.update({ where: { id: run.id }, data: { state: to } });
      if (to === "APPROVED") await tx.resultApproval.create({ data: { runId: run.id, approverId: req.auth!.userId, decision: "APPROVED", note } });
      if (to === "PUBLISHED") {
        const pub = await tx.resultPublication.create({ data: { runId: run.id, publishedById: req.auth!.userId } });
        const rows = await tx.subjectResult.findMany({ where: { runId: run.id }, include: { subject: { select: { code: true, name: true } } } });
        // withheld cadets are never published (withholding must be released first)
        const withheld = new Set((await tx.resultWithholdingReason.findMany({ where: { runId: run.id, releasedAt: null } })).map((w) => w.cadetId));
        const byCadet = new Map<string, unknown[]>();
        for (const r of rows.filter((x) => !withheld.has(x.cadetId))) byCadet.set(r.cadetId, [...(byCadet.get(r.cadetId) ?? []), { subject: r.subject.code, percent: r.percent === null ? null : Number(r.percent), grade: r.grade, gradePoint: r.gradePoint === null ? null : Number(r.gradePoint) }]);
        await tx.resultPublicationVersion.createMany({ data: [...byCadet].map(([cadetId, subjects]) => ({ publicationId: pub.id, cadetId, payload: { subjects } as never })) });
      }
      await audit(req, { action: `results.${to.toLowerCase()}`, entityType: "ResultCompilationRun", entityId: run.id, before: { state: from }, after: { state: to }, reason: note }, tx);
      return u;
    });
    res.json({ run: out });
  }),
);
