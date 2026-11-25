import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, conflict, notFound, pageQuery, paged, parse, unprocessable } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";

const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));

// ───────────────────────── Curriculum versions & subject credits (under /masters) ─────────────────────────
export const curriculumRouter = Router();

/** A curriculum version is editable only while DRAFT. Confirming it freezes it (historical results depend on credits). */
async function draftOrThrow(id: string, db: typeof prisma | Parameters<Parameters<typeof prisma.$transaction>[0]>[0] = prisma) {
  const c = await db.curriculumVersion.findUnique({ where: { id } });
  if (!c) throw notFound("Curriculum not found");
  if (c.status !== "DRAFT") throw conflict(`Curriculum v${c.version} is ${c.status} and can no longer be edited. Create a new version.`, undefined, "CURRICULUM_FROZEN");
  return c;
}

curriculumRouter.get(
  "/curricula",
  requirePermission("subject.read"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.curriculumVersion.findMany({ include: { stream: { select: { code: true, name: true } }, _count: { select: { subjects: true } } }, orderBy: [{ streamId: "asc" }, { version: "desc" }] });
    res.json({ items });
  }),
);

curriculumRouter.get(
  "/curricula/:id",
  requirePermission("subject.read"),
  asyncHandler(async (req, res) => {
    const c = await prisma.curriculumVersion.findUnique({
      where: { id: req.params.id! },
      include: { stream: { select: { code: true, name: true } }, subjects: { include: { subject: { select: { code: true, name: true } }, semester: { select: { label: true, number: true } } }, orderBy: [{ semester: { number: "asc" } }, { subject: { code: "asc" } }] } },
    });
    if (!c) throw notFound("Curriculum not found");
    const totals = new Map<number, number>();
    for (const s of c.subjects) totals.set(s.semester.number, (totals.get(s.semester.number) ?? 0) + Number(s.credits));
    res.json({ ...c, subjects: c.subjects.map((s) => ({ ...s, credits: num(s.credits) })), creditsBySemester: Object.fromEntries(totals) });
  }),
);

curriculumRouter.post(
  "/curricula",
  requirePermission("subject.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ streamId: z.string(), label: z.string().trim().min(1).max(120), effectiveFrom: z.coerce.date().optional() }), req.body);
    const c = await prisma.$transaction(async (tx) => {
      if (!(await tx.academicStream.findUnique({ where: { id: b.streamId } }))) throw notFound("Stream not found");
      const last = await tx.curriculumVersion.findFirst({ where: { streamId: b.streamId }, orderBy: { version: "desc" } });
      const created = await tx.curriculumVersion.create({ data: { ...b, version: (last?.version ?? 0) + 1, status: "DRAFT" } });
      await audit(req, { action: "curriculum.created", entityType: "CurriculumVersion", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(c);
  }),
);

curriculumRouter.post(
  "/curricula/:id/subjects",
  requirePermission("subject.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ semesterId: z.string(), subjectId: z.string(), credits: z.number().positive().max(30), isElective: z.boolean().default(false) }), req.body);
    const row = await prisma.$transaction(async (tx) => {
      const cur = await draftOrThrow(req.params.id!, tx);
      const [sem, sub] = await Promise.all([tx.semester.findUnique({ where: { id: b.semesterId } }), tx.subject.findUnique({ where: { id: b.subjectId } })]);
      if (!sem) throw notFound("Semester not found");
      if (!sub) throw notFound("Subject not found");
      if (!sub.active) throw unprocessable("Subject is inactive", undefined, "SUBJECT_INACTIVE");
      const created = await tx.curriculumSubject.create({ data: { curriculumId: cur.id, ...b } }); // @@unique prevents duplicates → 409
      await audit(req, { action: "curriculum.subject_added", entityType: "CurriculumVersion", entityId: cur.id, after: { subject: sub.code, semester: sem.number, credits: b.credits } }, tx);
      return created;
    });
    res.status(201).json({ ...row, credits: num(row.credits) });
  }),
);

curriculumRouter.patch(
  "/curricula/:id/subjects/:rowId",
  requirePermission("subject.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ credits: z.number().positive().max(30).optional(), isElective: z.boolean().optional() }), req.body);
    const row = await prisma.$transaction(async (tx) => {
      await draftOrThrow(req.params.id!, tx);
      const before = await tx.curriculumSubject.findFirst({ where: { id: req.params.rowId!, curriculumId: req.params.id! } });
      if (!before) throw notFound("Curriculum subject not found");
      const after = await tx.curriculumSubject.update({ where: { id: before.id }, data: b });
      await audit(req, { action: "curriculum.subject_changed", entityType: "CurriculumVersion", entityId: req.params.id!, before: { credits: num(before.credits), isElective: before.isElective }, after: b }, tx);
      return after;
    });
    res.json({ ...row, credits: num(row.credits) });
  }),
);

curriculumRouter.delete(
  "/curricula/:id/subjects/:rowId",
  requirePermission("subject.manage"),
  asyncHandler(async (req, res) => {
    await prisma.$transaction(async (tx) => {
      await draftOrThrow(req.params.id!, tx); // only a DRAFT may lose rows; confirmed curricula are history
      const row = await tx.curriculumSubject.findFirst({ where: { id: req.params.rowId!, curriculumId: req.params.id! } });
      if (!row) throw notFound("Curriculum subject not found");
      await tx.curriculumSubject.delete({ where: { id: row.id } });
      await audit(req, { action: "curriculum.subject_removed", entityType: "CurriculumVersion", entityId: req.params.id!, before: { subjectId: row.subjectId, credits: num(row.credits) } }, tx);
    });
    res.json({ ok: true });
  }),
);

curriculumRouter.post(
  "/curricula/:id/confirm",
  requirePermission("subject.manage"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(300) }), req.body);
    const c = await prisma.$transaction(async (tx) => {
      const cur = await draftOrThrow(req.params.id!, tx);
      if ((await tx.curriculumSubject.count({ where: { curriculumId: cur.id } })) === 0) throw unprocessable("A curriculum with no subjects cannot be confirmed", undefined, "CURRICULUM_EMPTY");
      const u = await tx.curriculumVersion.update({ where: { id: cur.id }, data: { status: "CONFIRMED" } });
      await audit(req, { action: "curriculum.confirmed", entityType: "CurriculumVersion", entityId: cur.id, reason }, tx);
      return u;
    });
    res.json(c);
  }),
);

