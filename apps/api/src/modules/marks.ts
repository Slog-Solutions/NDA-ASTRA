import { Router } from "express";
import { z } from "zod";
import { validateMark } from "@nda/academic-domain";
import { prisma, type Tx } from "../db.js";
import { asyncHandler, badRequest, conflict, forbidden, notFound, parse, unprocessable } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { assertCanEnterMarks, assertCanReadAssessmentMarks, assertNotLocked, assertWindowOpen, hasAssignment, lockStateFor } from "../policies/marks.js";
import { audit } from "../services/audit.js";

export const marksRouter = Router();

const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));

async function loadAssessment(id: string, db: Tx | typeof prisma = prisma) {
  const a = await db.assessment.findUnique({
    where: { id },
    include: { subject: true, classGroup: true, examType: true, semester: true },
  });
  if (!a) throw notFound("Assessment not found");
  return a;
}

/** Cadets currently allocated to the assessment's class and still active. */
async function rosterCadets(classGroupId: string, db: Tx | typeof prisma = prisma) {
  const allocs = await db.cadetClassAllocation.findMany({
    where: { classGroupId, toDate: null, cadet: { status: "ACTIVE" } },
    include: { cadet: { select: { id: true, academyNumber: true, fullName: true, fullNameHindi: true, squadron: { select: { code: true } } } } },
    orderBy: { cadet: { academyNumber: "asc" } },
  });
  return allocs.map((a) => a.cadet);
}

// ── Assessments visible to the caller (record-level scoped) ─────────────
marksRouter.get(
  "/assessments",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ classGroupId: z.string().optional(), status: z.string().optional() }), req.query);
    const all = req.auth!.permissions.has("marks.read_all");
    let assignedFilter: object = {};
    if (!all) {
      if (!req.auth!.facultyId) return res.json({ items: [] });
      const asg = await prisma.facultySubjectAssignment.findMany({ where: { facultyId: req.auth!.facultyId, endedAt: null } });
      assignedFilter = { OR: asg.map((a) => ({ subjectId: a.subjectId, classGroupId: a.classGroupId })) };
      if (asg.length === 0) return res.json({ items: [] });
    }
    const items = await prisma.assessment.findMany({
      where: { ...assignedFilter, ...(q.classGroupId ? { classGroupId: q.classGroupId } : {}), ...(q.status ? { status: q.status as never } : {}) },
      include: { subject: { select: { code: true, name: true } }, classGroup: { select: { code: true, name: true } }, examType: { select: { name: true } }, _count: { select: { marks: true } } },
      orderBy: [{ classGroup: { code: "asc" } }, { subject: { code: "asc" } }, { title: "asc" }],
    });
    res.json({ items: items.map((a) => ({ ...a, maxMarks: num(a.maxMarks), weightage: num(a.weightage) })) });
  }),
);

// ── Roster + existing entries + lock state ──────────────────────────────
marksRouter.get(
  "/assessments/:id/roster",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const a = await loadAssessment(req.params.id!);
    await assertCanReadAssessmentMarks(req.auth!, a);
    const [cadets, entries, lock] = await Promise.all([
      rosterCadets(a.classGroupId),
      prisma.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1 } }),
      lockStateFor(a, req.auth!.userId),
    ]);
    const byCadet = new Map(entries.map((e) => [e.cadetId, e]));
    let canEnter = false;
    try {
      const mode = await assertCanEnterMarks(req.auth!, a);
      assertWindowOpen(a, mode);
      canEnter = !lock.locked;
    } catch {
      canEnter = false;
    }
    res.json({
      assessment: { id: a.id, title: a.title, maxMarks: num(a.maxMarks), weightage: num(a.weightage), status: a.status, subject: a.subject, classGroup: a.classGroup, examType: a.examType.name, entryClosesAt: a.entryClosesAt, autoLockAt: a.autoLockAt },
      lock,
      canEnter,
      rows: cadets.map((c) => {
        const e = byCadet.get(c.id);
        return { cadet: c, entry: e ? { id: e.id, marks: num(e.marks), isAbsent: e.isAbsent, isAtc: e.isAtc, status: e.status, version: e.version } : null };
      }),
    });
  }),
);

