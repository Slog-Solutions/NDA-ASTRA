import { Router } from "express";
import { z } from "zod";
import { prisma, type Tx } from "../db.js";
import { asyncHandler, badRequest, conflict, notFound, pageQuery, paged, parse, unprocessable } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { acquireWriteGuard } from "../policies/marks.js";
import { audit } from "../services/audit.js";
import { writeMarksAudit } from "../services/marksAudit.js";
import { instDate, withIst } from "../utils/time.js";

const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));
const out = (a: any) => withIst({ ...a, maxMarks: num(a.maxMarks), weightage: num(a.weightage) }, ["entryOpensAt", "entryClosesAt", "autoLockAt"]);
const DT = ["entryOpensAt", "entryClosesAt", "autoLockAt"];

/** Fields that define the academic meaning of an assessment. Once marks exist they change only through a controlled amendment. */
const ACADEMIC = ["maxMarks", "weightage"] as const;

const windowRule = (v: { entryOpensAt?: Date | null; entryClosesAt?: Date | null; autoLockAt?: Date | null }) =>
  !v.entryOpensAt || !v.entryClosesAt || v.entryOpensAt < v.entryClosesAt;

const createAssessment = z
  .object({
    subjectId: z.string(), classGroupId: z.string(), semesterId: z.string(), examTypeId: z.string(),
    title: z.string().trim().min(1).max(120),
    category: z.string().trim().max(60).optional(),
    maxMarks: z.number().positive().max(10000),
    weightage: z.number().positive().max(1000),
    policyVersionId: z.string().optional(),
    entryOpensAt: instDate.nullable().optional(), entryClosesAt: instDate.nullable().optional(), autoLockAt: instDate.nullable().optional(),
  })
  .refine(windowRule, { message: "Entry window must close after it opens", path: ["entryClosesAt"] });

// ───────────────────────── Assessments ─────────────────────────
export const assessmentsRouter = Router();

const listFilters = pageQuery.extend({
  academicYearId: z.string().optional(), courseId: z.string().optional(), streamId: z.string().optional(), semesterId: z.string().optional(),
  classGroupId: z.string().optional(), subjectId: z.string().optional(), examTypeId: z.string().optional(), status: z.string().optional(),
});
const include = {
  subject: { select: { code: true, name: true } },
  classGroup: { select: { code: true, name: true, course: { select: { id: true, code: true, stream: { select: { id: true, code: true, name: true } } } } } },
  examType: { select: { code: true, name: true } },
  semester: { select: { label: true, number: true, academicYear: { select: { id: true, label: true } } } },
  policyVersion: { select: { id: true, version: true, status: true, policy: { select: { name: true } } } },
} as const;

/** Each assessment resolves unambiguously to year → course → stream → semester → class → subject → type → policy. */
export const listAssessments = asyncHandler(async (req, res) => {
  const q = parse(listFilters, req.query);
  const where: any = {};
  if (q.classGroupId) where.classGroupId = q.classGroupId;
  if (q.subjectId) where.subjectId = q.subjectId;
  if (q.semesterId) where.semesterId = q.semesterId;
  if (q.examTypeId) where.examTypeId = q.examTypeId;
  if (q.status) where.status = q.status;
  if (q.academicYearId) where.semester = { academicYearId: q.academicYearId };
  if (q.courseId || q.streamId) where.classGroup = { ...(q.courseId ? { courseId: q.courseId } : {}), ...(q.streamId ? { course: { streamId: q.streamId } } : {}) };
  if (q.q) where.title = { contains: q.q, mode: "insensitive" };
  const [items, total] = await Promise.all([
    prisma.assessment.findMany({ where, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include, orderBy: [{ classGroup: { code: "asc" } }, { subject: { code: "asc" } }, { title: "asc" }] }),
    prisma.assessment.count({ where }),
  ]);
  res.json(paged(items.map(out), total, q.page, q.pageSize));
});
assessmentsRouter.get("/", requirePermission("examination.read"), listAssessments);

