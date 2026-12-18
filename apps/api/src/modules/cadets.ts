import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, conflict, HttpError, notFound, pageQuery, paged, parse } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { decryptField, encryptField } from "../security/crypto.js";
import { assertCadetInScope, cadetScopeWhere } from "../policies/cadetScope.js";

export const cadetsRouter = Router();

const cadetFields = z.object({
  academyNumber: z.string().trim().min(1).max(30),
  fullName: z.string().trim().min(1).max(160),
  fullNameHindi: z.string().trim().max(160).nullable().optional(),
  fatherName: z.string().trim().max(160).nullable().optional(),
  dateOfBirth: z.coerce.date().nullable().optional(),
  dateOfReporting: z.coerce.date().nullable().optional(),
  squadronId: z.string().nullable().optional(),
  courseId: z.string().nullable().optional(),
  personal: z
    .object({
      aadhaar: z.string().regex(/^\d{12}$/, "Aadhaar must be 12 digits").optional(),
      state: z.string().max(80).nullable().optional(),
      country: z.string().max(80).nullable().optional(),
      hindiStudied: z.boolean().nullable().optional(),
    })
    .optional(),
  school: z.object({ schoolName: z.string().trim().min(1).max(200), board: z.string().max(80).optional(), state: z.string().max(80).optional(), yearPassed: z.number().int().optional() }).optional(),
});

const listItem = {
  id: true, academyNumber: true, fullName: true, fullNameHindi: true, status: true, isDemo: true,
  squadron: { select: { code: true, name: true } },
  course: { select: { code: true, name: true } },
} as const;

// Compatibility aliases for the registry UI contract (same handlers, canonical routes below).
cadetsRouter.patch("/:id/academic-status", (req, _res, next) => { req.method = "POST"; req.url = `/${req.params.id}/status`; next(); });
cadetsRouter.patch("/:id/class-allocation", (req, _res, next) => { req.method = "POST"; req.url = `/${req.params.id}/allocate`; next(); });