// ── Save draft marks (all-or-nothing; per-row errors reported) ──────────
const entriesBody = z.object({
  entries: z
    .array(
      z.object({
        cadetId: z.string().min(1),
        marks: z.number().nullable(),
        isAbsent: z.boolean().default(false),
        isAtc: z.boolean().default(false),
        /** version the client last saw; omit only for rows never saved before */
        expectedVersion: z.number().int().optional(),
      }),
    )
    .min(1)
    .max(500),
});

marksRouter.put(
  "/assessments/:id/entries",
  requireAnyPermission("marks.enter", "marks.enter_admin"),
  asyncHandler(async (req, res) => {
    const body = parse(entriesBody, req.body);
    const saved = await prisma.$transaction(async (tx) => {
      const a = await loadAssessment(req.params.id!, tx);
      const mode = await assertCanEnterMarks(req.auth!, a, tx);
      await assertNotLocked(a, req.auth!.userId, tx);
      assertWindowOpen(a, mode);

      const max = Number(a.maxMarks);
      const roster = new Set((await rosterCadets(a.classGroupId, tx)).map((c) => c.id));
      const existing = await tx.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1, cadetId: { in: body.entries.map((e) => e.cadetId) } } });
      const exMap = new Map(existing.map((e) => [e.cadetId, e]));

      // 1) validate EVERYTHING first so a bad row never causes a partial save
      const problems: { cadetId: string; message: string; code: string }[] = [];
      const seen = new Set<string>();
      for (const e of body.entries) {
        if (seen.has(e.cadetId)) problems.push({ cadetId: e.cadetId, code: "DUPLICATE_ROW", message: "Cadet appears twice in the request" });
        seen.add(e.cadetId);
        if (!roster.has(e.cadetId)) problems.push({ cadetId: e.cadetId, code: "NOT_IN_CLASS", message: "Cadet is not an active member of this class" });
        if ((e.isAbsent || e.isAtc) && e.marks !== null) problems.push({ cadetId: e.cadetId, code: "MARKS_WITH_ABSENCE", message: "Marks must be blank for an absent/ATC cadet" });
        if (e.isAbsent && e.isAtc) problems.push({ cadetId: e.cadetId, code: "ABSENT_AND_ATC", message: "Choose either Absent or ATC, not both" });
        if (e.marks !== null) {
          const v = validateMark(e.marks, max);
          if (!v.ok) problems.push({ cadetId: e.cadetId, code: v.code, message: v.message });
        }
        const ex = exMap.get(e.cadetId);
        if (ex) {
          if (ex.status !== "DRAFT") problems.push({ cadetId: e.cadetId, code: "NOT_EDITABLE", message: `Entry is ${ex.status}; use the correction workflow` });
          else if (e.expectedVersion !== undefined && e.expectedVersion !== ex.version)
            problems.push({ cadetId: e.cadetId, code: "STALE_VERSION", message: "Entry was changed by someone else; reload before saving" });
          else if (e.expectedVersion === undefined) problems.push({ cadetId: e.cadetId, code: "VERSION_REQUIRED", message: "expectedVersion is required when updating a saved entry" });
        }
      }
      if (problems.length) throw conflict("Some rows could not be saved; nothing was written", problems, "ROW_ERRORS");

      // 2) write
      const before: unknown[] = [];
      const after: unknown[] = [];
      const out = [];
      for (const e of body.entries) {
        const ex = exMap.get(e.cadetId);
        if (ex) {
          before.push({ cadetId: e.cadetId, marks: num(ex.marks), isAbsent: ex.isAbsent, isAtc: ex.isAtc, version: ex.version });
          const u = await tx.marksEntry.update({
            where: { id: ex.id },
            data: { marks: e.marks, isAbsent: e.isAbsent, isAtc: e.isAtc, version: { increment: 1 }, enteredById: req.auth!.userId },
          });
          out.push(u);
        } else {
          before.push({ cadetId: e.cadetId, marks: null, new: true });
          out.push(
            await tx.marksEntry.create({
              data: { cadetId: e.cadetId, assessmentId: a.id, attempt: 1, marks: e.marks, isAbsent: e.isAbsent, isAtc: e.isAtc, enteredById: req.auth!.userId },
            }),
          );
        }
        after.push({ cadetId: e.cadetId, marks: e.marks, isAbsent: e.isAbsent, isAtc: e.isAtc });
      }
      await audit(req, { action: "marks.draft_saved", entityType: "Assessment", entityId: a.id, before, after, reason: mode === "ADMIN" ? "admin entry" : null }, tx);
      return out;
    });
    res.json({ saved: saved.map((e) => ({ id: e.id, cadetId: e.cadetId, marks: num(e.marks), isAbsent: e.isAbsent, isAtc: e.isAtc, status: e.status, version: e.version })) });
  }),
);