assessmentsRouter.get(
  "/:id",
  requirePermission("examination.read"),
  asyncHandler(async (req, res) => {
    const a = await prisma.assessment.findUnique({ where: { id: req.params.id! }, include: { ...include, amendments: { orderBy: { amendedAt: "desc" } }, _count: { select: { marks: true } } } });
    if (!a) throw notFound("Assessment not found");
    const { _count, amendments, ...rest } = a;
    res.json({ ...out(rest), marksEntries: _count.marks, inUse: _count.marks > 0, amendments: amendments.map((m) => withIst(m, ["amendedAt"])) });
  }),
);

/** Subject must appear in a CONFIRMED curriculum for the class's stream + semester when one exists (draft curricula are work in progress). */
async function assertSubjectInCurriculum(tx: Tx, subjectId: string, semesterId: string, courseStreamId: string | null | undefined) {
  if (!courseStreamId) return;
  const confirmed = await tx.curriculumSubject.findMany({ where: { semesterId, curriculum: { streamId: courseStreamId, status: "CONFIRMED" } }, select: { subjectId: true } });
  if (confirmed.length > 0 && !confirmed.some((c) => c.subjectId === subjectId))
    throw unprocessable("This subject is not part of the confirmed curriculum for the class's stream and semester", { semesterId, streamId: courseStreamId }, "SUBJECT_NOT_IN_CURRICULUM");
}

