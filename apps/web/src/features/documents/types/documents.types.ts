export type DocumentKind =
  | "MARKS_REGISTER"
  | "GRADE_REGISTER"
  | "TABULATION_REGISTER"
  | "ACADEMIC_TRANSCRIPT"
  | "CADET_DOSSIER"
  | "EXAM_ANNEXURE";

export interface DocumentItem {
  id: string;
  kind: DocumentKind;
  documentCode: string;
  title: string;
  description: string;
  targetScope: string;
  version: string;
  lastGenerated: string;
  generatedBy: string;
  fileSize: string;
  isProvisional: boolean;
  provisionalNote?: string;
}
