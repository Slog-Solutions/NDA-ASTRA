import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, conflict, notFound, pageQuery, paged, parse } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";

export const facultyRouter = Router();

const facultyBody = z.object({
  fullName: z.string().trim().min(1).max(160),
  employeeNo: z.string().trim().max(40).optional(),
  rank: z.string().trim().max(60).optional(),
  designation: z.string().trim().max(80).optional(),
  email: z.string().trim().email().max(160).optional(),
  phone: z.string().trim().max(30).optional(),
  qualifications: z.string().trim().max(300).optional(),
  specialization: z.string().trim().max(160).optional(),
  userId: z.string().optional(),
  departmentIds: z.array(z.string()).default([]),
});

facultyRouter.get(
  "/",
  requireAnyPermission("faculty.read", "faculty.lookup"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery, req.query);
    if (!req.auth!.permissions.has("faculty.read")) {
      // Reference lookup only: names and numbers, nothing from the registry (no account, department or workload data).
      const lw: any = q.q ? { OR: [{ fullName: { contains: q.q, mode: "insensitive" } }, { employeeNo: { contains: q.q, mode: "insensitive" } }] } : {};
      lw.active = true;
      const [rows, n] = await Promise.all([prisma.faculty.findMany({ where: lw, orderBy: { fullName: "asc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, select: { id: true, fullName: true, employeeNo: true } }), prisma.faculty.count({ where: lw })]);
      return void res.json(paged(rows, n, q.page, q.pageSize));
    }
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
    const b = parse(facultyBody, req.body);
    const f = await prisma.$transaction(async (tx) => {
      const { departmentIds, ...core } = b;
      if (departmentIds.length && (await tx.department.count({ where: { id: { in: departmentIds } } })) !== new Set(departmentIds).size) throw badRequest("A department does not exist");
      if (core.employeeNo && (await tx.faculty.findUnique({ where: { employeeNo: core.employeeNo } }))) throw conflict("A faculty member with this employee number already exists", undefined, "DUPLICATE");
      const created = await tx.faculty.create({ data: { ...core, departments: { create: departmentIds.map((departmentId) => ({ departmentId })) } } });
      await audit(req, { action: "faculty.created", entityType: "Faculty", entityId: created.id, after: created }, tx);
      return created;
    });
    res.status(201).json(f);
  }),
);

/** Edit a faculty record. Every field the create form offers persists here; departments are replaced as a set. */
facultyRouter.patch(
  "/:id",
  requirePermission("faculty.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(facultyBody.partial().extend({ active: z.boolean().optional() }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const cur = await tx.faculty.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Faculty not found");
      const { departmentIds, ...core } = b;
      if (core.employeeNo && core.employeeNo !== cur.employeeNo && (await tx.faculty.findUnique({ where: { employeeNo: core.employeeNo } }))) throw conflict("A faculty member with this employee number already exists", undefined, "DUPLICATE");
      if (departmentIds) {
        if (departmentIds.length && (await tx.department.count({ where: { id: { in: departmentIds } } })) !== new Set(departmentIds).size) throw badRequest("A department does not exist");
        await tx.facultyDepartment.deleteMany({ where: { facultyId: cur.id } });
        await tx.facultyDepartment.createMany({ data: departmentIds.map((departmentId) => ({ facultyId: cur.id, departmentId })) });
      }
      const u = await tx.faculty.update({ where: { id: cur.id }, data: core });
      await audit(req, { action: "faculty.updated", entityType: "Faculty", entityId: cur.id, before: cur, after: u }, tx);
      return u;
    });
    res.json(out);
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