assessmentsRouter.post(
  "/",
  requirePermission("examination.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(createAssessment, req.body);
    const a = await prisma.$transaction(async (tx) => {
      const [subject, cls, sem, et, pv] = await Promise.all([
        tx.subject.findUnique({ where: { id: b.subjectId } }), tx.classGroup.findUnique({ where: { id: b.classGroupId }, include: { course: true } }),
        tx.semester.findUnique({ where: { id: b.semesterId } }), tx.examinationType.findUnique({ where: { id: b.examTypeId } }),
        b.policyVersionId ? tx.policyVersion.findUnique({ where: { id: b.policyVersionId } }) : Promise.resolve(null),
      ]);
      if (!subject || !cls || !sem || !et) throw notFound("Subject, class, semester or examination type not found");
      if (b.policyVersionId && (!pv || pv.status === "RETIRED")) throw unprocessable("Grading policy version not found or retired", undefined, "POLICY_UNAVAILABLE");
      if (!subject.active || !cls.active || !et.active) throw unprocessable("Subject, class and examination type must all be active", { subject: subject.active, class: cls.active, examType: et.active }, "INACTIVE_MASTER");
      if (cls.semesterId && cls.semesterId !== sem.id) throw unprocessable("This class belongs to a different semester", { classSemesterId: cls.semesterId }, "SEMESTER_MISMATCH");
      await assertSubjectInCurriculum(tx, subject.id, sem.id, cls.course.streamId);
      if (b.autoLockAt && b.entryClosesAt && b.autoLockAt < b.entryClosesAt) throw unprocessable("Automatic lock must not be earlier than the entry window closing", undefined, "LOCK_BEFORE_CLOSE");
      const siblings = await tx.assessment.aggregate({ _sum: { weightage: true }, where: { subjectId: b.subjectId, classGroupId: b.classGroupId, semesterId: b.semesterId, status: { not: "CANCELLED" } } });
      const total = Number(siblings._sum.weightage ?? 0) + b.weightage;
      if (total > 100) throw unprocessable(`Total weightage for this subject/class/semester would be ${total}, exceeding 100`, { total }, "WEIGHTAGE_EXCEEDED");
      const created = await tx.assessment.create({ data: b });
      await audit(req, { action: "assessment.created", entityType: "Assessment", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(out(a));
  }),
);

/** Non-academic fields (title, category, window, auto-lock, policy). Academic fields need an amendment. */
assessmentsRouter.patch(
  "/:id",
  requirePermission("examination.manage"),
  asyncHandler(async (req, res) => {
    const raw = req.body ?? {};
    for (const f of ACADEMIC) if (f in raw) throw conflict(`${f} changes go through POST /assessments/:id/amendments so history is preserved`, undefined, "USE_AMENDMENT");
    for (const f of ["subjectId", "classGroupId", "semesterId", "examTypeId"]) if (f in raw) throw conflict(`${f} cannot be changed; cancel and create a new assessment`, undefined, "IMMUTABLE_FIELD");
    const b = parse(z.object({ title: z.string().trim().min(1).max(120).optional(), category: z.string().trim().max(60).nullable().optional(), policyVersionId: z.string().nullable().optional(), entryOpensAt: instDate.nullable().optional(), entryClosesAt: instDate.nullable().optional(), autoLockAt: instDate.nullable().optional() }), raw);
    const a = await prisma.$transaction(async (tx) => {
      await acquireWriteGuard(tx);
      const cur = await tx.assessment.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Assessment not found");
      if (cur.status === "CANCELLED" || cur.status === "LOCKED") throw conflict(`A ${cur.status} assessment cannot be edited`, undefined, "ASSESSMENT_FINAL");
      const merged = { entryOpensAt: b.entryOpensAt === undefined ? cur.entryOpensAt : b.entryOpensAt, entryClosesAt: b.entryClosesAt === undefined ? cur.entryClosesAt : b.entryClosesAt, autoLockAt: b.autoLockAt === undefined ? cur.autoLockAt : b.autoLockAt };
      if (!windowRule(merged)) throw unprocessable("Entry window must close after it opens", undefined, "WINDOW_INVALID");
      if (merged.autoLockAt && merged.entryClosesAt && merged.autoLockAt < merged.entryClosesAt) throw unprocessable("Automatic lock must not be earlier than the entry window closing", undefined, "LOCK_BEFORE_CLOSE");
      if (b.title && b.title !== cur.title && (await tx.marksEntry.count({ where: { assessmentId: cur.id } })) > 0) throw conflict("Assessments that already hold marks cannot be renamed", undefined, "ASSESSMENT_IN_USE");
      if (b.policyVersionId) { const pv = await tx.policyVersion.findUnique({ where: { id: b.policyVersionId } }); if (!pv || pv.status === "RETIRED") throw unprocessable("Grading policy version not found or retired", undefined, "POLICY_UNAVAILABLE"); }
      const u = await tx.assessment.update({ where: { id: cur.id }, data: b });
      await audit(req, { action: "assessment.updated", entityType: "Assessment", entityId: cur.id, before: Object.fromEntries(Object.keys(b).map((k) => [k, (cur as any)[k]])), after: b }, tx);
      return u;
    });
    res.json(out(a));
  }),
);

/**
 * Controlled change of maxMarks / weightage. Always recorded (before/after, reason, version bump).
 * With marks present: new max must still cover every existing mark, and no PUBLISHED result may depend on it.
 * Already-compiled runs keep their own snapshot; they become stale and cannot be approved until recompiled.
 */
assessmentsRouter.post(
  "/:id/amendments",
  requirePermission("examination.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ maxMarks: z.number().positive().max(10000).optional(), weightage: z.number().positive().max(1000).optional(), reason: z.string().trim().min(10).max(500) })
      .refine((v) => v.maxMarks !== undefined || v.weightage !== undefined, "Provide maxMarks and/or weightage"), req.body);
    const r = await prisma.$transaction(async (tx) => {
      await acquireWriteGuard(tx);
      const cur = await tx.assessment.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Assessment not found");
      if (cur.status === "CANCELLED") throw conflict("A cancelled assessment cannot be amended");
      const used = await tx.marksEntry.count({ where: { assessmentId: cur.id } });
      const published = await tx.subjectResult.count({ where: { subjectId: cur.subjectId, run: { state: "PUBLISHED", classGroupId: cur.classGroupId, semesterId: cur.semesterId } } });
      if (published > 0) throw conflict("A published result depends on this assessment; use the result-amendment process", undefined, "PUBLISHED_DEPENDENCY");
      if (b.maxMarks !== undefined && used > 0) {
        const top = await tx.marksEntry.aggregate({ _max: { marks: true }, where: { assessmentId: cur.id } });
        if (top._max.marks !== null && Number(top._max.marks) > b.maxMarks) throw unprocessable(`An existing mark (${Number(top._max.marks)}) exceeds the new maximum`, { highestMark: Number(top._max.marks) }, "MAX_BELOW_EXISTING_MARKS");
      }
      if (b.weightage !== undefined) {
        const sib = await tx.assessment.aggregate({ _sum: { weightage: true }, where: { subjectId: cur.subjectId, classGroupId: cur.classGroupId, semesterId: cur.semesterId, status: { not: "CANCELLED" }, id: { not: cur.id } } });
        const total = Number(sib._sum.weightage ?? 0) + b.weightage;
        if (total > 100) throw unprocessable(`Total weightage would be ${total}, exceeding 100`, { total }, "WEIGHTAGE_EXCEEDED");
      }
      const before = { maxMarks: num(cur.maxMarks), weightage: num(cur.weightage) };
      const after = { maxMarks: b.maxMarks ?? before.maxMarks!, weightage: b.weightage ?? before.weightage! };
      if (before.maxMarks === after.maxMarks && before.weightage === after.weightage) throw conflict("Nothing would change", undefined, "NO_CHANGE");
      const u = await tx.assessment.update({ where: { id: cur.id }, data: { ...after, version: { increment: 1 } } });
      await tx.assessmentAmendment.create({ data: { assessmentId: cur.id, fromVersion: cur.version, toVersion: u.version, before, after, reason: b.reason, amendedById: req.auth!.userId } });
      await writeMarksAudit(tx, req, { action: "ASSESSMENT_AMENDED", assessmentId: cur.id, previousFlags: JSON.stringify(before), newFlags: JSON.stringify(after), reason: b.reason, authContext: "examination.manage", lockContext: used > 0 ? "HAS_MARKS" : "NO_MARKS" });
      await audit(req, { action: "assessment.amended", entityType: "Assessment", entityId: cur.id, before, after, reason: b.reason }, tx);
      const staleRuns = await tx.resultCompilationRun.findMany({ where: { classGroupId: cur.classGroupId, semesterId: cur.semesterId, state: { in: ["COMPILED", "UNDER_REVIEW", "MODERATION_PENDING", "APPROVED"] } }, select: { id: true, state: true } });
      return { assessment: u, staleRuns };
    });
    res.status(201).json({ ...out(r.assessment), staleRuns: r.staleRuns, note: r.staleRuns.length ? "These result runs used the previous values; recompile before approval." : undefined });
  }),
);

const statusTransitions: Record<string, string[]> = { PLANNED: ["OPEN", "CANCELLED"], OPEN: ["CLOSED", "CANCELLED"], CLOSED: ["OPEN", "LOCKED"], LOCKED: [], CANCELLED: [] };

assessmentsRouter.post(
  "/:id/status",
  requirePermission("examination.manage"),
  asyncHandler(async (req, res) => {
    const { status, reason } = parse(z.object({ status: z.enum(["OPEN", "CLOSED", "LOCKED", "CANCELLED"]), reason: z.string().max(300).optional() }), req.body);
    const a = await prisma.$transaction(async (tx) => {
      await acquireWriteGuard(tx);
      const cur = await tx.assessment.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Assessment not found");
      if (!statusTransitions[cur.status]!.includes(status)) throw conflict(`Cannot move an assessment from ${cur.status} to ${status}`);
      if (status === "CANCELLED" && (await tx.marksEntry.count({ where: { assessmentId: cur.id } })) > 0) throw conflict("Assessment already has marks and cannot be cancelled", undefined, "ASSESSMENT_IN_USE");
      const u = await tx.assessment.update({ where: { id: cur.id }, data: { status } });
      await audit(req, { action: "assessment.status_changed", entityType: "Assessment", entityId: cur.id, before: { status: cur.status }, after: { status }, reason }, tx);
      return u;
    });
    res.json(out(a));
  }),
);

// ───────────────────────── Schedules ─────────────────────────
export const schedulesRouter = Router();
const scheduleBody = z.object({
  examTypeId: z.string(), semesterId: z.string().nullable().optional(), assessmentId: z.string().nullable().optional(),
  subjectId: z.string().nullable().optional(), classGroupId: z.string().nullable().optional(),
  title: z.string().trim().min(1).max(160), startsAt: instDate, endsAt: instDate, venue: z.string().max(160).nullable().optional(), notes: z.string().max(1000).nullable().optional(),
});

/** Managers see every schedule; everyone else only PUBLISHED ones. */
schedulesRouter.get(
  "/",
  requirePermission("examination.read"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ classGroupId: z.string().optional(), subjectId: z.string().optional(), examTypeId: z.string().optional(), semesterId: z.string().optional(), from: instDate.optional(), to: instDate.optional(), published: z.enum(["true", "false"]).optional() }), req.query);
    const manager = req.auth!.permissions.has("examination.schedule") || req.auth!.permissions.has("examination.manage");
    const items = await prisma.examinationSchedule.findMany({
      where: { ...(manager ? (q.published ? { published: q.published === "true" } : {}) : { published: true }), ...(q.classGroupId ? { classGroupId: q.classGroupId } : {}), ...(q.subjectId ? { subjectId: q.subjectId } : {}), ...(q.examTypeId ? { examTypeId: q.examTypeId } : {}), ...(q.semesterId ? { semesterId: q.semesterId } : {}), ...(q.from || q.to ? { startsAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}) },
      include: { examType: { select: { name: true } }, subject: { select: { code: true } }, classGroup: { select: { code: true } } },
      orderBy: { startsAt: "asc" }, take: 500,
    });
    res.json({ items: items.map((s) => withIst(s, ["startsAt", "endsAt", "publishedAt"])) });
  }),
);