// ───────────────────────── Faculty class assignments / Course OIC (under /faculty) ─────────────────────────
export const facultyClassRouter = Router();
const CLASS_ROLES = ["INSTRUCTOR", "COURSE_OIC", "HOF"] as const;

facultyClassRouter.get(
  "/class-assignments",
  requirePermission("faculty.read"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ facultyId: z.string().optional(), classGroupId: z.string().optional(), role: z.enum(CLASS_ROLES).optional(), activeOnly: z.enum(["true", "false"]).default("true") }), req.query);
    const items = await prisma.facultyClassAssignment.findMany({
      where: { ...(q.facultyId ? { facultyId: q.facultyId } : {}), ...(q.classGroupId ? { classGroupId: q.classGroupId } : {}), ...(q.role ? { role: q.role } : {}), ...(q.activeOnly === "true" ? { endedAt: null } : {}) },
      include: { faculty: { select: { fullName: true } }, classGroup: { select: { code: true, name: true } } }, orderBy: { fromDate: "desc" }, take: 500,
    });
    res.json({ items }); // activeOnly=false returns the full assignment history
  }),
);

facultyClassRouter.post(
  "/class-assignments",
  requirePermission("faculty.assign"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ facultyId: z.string(), classGroupId: z.string(), role: z.enum(CLASS_ROLES).default("INSTRUCTOR") }), req.body);
    const a = await prisma.$transaction(async (tx) => {
      const [f, c] = await Promise.all([tx.faculty.findUnique({ where: { id: b.facultyId } }), tx.classGroup.findUnique({ where: { id: b.classGroupId } })]);
      if (!f || !f.active) throw notFound("Active faculty member not found");
      if (!c || !c.active) throw notFound("Active class not found");
      if (await tx.facultyClassAssignment.findFirst({ where: { ...b, endedAt: null } })) throw conflict("This class assignment is already active");
      const created = await tx.facultyClassAssignment.create({ data: { ...b, assignedById: req.auth!.userId } });
      await audit(req, { action: "faculty.class_assigned", entityType: "FacultyClassAssignment", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(a);
  }),
);

facultyClassRouter.post(
  "/class-assignments/:id/end",
  requirePermission("faculty.assign"),
  asyncHandler(async (req, res) => {
    const a = await prisma.$transaction(async (tx) => {
      const cur = await tx.facultyClassAssignment.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound();
      if (cur.endedAt) throw conflict("Assignment already ended");
      const u = await tx.facultyClassAssignment.update({ where: { id: cur.id }, data: { endedAt: new Date() } }); // history retained
      await audit(req, { action: "faculty.class_unassigned", entityType: "FacultyClassAssignment", entityId: cur.id, before: cur, after: u }, tx);
      return u;
    });
    res.json(a);
  }),
);

// ───────────────────────── Security events (under /admin) ─────────────────────────
export const securityEventsRouter = Router();
securityEventsRouter.get(
  "/security-events",
  requirePermission("audit.read"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ type: z.string().optional(), severity: z.string().optional(), userId: z.string().optional() }), req.query);
    const where: any = {};
    if (q.type) where.type = { startsWith: q.type };
    if (q.severity) where.severity = q.severity;
    if (q.userId) where.userId = q.userId;
    const [items, total] = await Promise.all([
      prisma.securityEvent.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.securityEvent.count({ where }),
    ]);
    res.json(paged(items, total, q.page, q.pageSize));
  }),
);
