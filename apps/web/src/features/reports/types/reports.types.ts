export type ReportCategory =
  | "ACADEMIC_PERFORMANCE"
  | "CADET_PERFORMANCE"
  | "SUBJECT_PERFORMANCE"
  | "SQUADRON_PERFORMANCE"
  | "COURSE_PERFORMANCE"
  | "SEMESTER_PERFORMANCE"
  | "MERIT_LISTS"
  | "ABSENTEE_RECORDS"
  | "FAILURE_REPORTS"
  | "LOW_CGPA"
  | "WITHHELD_RESULTS"
  | "SUBMISSION_COMPLETENESS"
  | "RECONCILIATION"
  | "ACADEMIC_HISTORY";

export type ExportFormat = "PDF" | "EXCEL" | "WORD" | "HTML" | "CSV";

export interface ReportDefinition {
  id: string;
  category: ReportCategory;
  code: string;
  title: string;
  description: string;
  supportedFormats: ExportFormat[];
  isPolicyBlocked?: boolean;
  blockedReason?: string;
}

export interface ReportFilterState {
  academicYear: string;
  course: string;
  stream: string;
  semester: string;
  squadron: string;
}

export interface ReportKpiStats {
  availableReports: number;
  generatedThisTerm: number;
  policyBlockedReports: number;
  exportFormatsSupported: number;
}