async function validateSchedule(tx: Tx, b: z.infer<typeof scheduleBody>, excludeId?: string) {
  if (b.startsAt >= b.endsAt) throw unprocessable("End must be after start", undefined, "SCHEDULE_WINDOW");
  const et = await tx.examinationType.findUnique({ where: { id: b.examTypeId } });
  if (!et || !et.active) throw unprocessable("Examination type not found or inactive", undefined, "INACTIVE_MASTER");
  if (b.assessmentId) {
    const a = await tx.assessment.findUnique({ where: { id: b.assessmentId } });
    if (!a) throw notFound("Assessment not found");
    if (a.examTypeId !== b.examTypeId) throw unprocessable("Schedule's examination type differs from the assessment's", undefined, "TYPE_MISMATCH");
    if ((b.subjectId && b.subjectId !== a.subjectId) || (b.classGroupId && b.classGroupId !== a.classGroupId)) throw unprocessable("Schedule subject/class differ from the assessment's", undefined, "ASSESSMENT_MISMATCH");
  }
  // the same class cannot sit two scheduled papers at the same time
  if (b.classGroupId) {
    const clash = await tx.examinationSchedule.findFirst({ where: { ...(excludeId ? { id: { not: excludeId } } : {}), classGroupId: b.classGroupId, startsAt: { lt: b.endsAt }, endsAt: { gt: b.startsAt } } });
    if (clash) throw conflict("This class already has an examination scheduled in that period", { scheduleId: clash.id, title: clash.title }, "SCHEDULE_CLASH");
  }
}

