import type { Assessment } from "@prisma/client";
import { prisma, type Tx } from "../db.js";
import { forbidden, locked } from "../http.js";
import type { AuthContext } from "../types.js";

type Db = Tx | typeof prisma;

/** Is the faculty linked to this user currently assigned to the assessment's subject + class? */
export async function hasAssignment(auth: AuthContext, a: Pick<Assessment, "subjectId" | "classGroupId">, db: Db = prisma) {
  if (!auth.facultyId) return false;
  const n = await db.facultySubjectAssignment.count({
    where: { facultyId: auth.facultyId, subjectId: a.subjectId, classGroupId: a.classGroupId, endedAt: null },
  });
  return n > 0;
}

/** Record-level READ scope. Role permission alone is never enough. */
export async function assertCanReadAssessmentMarks(auth: AuthContext, a: Assessment, db: Db = prisma) {
  if (auth.permissions.has("marks.read_all")) return;
  if (auth.permissions.has("marks.read") && (await hasAssignment(auth, a, db))) return;
  throw forbidden("You are not assigned to this subject and class");
}

export type EntryMode = "INSTRUCTOR" | "ADMIN";

/** Record-level WRITE scope. Returns which path authorised the write. */
export async function assertCanEnterMarks(auth: AuthContext, a: Assessment, db: Db = prisma): Promise<EntryMode> {
  if (auth.permissions.has("marks.enter_admin")) return "ADMIN";
  if (auth.permissions.has("marks.enter") && (await hasAssignment(auth, a, db))) return "INSTRUCTOR";
  throw forbidden("You are not assigned to enter marks for this subject and class");
}

export const authContextOf = (mode: EntryMode) => (mode === "ADMIN" ? "marks.enter_admin" : "marks.enter+assignment");

// ───────────────────────── Lock / write race protection ─────────────────────────
/** Arbitrary constant namespace for the marks-lock advisory lock. */
const LOCK_KEY = 7101;
/**
 * Writers take the SHARED lock (they never block each other); anything that creates or releases a lock takes the
 * EXCLUSIVE lock. So a lock can never be created "between" a writer's lock check and its commit: the creator waits for
 * in-flight writers to finish, and writers that start afterwards see the committed lock.
 */
export const acquireWriteGuard = (tx: Tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(${LOCK_KEY})`;
export const acquireLockAdminGuard = (tx: Tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_KEY})`;

export type LockSource =
  | "NONE" | "GLOBAL" | "ASSESSMENT" | "CLASS_SUBJECT" | "USER" | "ACADEMIC_YEAR" | "COURSE" | "SEMESTER" | "SUBJECT" | "CLASS"
  | "AUTO_DATE" | "ASSESSMENT_STATUS";
export interface LockState {
  locked: boolean;
  reason: string | null;
  source: LockSource;
  lockId: string | null;
}

/** Centralised, backend-only lock evaluation used by every write path. */
export async function lockStateFor(a: Assessment, userId: string, db: Db = prisma, now = new Date()): Promise<LockState> {
  const ctx = await db.assessment.findUnique({
    where: { id: a.id },
    select: { semester: { select: { academicYearId: true } }, classGroup: { select: { courseId: true } } },
  });
  const lock = await db.marksLock.findFirst({
    where: {
      active: true,
      OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: now } }], // scheduled locks bite only from their instant
      AND: [{
        OR: [
          { scope: "GLOBAL" },
          { scope: "ASSESSMENT", assessmentId: a.id },
          { scope: "CLASS_SUBJECT", classGroupId: a.classGroupId, subjectId: a.subjectId },
          { scope: "USER", targetUserId: userId },
          { scope: "SUBJECT", subjectId: a.subjectId },
          { scope: "CLASS", classGroupId: a.classGroupId },
          { scope: "SEMESTER", semesterId: a.semesterId },
          ...(ctx?.semester.academicYearId ? [{ scope: "ACADEMIC_YEAR" as const, academicYearId: ctx.semester.academicYearId }] : []),
          ...(ctx?.classGroup.courseId ? [{ scope: "COURSE" as const, courseId: ctx.classGroup.courseId }] : []),
        ],
      }],
    },
    orderBy: { lockedAt: "desc" },
  });
  if (lock) return { locked: true, reason: lock.reason ?? "Marks are locked", source: lock.scope, lockId: lock.id };
  if (a.autoLockAt && a.autoLockAt <= now) return { locked: true, reason: "Automatic date-based lock has passed", source: "AUTO_DATE", lockId: null };
  if (a.status === "LOCKED") return { locked: true, reason: "Assessment is locked", source: "ASSESSMENT_STATUS", lockId: null };
  return { locked: false, reason: null, source: "NONE", lockId: null };
}

export async function assertNotLocked(a: Assessment, userId: string, db: Db = prisma) {
  const s = await lockStateFor(a, userId, db);
  if (s.locked) throw locked(s.reason ?? "Locked", { source: s.source, lockId: s.lockId });
}
export const lockContextOf = (s: LockState) => (s.locked ? `LOCKED:${s.source}` : "UNLOCKED");

/** Instructors may only write while the assessment window is open. Admin path bypasses the window but not locks. */
export function assertWindowOpen(a: Assessment, mode: EntryMode, now = new Date()) {
  if (mode === "ADMIN") return;
  if (a.status !== "OPEN") throw locked(`Assessment is ${a.status.toLowerCase()}; entry is not open`, { source: "STATUS" });
  if (a.entryOpensAt && a.entryOpensAt > now) throw locked("Marks entry has not opened yet", { source: "WINDOW" });
  if (a.entryClosesAt && a.entryClosesAt < now) throw locked("Marks entry window has closed", { source: "WINDOW" });
}
