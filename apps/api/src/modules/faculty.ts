import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, conflict, notFound, pageQuery, paged, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";

export const facultyRouter = Router();

facultyRouter.get(
  "/",
  requirePermission("faculty.read"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery, req.query);
    const where: any = q.q ? { OR: [{ fullName: { contains: q.q, mode: "insensitive" } }, { employeeNo: { contains: q.q, mode: "insensitive" } }] } : {};
    const [items, total] = await Promise.all([
      prisma.faculty.findMany({
        where, orderBy: { fullName: "asc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        include: { user: { select: { username: true, status: true } }, departments: { include: { department: { select: { code: true } } } }, _count: { select: { subjects: { where: { endedAt: null } } } } },
      }),
      prisma.faculty.count({ where }),
    ]);
    res.json(paged(items, total, q.page, q.pageSize));
  }),
);

facultyRouter.post(
  "/",
  requirePermission("faculty.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ fullName: z.string().trim().min(1).max(160), employeeNo: z.string().trim().max(40).optional(), rank: z.string().max(60).optional(), userId: z.string().optional(), departmentIds: z.array(z.string()).default([]) }), req.body);
    const f = await prisma.$transaction(async (tx) => {
      const { departmentIds, ...core } = b;
      const created = await tx.faculty.create({ data: { ...core, departments: { create: departmentIds.map((departmentId) => ({ departmentId })) } } });
      await audit(req, { action: "faculty.created", entityType: "Faculty", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(f);
  }),
);

// ── Subject/class assignments: the scoping records behind marks entry ──
facultyRouter.get(
  "/assignments",
  requirePermission("faculty.read"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ facultyId: z.string().optional(), classGroupId: z.string().optional(), activeOnly: z.enum(["true", "false"]).default("true") }), req.query);
    const items = await prisma.facultySubjectAssignment.findMany({
      where: { ...(q.facultyId ? { facultyId: q.facultyId } : {}), ...(q.classGroupId ? { classGroupId: q.classGroupId } : {}), ...(q.activeOnly === "true" ? { endedAt: null } : {}) },
      include: { faculty: { select: { fullName: true } }, subject: { select: { code: true, name: true } }, classGroup: { select: { code: true } } },
      orderBy: { fromDate: "desc" }, take: 500,
    });
    res.json({ items });
  }),
);

facultyRouter.get(
  "/me/assignments",
  asyncHandler(async (req, res) => {
    if (!req.auth!.facultyId) return res.json({ items: [] });
    const items = await prisma.facultySubjectAssignment.findMany({
      where: { facultyId: req.auth!.facultyId, endedAt: null },
      include: { subject: { select: { code: true, name: true } }, classGroup: { select: { code: true, name: true } } },
    });
    res.json({ items });
  }),
);

facultyRouter.post(
  "/assignments",
  requirePermission("faculty.assign"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ facultyId: z.string(), subjectId: z.string(), classGroupId: z.string() }), req.body);
    const a = await prisma.$transaction(async (tx) => {
      const dup = await tx.facultySubjectAssignment.findFirst({ where: { ...b, endedAt: null } });
      if (dup) throw conflict("This assignment is already active");
      const created = await tx.facultySubjectAssignment.create({ data: { ...b, assignedById: req.auth!.userId } });
      await audit(req, { action: "faculty.assigned", entityType: "FacultySubjectAssignment", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(a);
  }),
);

facultyRouter.post(
  "/assignments/:id/end",
  requirePermission("faculty.assign"),
  asyncHandler(async (req, res) => {
    const a = await prisma.$transaction(async (tx) => {
      const cur = await tx.facultySubjectAssignment.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound();
      if (cur.endedAt) throw conflict("Assignment already ended");
      const u = await tx.facultySubjectAssignment.update({ where: { id: cur.id }, data: { endedAt: new Date() } });
      await audit(req, { action: "faculty.unassigned", entityType: "FacultySubjectAssignment", entityId: cur.id, before: cur, after: u }, tx);
      return u;
    });
    res.json(a);
  }),
);
