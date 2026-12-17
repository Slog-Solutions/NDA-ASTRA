/** Route segments under /marks/:tab. "submissions" is the sidebar's path for the Entry Status tab. */
export type MarksTabType = "entry" | "status" | "submissions" | "corrections" | "locks" | "audit";

export interface AssessmentLite {
  id: string;
  title: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  classGroupId: string;
  classCode: string;
  className: string;
  examTypeId: string;
  examTypeName: string;
  semesterId: string;
  maxMarks: number;
  status: string;
  entryOpensAt: string | null;
  entryClosesAt: string | null;
  autoLockAt: string | null;
  /** Resolved from the masters; null when the masters are not readable by this user. */
  courseId: string | null;
  courseCode: string | null;
  streamId: string | null;
  streamName: string | null;
  academicYearId: string | null;
  semesterLabel: string | null;
  scheduleStartsAt: string | null;
  scheduleEndsAt: string | null;
  marksCount: number;
}

export interface MarksLookups {
  years: { id: string; label: string; isCurrent?: boolean }[];
  streams: { id: string; name: string }[];
  courses: { id: string; code: string; name: string; streamId: string | null }[];
  semesters: { id: string; label: string; academicYearId: string | null }[];
  classes: { id: string; code: string; name: string; courseId: string | null }[];
  subjects: { id: string; code: string; name: string }[];
  /** false when the academic masters could not be read: context filters then fall back to what the assessments themselves carry. */
  mastersLoaded: boolean;
}

export interface MarksSnapshot extends MarksLookups {
  assessments: AssessmentLite[];
}

export interface EntryRecord {
  id: string;
  marks: number | null;
  isAbsent: boolean;
  isAtc: boolean;
  status: "DRAFT" | "SUBMITTED" | "LOCKED" | string;
  version: number;
}
export interface RosterRow { cadetId: string; academyNumber: string; fullName: string; entry: EntryRecord | null }

export interface LockState { locked: boolean; reason: string | null; source?: string }
export interface Roster {
  assessment: {
    id: string; title: string; maxMarks: number; status: string; version: number;
    subject: { code: string; name: string }; classGroup: { code: string; name: string }; examType: string;
    entryClosesAt: string | null; autoLockAt: string | null;
  };
  lock: LockState;
  canEnter: boolean;
  rows: RosterRow[];
}

export interface EntryStatus {
  assessmentId: string;
  rosterSize: number;
  entered: number;
  missing: { cadetId: string; academyNumber: string; fullName: string }[];
  drafts: number;
  submitted: number;
  locked: number;
  absent: number;
  atc: number;
  unresolvedAbsentees: number;
  complete: boolean;
  submittedAt: string | null;
  lock: LockState;
}

export interface StatusRow { assessment: AssessmentLite; status: EntryStatus | null; error: string | null }

export interface CorrectionRow {
  id: string; status: string; reason: string; decisionNote: string | null;
  previousMarks: number | null; previousAbsent: boolean; newMarks: number | null; newAbsent: boolean;
  requestedAt: string; decidedAt: string | null; requestedById: string; approvedById: string | null;
  cadetName: string; academyNumber: string; subjectCode: string; assessmentTitle: string;
  requestedBy: string; approvedBy: string | null;
}

export interface LockRow {
  id: string; scope: string; active: boolean; reason: string | null; approvalRef: string | null;
  lockedAt: string; effectiveFrom: string | null; unlockedAt: string | null; unlockReason: string | null; unlockApprovalRef: string | null;
  lockedBy: string; target: string;
}

export interface AuditRow {
  id: string; at: string; seq: number; action: string; cadetId: string | null;
  previousMarks: number | null; newMarks: number | null; previousFlags: string | null; newFlags: string | null;
  actorUsername: string | null; actorRoles: string | null; authContext: string | null; lockContext: string | null;
  reason: string | null; approvalRef: string | null;
}