schedulesRouter.post(
  "/",
  requirePermission("examination.schedule"),
  asyncHandler(async (req, res) => {
    const b = parse(scheduleBody, req.body);
    const s = await prisma.$transaction(async (tx) => {
      await validateSchedule(tx, b);
      const created = await tx.examinationSchedule.create({ data: { ...b, createdById: req.auth!.userId } });
      await audit(req, { action: "schedule.created", entityType: "ExaminationSchedule", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(withIst(s, ["startsAt", "endsAt"]));
  }),
);

schedulesRouter.patch(
  "/:id",
  requirePermission("examination.schedule"),
  asyncHandler(async (req, res) => {
    const b = parse(scheduleBody.partial().extend({ reason: z.string().trim().min(5).max(300).optional() }), req.body);
    const { reason, ...fields } = b;
    const s = await prisma.$transaction(async (tx) => {
      const cur = await tx.examinationSchedule.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Schedule not found");
      if (cur.published && !reason) throw unprocessable("Changing a published schedule requires a reason", undefined, "REASON_REQUIRED");
      const merged = { examTypeId: cur.examTypeId, title: cur.title, startsAt: cur.startsAt, endsAt: cur.endsAt, semesterId: cur.semesterId, assessmentId: cur.assessmentId, subjectId: cur.subjectId, classGroupId: cur.classGroupId, venue: cur.venue, notes: cur.notes, ...fields };
      await validateSchedule(tx, merged as never, cur.id);
      const u = await tx.examinationSchedule.update({ where: { id: cur.id }, data: fields });
      await audit(req, { action: "schedule.updated", entityType: "ExaminationSchedule", entityId: cur.id, before: cur, after: u, reason }, tx);
      return u;
    });
    res.json(withIst(s, ["startsAt", "endsAt", "publishedAt"]));
  }),
);

for (const [path, to] of [["publish", true], ["unpublish", false]] as const) {
  schedulesRouter.post(
    `/:id/${path}`,
    requirePermission("examination.schedule"),
    asyncHandler(async (req, res) => {
      const { reason } = parse(z.object({ reason: z.string().trim().max(300).optional() }), req.body ?? {});
      const s = await prisma.$transaction(async (tx) => {
        const cur = await tx.examinationSchedule.findUnique({ where: { id: req.params.id! } });
        if (!cur) throw notFound("Schedule not found");
        if (cur.published === to) throw conflict(`Schedule is already ${to ? "published" : "unpublished"}`);
        const u = await tx.examinationSchedule.update({ where: { id: cur.id }, data: { published: to, publishedAt: to ? new Date() : null, publishedById: to ? req.auth!.userId : null } });
        await audit(req, { action: `schedule.${path}ed`, entityType: "ExaminationSchedule", entityId: cur.id, reason }, tx);
        return u;
      });
      res.json(withIst(s, ["startsAt", "endsAt", "publishedAt"]));
    }),
  );
}

/** Removes an UNPUBLISHED schedule (a draft). A published timetable must be unpublished first. Audited with the removed record. */
schedulesRouter.delete(
  "/:id",
  requirePermission("examination.schedule"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(300) }), req.body ?? {});
    await prisma.$transaction(async (tx) => {
      const cur = await tx.examinationSchedule.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Schedule not found");
      if (cur.published) throw conflict("A published schedule cannot be removed. Unpublish it first.", undefined, "SCHEDULE_PUBLISHED");
      await tx.examinationSchedule.delete({ where: { id: cur.id } });
      await audit(req, { action: "schedule.removed", entityType: "ExaminationSchedule", entityId: cur.id, before: cur, reason }, tx);
    });
    res.json({ ok: true });
  }),
);

