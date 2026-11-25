export type MarksTabType =
  | "entry"
  | "status"
  | "corrections"
  | "locks"
  | "audit";

export interface MarksKpiStats {
  pendingEntry: number;
  inProgress: number;
  submitted: number;
  locked: number;
}

export interface AcademicFiltersState {
  academicYear: string;
  stream: string;
  course: string;
  semester: string;
  examination: string;
  assessment: string;
  subject: string;
}

export type CadetMarkEntryStatus =
  | "Entered"
  | "Absent"
  | "ATC"
  | "Not Entered"
  | "Validation Error"
  | "Submitted"
  | "Locked";

export interface CadetMarkRow {
  cadetId: string;
  /** server id of the saved entry (required to request a correction) */
  entryId?: string;
  serialNo: number;
  academyNo: string;
  cadetName: string;
  marks: number | null;
  displayMarks: string;
  isAbsent: boolean;
  isAtc: boolean;
  status: CadetMarkEntryStatus;
  version?: number;
  remarks?: string;
  hasError?: boolean;
  errorMessage?: string;
  originalMarks?: number | null;
}

export interface AssessmentDetail {
  id: string;
  subjectCode: string;
  subjectName: string;
  examType: string;
  maxMarks: number;
  entryWindow: string;
  currentStatus: "Draft" | "In Progress" | "Submitted" | "Locked";
  assignedInstructor: string;
  classGroup: string;
  isLocked: boolean;
  lockReason?: string;
  canEnter: boolean;
  totalCadets: number;
  enteredCadets: number;
  absentCadets: number;
  atcCadets: number;
}

export interface MarksStatusOverviewItem {
  id: string;
  academicYear: string;
  stream: string;
  course: string;
  semester: string;
  subjectCode: string;
  subjectName: string;
  assessmentType: string;
  instructorName: string;
  eligibleCadets: number;
  entriesCompleted: number;
  missingEntries: number;
  submissionStatus: "PENDING" | "DRAFT" | "SUBMITTED" | "OVERDUE";
  lockStatus: "OPEN" | "LOCKED" | "DEADLINE_PASSED";
  deadline: string;
  isOverdue: boolean;
}

export interface MarksCorrectionItem {
  id: string;
  marksEntryId: string;
  academyNo: string;
  cadetName: string;
  subjectCode: string;
  subjectName: string;
  assessmentTitle: string;
  previousMarks: number | null;
  previousAbsent: boolean;
  newMarks: number | null;
  newAbsent: boolean;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: "PENDING" | "APPLIED" | "REJECTED";
  approvedBy?: string | null;
  decidedAt?: string | null;
  decisionNote?: string | null;
}

export interface MarksLockRecord {
  id: string;
  scope: "GLOBAL" | "ASSESSMENT" | "CLASS_SUBJECT" | "USER";
  title: string;
  subjectCode?: string;
  classCode?: string;
  lockedBy: string;
  lockedAt: string;
  reason: string;
  active: boolean;
  unlockedAt?: string | null;
  unlockedBy?: string | null;
  unlockReason?: string | null;
}

export interface MarksAuditEvent {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  action: string;
  assessmentTitle: string;
  subjectCode: string;
  cadetRef?: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  ipAddress?: string;
}