// ── Submit ──────────────────────────────────────────────────────────────
marksRouter.post(
  "/assessments/:id/submit",
  requireAnyPermission("marks.submit", "marks.enter_admin"),
  asyncHandler(async (req, res) => {
    const { note } = parse(z.object({ note: z.string().max(500).optional() }), req.body ?? {});
    const result = await prisma.$transaction(async (tx) => {
      const a = await loadAssessment(req.params.id!, tx);
      const mode = await assertCanEnterMarks(req.auth!, a, tx);
      await assertNotLocked(a, req.auth!.userId, tx);
      assertWindowOpen(a, mode);

      const roster = await rosterCadets(a.classGroupId, tx);
      const entries = await tx.marksEntry.findMany({ where: { assessmentId: a.id, attempt: 1 } });
      const byCadet = new Map(entries.map((e) => [e.cadetId, e]));
      const missing = roster.filter((c) => {
        const e = byCadet.get(c.id);
        return !e || (e.marks === null && !e.isAbsent && !e.isAtc);
      });
      if (missing.length)
        throw unprocessable("Marks are missing for some cadets; submission refused", missing.map((m) => ({ cadetId: m.id, academyNumber: m.academyNumber, fullName: m.fullName })), "MISSING_MARKS");

      const drafts = entries.filter((e) => e.status === "DRAFT" && roster.some((c) => c.id === e.cadetId));
      if (drafts.length === 0) throw conflict("Nothing to submit: all entries are already submitted", undefined, "ALREADY_SUBMITTED");
      await tx.marksEntry.updateMany({ where: { id: { in: drafts.map((d) => d.id) } }, data: { status: "SUBMITTED", version: { increment: 1 } } });
      for (const d of drafts.filter((x) => x.isAbsent || x.isAtc)) {
        await tx.absenteeRecord.create({ data: { marksEntryId: d.id, kind: d.isAtc ? "ATC" : "ABSENT", recordedById: req.auth!.userId } });
      }
      const sub = await tx.marksSubmission.create({ data: { assessmentId: a.id, submittedById: req.auth!.userId, entryCount: drafts.length, note } });
      await audit(req, { action: "marks.submitted", entityType: "Assessment", entityId: a.id, after: { entryCount: drafts.length, submissionId: sub.id } }, tx);
      return sub;
    });
    res.json({ submission: result });
  }),
);

marksRouter.get(
  "/assessments/:id/submissions",
  requirePermission("marks.read"),
  asyncHandler(async (req, res) => {
    const a = await loadAssessment(req.params.id!);
    await assertCanReadAssessmentMarks(req.auth!, a);
    const items = await prisma.marksSubmission.findMany({ where: { assessmentId: a.id }, orderBy: { submittedAt: "desc" } });
    res.json({ items });
  }),
);

