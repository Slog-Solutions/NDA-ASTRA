import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, conflict, notFound, pageQuery, paged, parse, unprocessable } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";

export const examinationsRouter = Router();
const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));
const out = (a: any) => ({ ...a, maxMarks: num(a.maxMarks), weightage: num(a.weightage) });

const createAssessment = z
  .object({
    subjectId: z.string(),
    classGroupId: z.string(),
    semesterId: z.string(),
    examTypeId: z.string(),
    title: z.string().trim().min(1).max(120),
    maxMarks: z.number().positive().max(10000),
    weightage: z.number().positive().max(1000),
    entryOpensAt: z.coerce.date().nullable().optional(),
    entryClosesAt: z.coerce.date().nullable().optional(),
    autoLockAt: z.coerce.date().nullable().optional(),
  })
  .refine((v) => !v.entryOpensAt || !v.entryClosesAt || v.entryOpensAt < v.entryClosesAt, { message: "Entry window must close after it opens", path: ["entryClosesAt"] });

examinationsRouter.get(
  "/assessments",
  requirePermission("examination.read"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ classGroupId: z.string().optional(), subjectId: z.string().optional(), status: z.string().optional() }), req.query);
    const where: any = {};
    if (q.classGroupId) where.classGroupId = q.classGroupId;
    if (q.subjectId) where.subjectId = q.subjectId;
    if (q.status) where.status = q.status;
    if (q.q) where.title = { contains: q.q, mode: "insensitive" };
    const [items, total] = await Promise.all([
      prisma.assessment.findMany({
        where, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        include: { subject: { select: { code: true, name: true } }, classGroup: { select: { code: true } }, examType: { select: { name: true } }, semester: { select: { label: true } } },
        orderBy: [{ classGroup: { code: "asc" } }, { subject: { code: "asc" } }],
      }),
      prisma.assessment.count({ where }),
    ]);
    res.json(paged(items.map(out), total, q.page, q.pageSize));
  }),
);

examinationsRouter.post(
  "/assessments",
  requirePermission("examination.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(createAssessment, req.body);
    const a = await prisma.$transaction(async (tx) => {
      // weightage across a subject/class/semester must be sane: refuse >100 total
      const siblings = await tx.assessment.aggregate({
        _sum: { weightage: true },
        where: { subjectId: b.subjectId, classGroupId: b.classGroupId, semesterId: b.semesterId, status: { not: "CANCELLED" } },
      });
      const total = Number(siblings._sum.weightage ?? 0) + b.weightage;
      if (total > 100) throw unprocessable(`Total weightage for this subject/class/semester would be ${total}, exceeding 100`, { total }, "WEIGHTAGE_EXCEEDED");
      const created = await tx.assessment.create({ data: b });
      await audit(req, { action: "assessment.created", entityType: "Assessment", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(out(a));
  }),
);

const statusTransitions: Record<string, string[]> = {
  PLANNED: ["OPEN", "CANCELLED"],
  OPEN: ["CLOSED", "CANCELLED"],
  CLOSED: ["OPEN", "LOCKED"],
  LOCKED: [],
  CANCELLED: [],
};

examinationsRouter.post(
  "/assessments/:id/status",
  requirePermission("examination.manage"),
  asyncHandler(async (req, res) => {
    const { status, reason } = parse(z.object({ status: z.enum(["OPEN", "CLOSED", "LOCKED", "CANCELLED"]), reason: z.string().max(300).optional() }), req.body);
    const a = await prisma.$transaction(async (tx) => {
      const cur = await tx.assessment.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Assessment not found");
      if (!statusTransitions[cur.status]!.includes(status)) throw conflict(`Cannot move an assessment from ${cur.status} to ${status}`);
      if (status === "CANCELLED") {
        const n = await tx.marksEntry.count({ where: { assessmentId: cur.id } });
        if (n > 0) throw conflict("Assessment already has marks and cannot be cancelled", { entries: n });
      }
      const u = await tx.assessment.update({ where: { id: cur.id }, data: { status } });
      await audit(req, { action: "assessment.status_changed", entityType: "Assessment", entityId: cur.id, before: { status: cur.status }, after: { status }, reason }, tx);
      return u;
    });
    res.json(out(a));
  }),
);

// ── Schedules ──
examinationsRouter.get(
  "/schedules",
  requirePermission("examination.read"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.examinationSchedule.findMany({ include: { examType: { select: { name: true } } }, orderBy: { startsAt: "asc" }, take: 500 });
    res.json({ items });
  }),
);

examinationsRouter.post(
  "/schedules",
  requirePermission("examination.schedule"),
  asyncHandler(async (req, res) => {
    const b = parse(
      z.object({ examTypeId: z.string(), semesterId: z.string().nullable().optional(), title: z.string().trim().min(1).max(160), startsAt: z.coerce.date(), endsAt: z.coerce.date(), venue: z.string().max(160).optional(), notes: z.string().max(1000).optional() })
        .refine((v) => v.startsAt < v.endsAt, { message: "End must be after start", path: ["endsAt"] }),
      req.body,
    );
    const s = await prisma.$transaction(async (tx) => {
      const created = await tx.examinationSchedule.create({ data: { ...b, createdById: req.auth!.userId } });
      await audit(req, { action: "schedule.created", entityType: "ExaminationSchedule", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(s);
  }),
);
