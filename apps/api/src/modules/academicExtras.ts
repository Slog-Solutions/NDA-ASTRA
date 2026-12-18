import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, conflict, notFound, pageQuery, paged, parse, unprocessable } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";

/** Credits are stored as Decimal(5,2): positive, at most 30, at most 2 decimal places (never silently rounded). */
const creditsSchema = z.number().positive().max(30).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-9, { message: "At most 2 decimal places" });
type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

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
  requireAnyPermission("subject.read", "academic.lookup"),
  asyncHandler(async (req, res) => {
    const f = parse(z.object({ streamId: z.string().optional(), status: z.enum(["DRAFT", "CONFIRMED", "RETIRED", "DEMO"]).optional() }), req.query);
    const items = await prisma.curriculumVersion.findMany({ where: { ...(f.streamId ? { streamId: f.streamId } : {}), ...(f.status ? { status: f.status } : {}) }, include: { stream: { select: { code: true, name: true } }, _count: { select: { subjects: true } } }, orderBy: [{ streamId: "asc" }, { version: "desc" }] });
    res.json({ items });
  }),
);

curriculumRouter.get(
  "/curricula/:id",
  requireAnyPermission("subject.read", "academic.lookup"),
  asyncHandler(async (req, res) => {
    const c = await prisma.curriculumVersion.findUnique({
      where: { id: req.params.id! },
      include: { revisedFrom: { select: { id: true, version: true, label: true, status: true } }, revisions: { select: { id: true, version: true, label: true, status: true } }, stream: { select: { code: true, name: true } }, subjects: { include: { subject: { select: { code: true, name: true } }, semester: { select: { label: true, number: true } } }, orderBy: [{ semester: { number: "asc" } }, { subject: { code: "asc" } }] } },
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
      const created = await tx.curriculumVersion.create({ data: { ...b, version: (last?.version ?? 0) + 1, status: "DRAFT", createdById: req.auth!.userId } });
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
    const b = parse(z.object({ semesterId: z.string(), subjectId: z.string(), credits: creditsSchema, isElective: z.boolean().default(false) }).strict(), req.body);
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
    const b = parse(z.object({ credits: creditsSchema.optional(), isElective: z.boolean().optional(), subjectId: z.string().optional(), semesterId: z.string().optional() }).strict().refine((v) => Object.keys(v).length > 0, { message: "Nothing to change" }), req.body);
    const row = await prisma.$transaction(async (tx) => {
      await draftOrThrow(req.params.id!, tx);
      const before = await tx.curriculumSubject.findFirst({ where: { id: req.params.rowId!, curriculumId: req.params.id! } });
      if (!before) throw notFound("Curriculum subject not found");
      if (b.subjectId && b.subjectId !== before.subjectId) {
        const sub = await tx.subject.findUnique({ where: { id: b.subjectId } });
        if (!sub) throw notFound("Subject not found");
        if (!sub.active) throw unprocessable("Subject is inactive", undefined, "SUBJECT_INACTIVE");
      }
      if (b.semesterId && b.semesterId !== before.semesterId && !(await tx.semester.findUnique({ where: { id: b.semesterId } }))) throw notFound("Semester not found");
      const after = await tx.curriculumSubject.update({ where: { id: before.id }, data: b }); // @@unique(curriculum, semester, subject) → 409 on a duplicate mapping
      await audit(req, { action: "curriculum.subject_changed", entityType: "CurriculumVersion", entityId: req.params.id!, before: { subjectId: before.subjectId, semesterId: before.semesterId, credits: num(before.credits), isElective: before.isElective }, after: { subjectId: after.subjectId, semesterId: after.semesterId, credits: num(after.credits), isElective: after.isElective } }, tx);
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
      const u = await tx.curriculumVersion.update({ where: { id: cur.id }, data: { status: "CONFIRMED", confirmedAt: new Date(), confirmedById: req.auth!.userId, confirmReason: reason } });
      await audit(req, { action: "curriculum.confirmed", entityType: "CurriculumVersion", entityId: cur.id, reason }, tx);
      return u;
    });
    res.json(c);
  }),
);

/** Draft metadata (label, effective date). Confirmed versions are history and cannot change. */
curriculumRouter.patch(
  "/curricula/:id",
  requirePermission("subject.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ label: z.string().trim().min(1).max(120).optional(), effectiveFrom: z.coerce.date().nullable().optional() }).strict().refine((v) => Object.keys(v).length > 0, { message: "Nothing to change" }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const before = await draftOrThrow(req.params.id!, tx);
      const after = await tx.curriculumVersion.update({ where: { id: before.id }, data: b });
      await audit(req, { action: "curriculum.updated", entityType: "CurriculumVersion", entityId: before.id, before: { label: before.label, effectiveFrom: before.effectiveFrom }, after: { label: after.label, effectiveFrom: after.effectiveFrom } }, tx);
      return after;
    });
    res.json(out);
  }),
);