// ── Corrections (original mark is never overwritten without a trail) ────
async function correctionsRequireApproval(db: Tx | typeof prisma) {
  const s = await db.systemSetting.findUnique({ where: { key: "marks.correction.requires_approval" } });
  return s?.value === true;
}

async function publishedResultExists(cadetId: string, subjectId: string, db: Tx | typeof prisma) {
  const n = await db.subjectResult.count({ where: { cadetId, subjectId, run: { state: "PUBLISHED" } } });
  return n > 0;
}

async function applyCorrection(tx: Tx, c: { id: string; marksEntryId: string; newMarks: unknown; newAbsent: boolean }) {
  return tx.marksEntry.update({
    where: { id: c.marksEntryId },
    data: { marks: c.newMarks === null ? null : Number(c.newMarks), isAbsent: c.newAbsent, version: { increment: 1 } },
  });
}

marksRouter.post(
  "/corrections",
  requirePermission("marks.correct"),
  asyncHandler(async (req, res) => {
    const b = parse(
      z.object({ marksEntryId: z.string().min(1), newMarks: z.number().nullable(), newAbsent: z.boolean().default(false), reason: z.string().trim().min(10, "Give a meaningful reason (min 10 characters)").max(1000) }),
      req.body,
    );
    const out = await prisma.$transaction(async (tx) => {
      const entry = await tx.marksEntry.findUnique({ where: { id: b.marksEntryId }, include: { assessment: true } });
      if (!entry) throw notFound("Marks entry not found");
      if (entry.status === "DRAFT") throw conflict("Entry is still a draft; edit it directly instead of correcting", undefined, "STILL_DRAFT");
      if (await publishedResultExists(entry.cadetId, entry.assessment.subjectId, tx))
        throw conflict("A published result depends on this mark. Use the controlled result-amendment process.", undefined, "PUBLISHED_DEPENDENCY");
      if (b.newAbsent && b.newMarks !== null) throw badRequest("Marks must be blank when marking absent");
      if (b.newMarks !== null) {
        const v = validateMark(b.newMarks, Number(entry.assessment.maxMarks));
        if (!v.ok) throw badRequest(v.message);
      }
      const requiresApproval = await correctionsRequireApproval(tx);
      const corr = await tx.marksCorrection.create({
        data: {
          marksEntryId: entry.id,
          previousMarks: entry.marks,
          previousAbsent: entry.isAbsent,
          newMarks: b.newMarks,
          newAbsent: b.newAbsent,
          reason: b.reason,
          requestedById: req.auth!.userId,
          status: requiresApproval ? "PENDING" : "APPLIED",
          approvedById: requiresApproval ? null : req.auth!.userId,
          decidedAt: requiresApproval ? null : new Date(),
        },
      });
      if (!requiresApproval) await applyCorrection(tx, corr);
      await audit(
        req,
        {
          action: requiresApproval ? "marks.correction_requested" : "marks.corrected",
          entityType: "MarksEntry",
          entityId: entry.id,
          before: { marks: num(entry.marks), isAbsent: entry.isAbsent },
          after: { marks: b.newMarks, isAbsent: b.newAbsent },
          reason: b.reason,
        },
        tx,
      );
      return corr;
    });
    res.status(201).json({ correction: { ...out, previousMarks: num(out.previousMarks), newMarks: num(out.newMarks) } });
  }),
);

