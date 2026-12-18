import { Router } from "express";
import { z, type ZodObject, type ZodRawShape } from "zod";
import type { Permission } from "@nda/permissions";
import { prisma } from "../db.js";
import { asyncHandler, notFound, pageQuery, paged, parse } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";

interface MasterOpts {
  /** Prisma delegate name, e.g. "academicStream" */
  model: string;
  entity: string;
  read: Permission;
  manage: Permission;
  create: ZodObject<ZodRawShape>;
  searchFields: string[];
  include?: Record<string, unknown>;
  orderBy?: Record<string, unknown> | Record<string, unknown>[];
  /** boolean column used to deactivate instead of delete (history must survive) */
  activeField?: string;
  /** exact-match list filters accepted as query params (column name == param name) */
  filters?: string[];
}

/**
 * Generic, audited master-data resource. There is intentionally NO delete:
 * masters referenced by historical marks/results can only be deactivated.
 */
export function masterRouter(o: MasterOpts) {
  const r = Router();
  const d = () => (prisma as any)[o.model];
  const update = o.create.partial();

  r.get(
    "/",
    requireAnyPermission(o.read, "academic.lookup"),
    asyncHandler(async (req, res) => {
      const filterShape = Object.fromEntries((o.filters ?? []).map((f) => [f, z.string().min(1).max(64).optional()]));
      const q: any = parse(pageQuery.extend({ active: z.enum(["true", "false"]).optional(), ...filterShape }), req.query);
      const where: any = {};
      for (const f of o.filters ?? []) if (q[f]) where[f] = q[f];
      if (q.q) where.OR = o.searchFields.map((f) => ({ [f]: { contains: q.q, mode: "insensitive" } }));
      if (q.active && o.activeField) where[o.activeField] = q.active === "true";
      const [items, total] = await Promise.all([
        d().findMany({ where, include: o.include, orderBy: o.orderBy, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
        d().count({ where }),
      ]);
      res.json(paged(items, total, q.page, q.pageSize));
    }),
  );

  r.get(
    "/:id",
    requireAnyPermission(o.read, "academic.lookup"),
    asyncHandler(async (req, res) => {
      const row = await d().findUnique({ where: { id: req.params.id }, include: o.include });
      if (!row) throw notFound();
      res.json(row);
    }),
  );

  r.post(
    "/",
    requirePermission(o.manage),
    asyncHandler(async (req, res) => {
      const data = parse(o.create, req.body);
      const row = await prisma.$transaction(async (tx) => {
        const created = await (tx as any)[o.model].create({ data });
        await audit(req, { action: `${o.entity}.created`, entityType: o.entity, entityId: created.id, after: created }, tx);
        return created;
      });
      res.status(201).json(row);
    }),
  );

  r.patch(
    "/:id",
    requirePermission(o.manage),
    asyncHandler(async (req, res) => {
      const data = parse(update, req.body);
      const row = await prisma.$transaction(async (tx) => {
        const before = await (tx as any)[o.model].findUnique({ where: { id: req.params.id } });
        if (!before) throw notFound();
        const after = await (tx as any)[o.model].update({ where: { id: req.params.id }, data });
        await audit(req, { action: `${o.entity}.updated`, entityType: o.entity, entityId: after.id, before, after }, tx);
        return after;
      });
      res.json(row);
    }),
  );
  return r;
}

const dt = z.coerce.date();

export const mastersRouter = Router();

mastersRouter.use(
  "/academic-streams",
  masterRouter({
    model: "academicStream", entity: "AcademicStream", read: "academic.read", manage: "academic.manage",
    create: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), active: z.boolean().optional() }),
    searchFields: ["code", "name"], orderBy: { code: "asc" }, activeField: "active",
  }),
);
mastersRouter.use(
  "/courses",
  masterRouter({
    model: "academyCourse", entity: "AcademyCourse", read: "academic.read", manage: "academic.manage",
    create: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), streamId: z.string().nullable().optional(), startYear: z.number().int().min(1900).max(2200).nullable().optional(), active: z.boolean().optional() }),
    searchFields: ["code", "name"], include: { stream: { select: { code: true, name: true } } }, orderBy: { code: "asc" }, activeField: "active", filters: ["streamId"],
  }),
);
mastersRouter.use(
  "/academic-years",
  masterRouter({
    model: "academicYear", entity: "AcademicYear", read: "academic.read", manage: "academic.manage",
    create: z.object({ label: z.string().trim().min(1).max(30), startDate: dt, endDate: dt, isCurrent: z.boolean().optional() }),
    searchFields: ["label"], orderBy: { startDate: "desc" },
  }),
);
mastersRouter.use(
  "/semesters",
  masterRouter({
    model: "semester", entity: "Semester", read: "academic.read", manage: "academic.manage",
    create: z.object({ academicYearId: z.string(), number: z.number().int().min(1).max(12), label: z.string().trim().min(1).max(60), startDate: dt.nullable().optional(), endDate: dt.nullable().optional() }),
    searchFields: ["label"], include: { academicYear: { select: { label: true } } }, orderBy: [{ academicYear: { startDate: "desc" } }, { number: "asc" }], filters: ["academicYearId"],
  }),
);
mastersRouter.use(
  "/squadrons",
  masterRouter({
    model: "squadron", entity: "Squadron", read: "academic.read", manage: "academic.manage",
    create: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), active: z.boolean().optional() }),
    searchFields: ["code", "name"], orderBy: { code: "asc" }, activeField: "active",
  }),
);
mastersRouter.use(
  "/departments",
  masterRouter({
    model: "department", entity: "Department", read: "academic.read", manage: "academic.manage",
    create: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), active: z.boolean().optional() }),
    searchFields: ["code", "name"], include: { _count: { select: { subjects: true, faculty: true } } }, orderBy: { code: "asc" }, activeField: "active",
  }),
);
mastersRouter.use(
  "/classes",
  masterRouter({
    model: "classGroup", entity: "ClassGroup", read: "academic.read", manage: "academic.manage",
    create: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), courseId: z.string(), semesterId: z.string().nullable().optional(), active: z.boolean().optional() }),
    searchFields: ["code", "name"], include: { course: { select: { code: true } }, semester: { select: { label: true } }, _count: { select: { allocations: { where: { toDate: null } } as never } } },
    orderBy: { code: "asc" }, activeField: "active", filters: ["courseId", "semesterId"],
  }),
);
mastersRouter.use(
  "/subjects",
  masterRouter({
    model: "subject", entity: "Subject", read: "subject.read", manage: "subject.manage",
    create: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(160), departmentId: z.string().nullable().optional(), active: z.boolean().optional() }),
    searchFields: ["code", "name"], include: { department: { select: { code: true, name: true } }, _count: { select: { curricula: true } } }, orderBy: { code: "asc" }, activeField: "active", filters: ["departmentId"],
  }),
);
export const examinationTypesRouter = masterRouter({
    model: "examinationType", entity: "ExaminationType", read: "examination.read", manage: "examination.manage",
    create: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), active: z.boolean().optional() }),
    searchFields: ["code", "name"], orderBy: { code: "asc" }, activeField: "active",
  });
mastersRouter.use("/examination-types", examinationTypesRouter);