/**
 * Controlled revision: clone a CONFIRMED curriculum into the next DRAFT version, atomically.
 * Copies every mapping (subject, semester, credits, elective flag) and records lineage, reason and actor.
 * The source stays CONFIRMED and untouched; nothing historical (marks, results, cadets) is re-pointed. Result runs keep the
 * credits they snapshotted; a new version only influences compilations made after it is confirmed.
 */
curriculumRouter.post(
  "/curricula/:id/revise",
  requirePermission("subject.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ reason: z.string().trim().min(5).max(300), label: z.string().trim().min(1).max(120).optional() }).strict(), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const src = await tx.curriculumVersion.findUnique({ where: { id: req.params.id! }, include: { subjects: { include: { subject: { select: { code: true, active: true } }, semester: { select: { number: true } } } } } });
      if (!src) throw notFound("Curriculum not found");
      if (src.status !== "CONFIRMED") throw conflict(`Only a CONFIRMED curriculum can be revised; v${src.version} is ${src.status}. Edit a DRAFT directly.`, undefined, "NOT_CONFIRMED");
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`curriculum:${src.streamId}`}))`; // serialise revisions per stream
      const open = await tx.curriculumVersion.findFirst({ where: { streamId: src.streamId, status: "DRAFT" }, select: { id: true, version: true, label: true } });
      if (open) throw conflict(`A draft (v${open.version}) already exists for this stream. Finish or discard it before starting another revision.`, { draftId: open.id, version: open.version, label: open.label }, "DRAFT_EXISTS");
      const last = await tx.curriculumVersion.findFirst({ where: { streamId: src.streamId }, orderBy: { version: "desc" }, select: { version: true } });
      const draft = await tx.curriculumVersion.create({ data: { streamId: src.streamId, version: (last?.version ?? 0) + 1, label: b.label ?? `${src.label} (revision)`, status: "DRAFT", createdById: req.auth!.userId, revisedFromId: src.id, revisionReason: b.reason } });
      await tx.curriculumSubject.createMany({ data: src.subjects.map((m) => ({ curriculumId: draft.id, semesterId: m.semesterId, subjectId: m.subjectId, credits: m.credits, isElective: m.isElective })) });
      const bySemester: Record<string, number> = {};
      for (const m of src.subjects) bySemester[String(m.semester.number)] = Math.round(((bySemester[String(m.semester.number)] ?? 0) + Number(m.credits)) * 100) / 100;
      const summary = { copiedSubjects: src.subjects.length, electives: src.subjects.filter((m) => m.isElective).length, totalCredits: Math.round(src.subjects.reduce((t, m) => t + Number(m.credits), 0) * 100) / 100, creditsBySemester: bySemester, inactiveSubjects: src.subjects.filter((m) => !m.subject.active).map((m) => m.subject.code) };
      await audit(req, { action: "curriculum.revised", entityType: "CurriculumVersion", entityId: draft.id, before: { sourceId: src.id, sourceVersion: src.version }, after: { version: draft.version, ...summary }, reason: b.reason }, tx);
      return { draft, source: { id: src.id, version: src.version, label: src.label, status: src.status }, summary };
    });
    res.status(201).json(out);
  }),
);

/** Discard an unused DRAFT (never a confirmed version). The audit event keeps a full snapshot. */
curriculumRouter.delete(
  "/curricula/:id",
  requirePermission("subject.manage"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(300) }), { ...(req.query as object), ...(req.body && typeof req.body === "object" ? req.body : {}) });
    await prisma.$transaction(async (tx) => {
      const cur = await draftOrThrow(req.params.id!, tx);
      const rows = await tx.curriculumSubject.findMany({ where: { curriculumId: cur.id } });
      await tx.curriculumSubject.deleteMany({ where: { curriculumId: cur.id } });
      await tx.curriculumVersion.delete({ where: { id: cur.id } });
      await audit(req, { action: "curriculum.discarded", entityType: "CurriculumVersion", entityId: cur.id, before: { version: cur.version, label: cur.label, revisedFromId: cur.revisedFromId, mappings: rows.map((r) => ({ subjectId: r.subjectId, semesterId: r.semesterId, credits: num(r.credits), isElective: r.isElective })) }, reason }, tx);
    });
    res.json({ ok: true });
  }),
);

/** Version history of the stream this curriculum belongs to + the revision lineage (ancestors) of this version. */
curriculumRouter.get(
  "/curricula/:id/history",
  requireAnyPermission("subject.read", "academic.lookup"),
  asyncHandler(async (req, res) => {
    const cur = await prisma.curriculumVersion.findUnique({ where: { id: req.params.id! }, include: { _count: { select: { subjects: true } } } });
    if (!cur) throw notFound("Curriculum not found");
    const versions = await prisma.curriculumVersion.findMany({ where: { streamId: cur.streamId }, orderBy: { version: "asc" }, include: { _count: { select: { subjects: true } } } });
    const byId = new Map(versions.map((v) => [v.id, v]));
    const lineage: typeof versions = [];
    for (let v: (typeof versions)[number] | undefined = cur; v && lineage.length < 100; v = v.revisedFromId ? byId.get(v.revisedFromId) : undefined) lineage.unshift(v);
    const effectiveId = [...versions].filter((v) => v.status === "CONFIRMED").sort((a, b) => b.version - a.version)[0]?.id ?? null;
    const view = (v: (typeof versions)[number]) => ({ id: v.id, version: v.version, label: v.label, status: v.status, createdAt: v.createdAt, createdById: v.createdById, revisedFromId: v.revisedFromId, revisionReason: v.revisionReason, confirmedAt: v.confirmedAt, confirmedById: v.confirmedById, confirmReason: v.confirmReason, subjectCount: v._count.subjects, effective: v.id === effectiveId });
    res.json({ streamId: cur.streamId, current: view(cur), lineage: lineage.map(view), versions: versions.map(view), effectiveVersionId: effectiveId, note: "The effective version for new compilations is the highest-numbered CONFIRMED version of the stream; a DRAFT is never effective while a confirmed version exists." });
  }),
);

/** Mapping-level difference between two versions of the same stream (added / removed / changed). */
curriculumRouter.get(
  "/curricula/:id/diff",
  requireAnyPermission("subject.read", "academic.lookup"),
  asyncHandler(async (req, res) => {
    const { against } = parse(z.object({ against: z.string().min(1) }), req.query);
    const [a, b] = await Promise.all([req.params.id!, against].map((id) => prisma.curriculumVersion.findUnique({ where: { id }, include: { subjects: { include: { subject: { select: { code: true, name: true } }, semester: { select: { number: true, label: true } } } } } })));
    if (!a || !b) throw notFound("Curriculum not found");
    if (a.streamId !== b.streamId) throw unprocessable("Only versions of the same stream can be compared", undefined, "DIFFERENT_STREAMS");
    const key = (m: { subjectId: string; semesterId: string }) => `${m.subjectId}|${m.semesterId}`;
    const mk = (m: (typeof a.subjects)[number]) => ({ subjectCode: m.subject.code, subjectName: m.subject.name, semester: m.semester.number, credits: num(m.credits), isElective: m.isElective });
    const am = new Map(a.subjects.map((m) => [key(m), m])), bm = new Map(b.subjects.map((m) => [key(m), m]));
    res.json({
      from: { id: a.id, version: a.version }, to: { id: b.id, version: b.version },
      added: b.subjects.filter((m) => !am.has(key(m))).map(mk), removed: a.subjects.filter((m) => !bm.has(key(m))).map(mk),
      changed: b.subjects.filter((m) => am.has(key(m)) && (Number(am.get(key(m))!.credits) !== Number(m.credits) || am.get(key(m))!.isElective !== m.isElective)).map((m) => ({ ...mk(m), from: { credits: num(am.get(key(m))!.credits), isElective: am.get(key(m))!.isElective } })),
    });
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
