export type ResultLifecycleState =
  | "Draft"
  | "Submitted"
  | "Validated"
  | "Preliminary"
  | "Under Review"
  | "Moderated"
  | "Approved"
  | "Published";

export type ResultsTabType =
  | "overview"
  | "compile"
  | "policies"
  | "reconciliation"
  | "publication"
  | "history";

export interface ResultsKpiStats {
  compiledBatches: number;
  pendingModeration: number;
  publishedBatches: number;
  reconciliationDiscrepancies: number;
}

export interface AcademicScopeSelection {
  academicYear: string;
  course: string;
  stream: string;
  semester: string;
  classGroup: string;
  examType: string;
}

export interface GradingPolicy {
  id: string;
  code: string;
  name: string;
  version: string;
  status: "Draft" | "Confirmed" | "Retired";
  approvedBy?: string;
  approvedDate?: string;
  gradeBands: {
    grade: string;
    points: number;
    minMarks: number;
    maxMarks: number;
    description: string;
  }[];
  passingGrade: string;
  roundingRule: "ROUND_HALF_UP" | "FLOOR" | "CEIL";
}

export interface CompilationReadinessItem {
  key: string;
  label: string;
  status: "READY" | "WARNING" | "BLOCKED" | "NOT_CHECKED";
  message: string;
  count?: number;
}

export interface CompilationBatch {
  id: string;
  batchCode: string;
  academicYear: string;
  course: string;
  stream: string;
  semester: string;
  lifecycleState: ResultLifecycleState;
  policyCode: string;
  totalCadets: number | null;
  passedCount: number | null;
  failedCount: number | null;
  withheldCount: number | null;
  averageSgpa: number | null;
  highestSgpa: number | null;
  compiledAt: string;
  compiledBy: string;
  isPublished: boolean;
  publishedAt?: string;
  /** Raw backend run state (COMPILED, UNDER_REVIEW, APPROVED, PUBLISHED …) — drives which lifecycle action is offered. */
  rawState: string;
  startedById?: string | null;
  scope?: { classCode: string | null; courseId: string | null; course: string | null; streamId: string | null; stream: string | null; semesterId: string | null; semester: string | null; academicYearId: string | null; academicYear: string | null };
  policyLabel?: string | null;
  chainPosition?: string;
  version?: number;
}

export interface CadetResultSummary {
  cadetId: string;
  academyNo: string;
  cadetName: string;
  squadron: string;
  totalCredits: number;
  earnedCredits: number;
  sgpa: number;
  cgpa: number;
  resultStatus: "PASS" | "FAIL" | "WITHHELD" | "RELEGATED";
  withheldReason?: string;
  subjects: {
    subjectCode: string;
    subjectName: string;
    credits: number;
    totalMarks: number;
    grade: string;
    gradePoints: number;
  }[];
}

export interface ReconciliationDiscrepancy {
  id: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  category:
    | "MISSING_MARKS"
    | "INVALID_MARKS"
    | "UNSUBMITTED_ASSESSMENT"
    | "UNRESOLVED_CORRECTION"
    | "CURRICULUM_GAP"
    | "CREDIT_MISMATCH";
  subjectCode: string;
  subjectName: string;
  cadetRef?: string;
  description: string;
  actionRequired: string;
  isResolved: boolean;
}