const filters = pageQuery.extend({
  status: z.string().optional(), squadronId: z.string().optional(), courseId: z.string().optional(), classGroupId: z.string().optional(),
  streamId: z.string().optional(), semesterId: z.string().optional(),
  sortBy: z.enum(["academyNumber", "fullName", "status", "createdAt"]).default("academyNumber"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
});

/** Builds the filtered, permission-scoped cadet query shared by list and stats. */
async function scopedWhere(req: import("express").Request, q: z.infer<typeof filters>) {
  const and: any[] = [];
  const scope = await cadetScopeWhere(req.auth!);
  if (scope) and.push(scope);
  if (q.q) and.push({ OR: [{ fullName: { contains: q.q, mode: "insensitive" } }, { academyNumber: { contains: q.q, mode: "insensitive" } }, { fullNameHindi: { contains: q.q } }, { fatherName: { contains: q.q, mode: "insensitive" } }] });
  const on = (v?: string) => (v && v !== "ALL" ? v : undefined); // the web client sends "ALL" for an unset filter
  if (on(q.status)) {
    // tolerate "Active" / "passed out" / "PASSED_OUT"; anything else is a client error, not a server error
    const st = q.status!.trim().toUpperCase().replace(/[s-]+/g, "_");
    if (!["ACTIVE", "RELEGATED", "RESIGNED", "WITHDRAWN", "PASSED_OUT"].includes(st)) throw badRequest(`Unknown status "${q.status}"`);
    and.push({ status: st });
  }
  if (on(q.squadronId)) and.push({ squadronId: q.squadronId });
  if (on(q.courseId)) and.push({ courseId: q.courseId });
  if (on(q.streamId)) and.push({ course: { streamId: q.streamId } });
  if (on(q.classGroupId)) and.push({ allocations: { some: { classGroupId: q.classGroupId, toDate: null } } });
  if (on(q.semesterId)) and.push({ allocations: { some: { toDate: null, classGroup: { semesterId: q.semesterId } } } });
  return and.length ? { AND: and } : {};
}

cadetsRouter.get(
  "/",
  requireAnyPermission("cadet.read", "cadet.roster_lookup"),
  asyncHandler(async (req, res) => {
    const q = parse(filters, req.query);
    const where = await scopedWhere(req, q);
    if (!req.auth!.permissions.has("cadet.read")) {
      // Examination roster lookup: identity-free projection only.
      const [rows, n] = await Promise.all([
        prisma.cadet.findMany({
          where, select: { id: true, academyNumber: true, fullName: true, fullNameHindi: true, status: true, allocations: { where: { toDate: null }, select: { classGroup: { select: { code: true, name: true } } }, take: 1 } },
          orderBy: [{ academyNumber: "asc" }, { id: "asc" }], skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        }),
        prisma.cadet.count({ where }),
      ]);
      return void res.json(paged(rows.map(({ allocations, ...c }) => ({ ...c, currentClass: allocations[0]?.classGroup ?? null })), n, q.page, q.pageSize));
    }
    const [items, total] = await Promise.all([
      prisma.cadet.findMany({
        where, select: { ...listItem, allocations: { where: { toDate: null }, select: { classGroup: { select: { code: true, name: true } } }, take: 1 } },
        orderBy: [{ [q.sortBy]: q.sortDir }, { id: "asc" }], skip: (q.page - 1) * q.pageSize, take: q.pageSize,
      }),
      prisma.cadet.count({ where }),
    ]);
    res.json(paged(items.map(({ allocations, ...c }) => ({ ...c, currentClass: allocations[0]?.classGroup ?? null })), total, q.page, q.pageSize));
  }),
);

/** Aggregates honour the same scope and filters as the list. Empty data returns zeros, never fabricated values. */
cadetsRouter.get(
  "/stats",
  requirePermission("cadet.read"),
  asyncHandler(async (req, res) => {
    const q = parse(filters.partial(), req.query) as z.infer<typeof filters>;
    const where = await scopedWhere(req, { ...q, page: 1, pageSize: 1, sortBy: "academyNumber", sortDir: "asc" });
    const by = async (field: "status" | "squadronId" | "courseId") => {
      const g = await prisma.cadet.groupBy({ by: [field], where, _count: { _all: true } });
      return g.map((r) => ({ key: r[field] as string | null, count: r._count._all }));
    };
    const [total, byStatus, bySquadron, byCourse, hindi, withPhoto] = await Promise.all([
      prisma.cadet.count({ where }), by("status"), by("squadronId"), by("courseId"),
      prisma.cadet.count({ where: { AND: [where, { personal: { hindiStudied: true } }] } }),
      prisma.cadet.count({ where: { AND: [where, { photos: { some: { isCurrent: true } } }] } }),
    ]);
    const [sq, co] = await Promise.all([prisma.squadron.findMany({ select: { id: true, code: true } }), prisma.academyCourse.findMany({ select: { id: true, code: true } })]);
    const name = (m: { id: string; code: string }[]) => new Map(m.map((x) => [x.id, x.code]));
    const sqn = name(sq), con = name(co);
    res.json({
      total,
      byStatus: Object.fromEntries(byStatus.map((s) => [s.key ?? "UNKNOWN", s.count])),
      bySquadron: bySquadron.map((s) => ({ squadronId: s.key, code: s.key ? sqn.get(s.key) ?? null : null, count: s.count })),
      byCourse: byCourse.map((s) => ({ courseId: s.key, code: s.key ? con.get(s.key) ?? null : null, count: s.count })),
      hindiStudied: hindi, withPhoto, withoutPhoto: total - withPhoto,
    });
  }),
);

cadetsRouter.get(
  "/:id/academic-history",
  requirePermission("cadet.read"),
  asyncHandler(async (req, res) => {
    await assertCadetInScope(req.auth!, req.params.id!);
    const c = await prisma.cadet.findUnique({
      where: { id: req.params.id! },
      select: {
        id: true, academyNumber: true, fullName: true,
        enrollments: { include: { stream: { select: { code: true, name: true } } }, orderBy: { fromDate: "asc" } },
        allocations: { include: { classGroup: { select: { code: true, name: true } }, academicYear: { select: { label: true } } }, orderBy: { fromDate: "asc" } },
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!c) throw notFound("Cadet not found");
    // only PUBLISHED results are ever part of the academic record
    const published = await prisma.resultPublicationVersion.findMany({ where: { cadetId: c.id }, include: { publication: { include: { run: { select: { scopeLabel: true } } } } }, orderBy: { createdAt: "asc" } });
    res.json({ ...c, publishedResults: published.map((p) => ({ examination: p.publication.run.scopeLabel, publishedAt: p.publication.publishedAt, ...(p.payload as object) })) });
  }),
);

/** Change history of this cadet record (who changed what, before/after). */
cadetsRouter.get(
  "/:id/audit",
  requirePermission("cadet.read", "audit.read"),
  asyncHandler(async (req, res) => {
    await assertCadetInScope(req.auth!, req.params.id!);
    const items = await prisma.auditEvent.findMany({ where: { entityType: "Cadet", entityId: req.params.id! }, orderBy: { at: "desc" }, take: 200 });
    res.json({ items });
  }),
);

cadetsRouter.get(
  "/:id",
  requirePermission("cadet.read"),
  asyncHandler(async (req, res) => {
    await assertCadetInScope(req.auth!, req.params.id!);
    const c = await prisma.cadet.findUnique({
      where: { id: req.params.id! },
      include: {
        squadron: true, course: true, personal: true, schools: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
        allocations: { include: { classGroup: { select: { code: true, name: true } } }, orderBy: { fromDate: "desc" } },
        photos: { where: { isCurrent: true }, select: { id: true } },
      },
    });
    if (!c) throw notFound("Cadet not found");
    const { personal, ...rest } = c;
    // Sensitive identity data is NEVER returned here; only a masked tail.
    res.json({
      ...rest,
      personal: personal ? { state: personal.state, country: personal.country, hindiStudied: personal.hindiStudied, aadhaarMasked: personal.aadhaarLast4 ? `XXXX XXXX ${personal.aadhaarLast4}` : null } : null,
    });
  }),
);

/** Explicit, audited reveal of the full Aadhaar number. Requires cadet.view_sensitive. */
cadetsRouter.post(
  "/:id/reveal-sensitive",
  requirePermission("cadet.view_sensitive"),
  asyncHandler(async (req, res) => {
    const p = await prisma.cadetPersonalDetail.findUnique({ where: { cadetId: req.params.id! } });
    if (!p?.aadhaarEnc) throw notFound("No identity number on record");
    await audit(req, { action: "cadet.sensitive_revealed", entityType: "Cadet", entityId: req.params.id!, reason: "aadhaar" });
    res.json({ aadhaar: decryptField(p.aadhaarEnc) });
  }),
);

cadetsRouter.post(
  "/",
  requirePermission("cadet.create"),
  asyncHandler(async (req, res) => {
    const b = parse(cadetFields, req.body);
    const created = await prisma.$transaction(async (tx) => {
      if (await tx.cadet.findUnique({ where: { academyNumber: b.academyNumber } })) throw conflict("A cadet with this Academy Number already exists", undefined, "DUPLICATE");
      const { personal, school, ...core } = b;
      const c = await tx.cadet.create({ data: core });
      if (personal || school) {
        await tx.cadetPersonalDetail.create({
          data: {
            cadetId: c.id,
            state: personal?.state, country: personal?.country, hindiStudied: personal?.hindiStudied,
            aadhaarEnc: personal?.aadhaar ? encryptField(personal.aadhaar) : null,
            aadhaarLast4: personal?.aadhaar ? personal.aadhaar.slice(-4) : null,
          },
        });
      }
      if (school) await tx.cadetSchoolHistory.create({ data: { cadetId: c.id, ...school } });
      await tx.cadetStatusHistory.create({ data: { cadetId: c.id, toStatus: "ACTIVE", reason: "Cadet registered", recordedById: req.auth!.userId } });
      // never put the identity number into the audit trail
      await audit(req, { action: "cadet.created", entityType: "Cadet", entityId: c.id, after: { ...core } }, tx);
      return c;
    });
    res.status(201).json(created);
  }),
);

cadetsRouter.patch(
  "/:id",
  requirePermission("cadet.update"),
  asyncHandler(async (req, res) => {
    const b = parse(cadetFields.omit({ personal: true, school: true }).partial(), req.body);
    const updated = await prisma.$transaction(async (tx) => {
      const before = await tx.cadet.findUnique({ where: { id: req.params.id! } });
      if (!before) throw notFound("Cadet not found");
      const after = await tx.cadet.update({ where: { id: before.id }, data: b });
      await audit(req, { action: "cadet.updated", entityType: "Cadet", entityId: before.id, before, after }, tx);
      return after;
    });
    res.json(updated);
  }),
);

/** Relegation / resignation / withdrawal, recorded with history. */
cadetsRouter.post(
  "/:id/status",
  requirePermission("cadet.status_change"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ status: z.enum(["ACTIVE", "RELEGATED", "RESIGNED", "WITHDRAWN", "PASSED_OUT"]), reason: z.string().trim().min(5).max(500), effectiveOn: z.coerce.date().optional() }), req.body);
    const c = await prisma.$transaction(async (tx) => {
      const cur = await tx.cadet.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("Cadet not found");
      if (cur.status === b.status) throw conflict(`Cadet is already ${b.status}`);
      const u = await tx.cadet.update({ where: { id: cur.id }, data: { status: b.status } });
      await tx.cadetStatusHistory.create({ data: { cadetId: cur.id, fromStatus: cur.status, toStatus: b.status, reason: b.reason, effectiveOn: b.effectiveOn ?? new Date(), recordedById: req.auth!.userId } });
      // a cadet who leaves the active strength stops being part of rosters (history retained)
      if (b.status !== "ACTIVE") await tx.cadetClassAllocation.updateMany({ where: { cadetId: cur.id, toDate: null }, data: { toDate: new Date() } });
      await audit(req, { action: "cadet.status_changed", entityType: "Cadet", entityId: cur.id, before: { status: cur.status }, after: { status: b.status }, reason: b.reason }, tx);
      return u;
    });
    res.json(c);
  }),
);