marksRouter.post(
  "/corrections/:id/decide",
  requirePermission("marks.correct_approve"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ approve: z.boolean(), note: z.string().max(500).optional() }), req.body);
    const out = await prisma.$transaction(async (tx) => {
      const c = await tx.marksCorrection.findUnique({ where: { id: req.params.id! } });
      if (!c) throw notFound("Correction not found");
      if (c.status !== "PENDING") throw conflict("Correction has already been decided");
      if (c.requestedById === req.auth!.userId) throw forbidden("You cannot approve your own correction (separation of duties)");
      const updated = await tx.marksCorrection.update({
        where: { id: c.id },
        data: { status: b.approve ? "APPLIED" : "REJECTED", approvedById: req.auth!.userId, decidedAt: new Date(), decisionNote: b.note },
      });
      if (b.approve) await applyCorrection(tx, c);
      await audit(req, { action: b.approve ? "marks.correction_approved" : "marks.correction_rejected", entityType: "MarksCorrection", entityId: c.id, reason: b.note }, tx);
      return updated;
    });
    res.json({ correction: out });
  }),
);

marksRouter.get(
  "/corrections",
  requireAnyPermission("marks.correct", "marks.correct_approve"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ status: z.string().optional() }), req.query);
    const items = await prisma.marksCorrection.findMany({
      where: q.status ? { status: q.status as never } : {},
      include: {
        entry: { select: { cadet: { select: { academyNumber: true, fullName: true } }, assessment: { select: { title: true, subject: { select: { code: true } } } } } },
        requestedBy: { select: { displayName: true } },
        approvedBy: { select: { displayName: true } },
      },
      orderBy: { requestedAt: "desc" },
      take: 200,
    });
    res.json({ items: items.map((c) => ({ ...c, previousMarks: num(c.previousMarks), newMarks: num(c.newMarks) })) });
  }),
);

// ── Locks ───────────────────────────────────────────────────────────────
export const locksRouter = Router();

locksRouter.get(
  "/",
  requireAnyPermission("marks.lock", "marks.unlock"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.marksLock.findMany({
      orderBy: { lockedAt: "desc" },
      take: 200,
      include: { assessment: { select: { title: true, subject: { select: { code: true } }, classGroup: { select: { code: true } } } }, lockedBy: { select: { displayName: true } }, targetUser: { select: { displayName: true } } },
    });
    res.json({ items });
  }),
);

locksRouter.post(
  "/",
  requirePermission("marks.lock"),
  asyncHandler(async (req, res) => {
    const b = parse(
      z.object({
        scope: z.enum(["GLOBAL", "ASSESSMENT", "CLASS_SUBJECT", "USER"]),
        assessmentId: z.string().optional(),
        classGroupId: z.string().optional(),
        subjectId: z.string().optional(),
        targetUserId: z.string().optional(),
        reason: z.string().trim().min(3).max(500),
      }),
      req.body,
    );
    if (b.scope === "ASSESSMENT" && !b.assessmentId) throw badRequest("assessmentId is required for an assessment lock");
    if (b.scope === "CLASS_SUBJECT" && (!b.classGroupId || !b.subjectId)) throw badRequest("classGroupId and subjectId are required");
    if (b.scope === "USER" && !b.targetUserId) throw badRequest("targetUserId is required for a user lock");
    const lock = await prisma.$transaction(async (tx) => {
      const l = await tx.marksLock.create({ data: { ...b, lockedById: req.auth!.userId } });
      await audit(req, { action: "marks.lock_created", entityType: "MarksLock", entityId: l.id, after: l, reason: b.reason }, tx);
      return l;
    });
    res.status(201).json({ lock });
  }),
);

locksRouter.post(
  "/:id/unlock",
  requirePermission("marks.unlock"),
  asyncHandler(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(5).max(500) }), req.body);
    const lock = await prisma.$transaction(async (tx) => {
      const l = await tx.marksLock.findUnique({ where: { id: req.params.id! } });
      if (!l) throw notFound("Lock not found");
      if (!l.active) throw conflict("Lock is already released");
      const u = await tx.marksLock.update({ where: { id: l.id }, data: { active: false, unlockedAt: new Date(), unlockedById: req.auth!.userId, unlockReason: reason } });
      await audit(req, { action: "marks.lock_released", entityType: "MarksLock", entityId: l.id, before: l, after: u, reason }, tx);
      return u;
    });
    res.json({ lock });
  }),
);

export { hasAssignment };