// ───────────────────────── Weightages & credits (read models) ─────────────────────────
export const weightagesRouter = Router();
weightagesRouter.get(
  "/",
  requirePermission("examination.read"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ classGroupId: z.string().optional(), semesterId: z.string().optional(), subjectId: z.string().optional() }), req.query);
    const rows = await prisma.assessment.findMany({
      where: { status: { not: "CANCELLED" }, ...(q.classGroupId ? { classGroupId: q.classGroupId } : {}), ...(q.semesterId ? { semesterId: q.semesterId } : {}), ...(q.subjectId ? { subjectId: q.subjectId } : {}) },
      include: { subject: { select: { code: true, name: true } }, classGroup: { select: { code: true } }, semester: { select: { label: true } }, examType: { select: { name: true } } },
      orderBy: [{ classGroup: { code: "asc" } }, { subject: { code: "asc" } }, { title: "asc" }],
    });
    const groups = new Map<string, any>();
    for (const a of rows) {
      const k = `${a.classGroupId}:${a.semesterId}:${a.subjectId}`;
      const g = groups.get(k) ?? { subject: a.subject, classGroup: a.classGroup.code, semester: a.semester.label, assessments: [], totalWeightage: 0 };
      g.assessments.push({ id: a.id, title: a.title, examType: a.examType.name, maxMarks: num(a.maxMarks), weightage: num(a.weightage), version: a.version });
      g.totalWeightage += Number(a.weightage);
      groups.set(k, g);
    }
    const items = [...groups.values()].map((g) => ({ ...g, totalWeightage: Math.round(g.totalWeightage * 100) / 100, balance: g.totalWeightage === 100 ? "EQUALS_100" : g.totalWeightage < 100 ? "UNDER_100" : "OVER_100" }));
    res.json({ items, note: "Whether weightages must total exactly 100 is an NDA decision (pending); only totals above 100 are refused." });
  }),
);

