import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, forbidden, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { lockStateFor } from "../policies/marks.js";
import { withIst } from "../utils/time.js";

export const marksWorkRouter = Router();
const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));

/**
 * The instructor's work queue: every assessment for the subject+class pairs they are actively assigned to,
 * with progress, deadline and lock state. Built only from the caller's own assignments — no parameter can widen it.
 */
marksWorkRouter.get(
  "/marks-work",
  requirePermission("marks.enter"),
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ openOnly: z.enum(["true", "false"]).default("false") }), req.query);
    if (!req.auth!.facultyId) throw forbidden("Your account is not linked to a faculty record");
    const asg = await prisma.facultySubjectAssignment.findMany({ where: { facultyId: req.auth!.facultyId, endedAt: null }, include: { subject: { select: { code: true, name: true } }, classGroup: { select: { code: true, name: true } } } });
    if (asg.length === 0) return res.json({ assignments: 0, items: [] });
    const assessments = await prisma.assessment.findMany({
      where: { OR: asg.map((a) => ({ subjectId: a.subjectId, classGroupId: a.classGroupId })), status: q.openOnly === "true" ? "OPEN" : { not: "CANCELLED" } },
      include: { subject: { select: { code: true, name: true } }, classGroup: { select: { code: true, name: true } }, examType: { select: { name: true } }, marks: { where: { attempt: 1 }, select: { status: true, marks: true, isAbsent: true, isAtc: true } } },
      orderBy: [{ entryClosesAt: "asc" }, { classGroup: { code: "asc" } }, { subject: { code: "asc" } }],
    });
    const rosterSizes = new Map<string, number>();
    for (const cid of new Set(assessments.map((a) => a.classGroupId))) rosterSizes.set(cid, await prisma.cadetClassAllocation.count({ where: { classGroupId: cid, toDate: null, cadet: { status: "ACTIVE" } } }));
    const items = [];
    for (const a of assessments) {
      const lock = await lockStateFor(a, req.auth!.userId);
      const roster = rosterSizes.get(a.classGroupId) ?? 0;
      const entered = a.marks.filter((m) => m.marks !== null || m.isAbsent || m.isAtc).length;
      const drafts = a.marks.filter((m) => m.status === "DRAFT").length;
      const submitted = a.marks.filter((m) => m.status !== "DRAFT").length;
      const next = lock.locked ? "LOCKED" : submitted > 0 && drafts === 0 && entered >= roster ? "SUBMITTED" : entered >= roster ? "READY_TO_SUBMIT" : a.status === "OPEN" ? "ENTER_MARKS" : "NOT_OPEN";
      items.push(withIst({ assessmentId: a.id, title: a.title, examType: a.examType.name, subject: a.subject, classGroup: a.classGroup, maxMarks: num(a.maxMarks), status: a.status, rosterSize: roster, entered, drafts, submitted, missing: Math.max(0, roster - entered), lock, nextAction: next, entryOpensAt: a.entryOpensAt, entryClosesAt: a.entryClosesAt, autoLockAt: a.autoLockAt }, ["entryOpensAt", "entryClosesAt", "autoLockAt"]));
    }
    res.json({ assignments: asg.length, items });
  }),
);
