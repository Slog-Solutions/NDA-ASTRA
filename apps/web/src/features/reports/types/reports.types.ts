export type ReportCategory =
  | "ACADEMIC"
  | "DEMOGRAPHIC"
  | "PERFORMANCE"
  | "EXCEPTION"
  | string;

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
  needsRun?: boolean;
  needs?: string[];
}

export interface ReportFilterState {
  academicYear: string;
  course: string;
  stream: string;
  semester: string;
  classGroup: string;
  squadron: string;
}

export interface ReportKpiStats {
  availableReports: number;
  generatedThisTerm: number;
  policyBlockedReports: number;
  exportFormatsSupported: number;
}