export const subjectCreditsRouter = Router();
subjectCreditsRouter.get(
  "/",
  requireAnyPermission("subject.read", "academic.lookup"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ streamId: z.string().optional(), semesterId: z.string().optional(), subjectId: z.string().optional(), curriculumId: z.string().optional() }), req.query);
    const rows = await prisma.curriculumSubject.findMany({
      where: { ...(q.semesterId ? { semesterId: q.semesterId } : {}), ...(q.subjectId ? { subjectId: q.subjectId } : {}), ...(q.curriculumId ? { curriculumId: q.curriculumId } : {}), ...(q.streamId ? { curriculum: { streamId: q.streamId } } : {}) },
      include: { curriculum: { select: { id: true, version: true, status: true, label: true, stream: { select: { code: true } } } }, subject: { select: { code: true, name: true } }, semester: { select: { label: true, number: true } } },
    });
    // effective = CONFIRMED beats DRAFT/DEMO; among equals the newest version (the same rule the compiler uses)
    const rank = (r: (typeof rows)[number]) => (r.curriculum.status === "CONFIRMED" ? 1_000_000 : 0) + r.curriculum.version;
    const best = new Map<string, number>();
    for (const r of rows) { const k = `${r.curriculum.stream.code}:${r.semesterId}:${r.subjectId}`; best.set(k, Math.max(best.get(k) ?? -1, rank(r))); }
    res.json({ items: rows.map((r) => ({ id: r.id, subject: r.subject, semester: r.semester, stream: r.curriculum.stream.code, curriculum: { id: r.curriculum.id, version: r.curriculum.version, status: r.curriculum.status, label: r.curriculum.label }, credits: num(r.credits), isElective: r.isElective, effective: best.get(`${r.curriculum.stream.code}:${r.semesterId}:${r.subjectId}`) === rank(r) })) });
  }),
);

// ───────────────────────── Composite router (/examinations/*) ─────────────────────────
export const examinationsRouter = Router();
examinationsRouter.get("/", requirePermission("examination.read"), listAssessments);
examinationsRouter.use("/assessments", assessmentsRouter);
examinationsRouter.use("/schedules", schedulesRouter);
examinationsRouter.use("/weightages", weightagesRouter);
examinationsRouter.use("/credits", subjectCreditsRouter);
void badRequest;