/** Manual (authorised) class allocation; closes the previous open allocation. */
cadetsRouter.post(
  "/:id/allocate",
  requirePermission("class.allocate"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ classGroupId: z.string(), academicYearId: z.string(), reason: z.string().trim().min(3).max(300) }), req.body);
    const a = await prisma.$transaction(async (tx) => {
      const cadet = await tx.cadet.findUnique({ where: { id: req.params.id! } });
      if (!cadet) throw notFound("Cadet not found");
      if (cadet.status !== "ACTIVE") throw conflict("Only active cadets can be allocated to a class");
      // structural compatibility (not policy): the class must exist, be active and match the cadet's course and the stated year
      const cls = await tx.classGroup.findUnique({ where: { id: b.classGroupId }, include: { semester: true } });
      if (!cls || !cls.active) throw notFound("Active class not found");
      if (cadet.courseId && cls.courseId !== cadet.courseId) throw new HttpError(422, "COURSE_MISMATCH", "The class belongs to a different course than the cadet");
      if (cls.semester && cls.semester.academicYearId !== b.academicYearId) throw new HttpError(422, "YEAR_MISMATCH", "The class belongs to a different academic year");
      const prev =await tx.cadetClassAllocation.findFirst({ where: { cadetId: cadet.id, toDate: null } });
      if (prev?.classGroupId === b.classGroupId) throw conflict("Cadet is already in this class");
      if (prev) await tx.cadetClassAllocation.update({ where: { id: prev.id }, data: { toDate: new Date() } });
      const created = await tx.cadetClassAllocation.create({ data: { cadetId: cadet.id, classGroupId: b.classGroupId, academicYearId: b.academicYearId, method: "MANUAL", reason: b.reason, allocatedById: req.auth!.userId } });
      await audit(req, { action: "cadet.class_allocated", entityType: "Cadet", entityId: cadet.id, before: prev && { classGroupId: prev.classGroupId }, after: { classGroupId: b.classGroupId }, reason: b.reason }, tx);
      return created;
    });
    res.status(201).json(a);
  }),
);
