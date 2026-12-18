export type ModerationDecision = "PENDING" | "APPROVED" | "RETURNED" | "REJECTED";

export interface ModerationRequest {
  id: string;
  referenceNo: string;
  course: string;
  semester: string;
  stream: string;
  subjectCode: string;
  subjectName: string;
  cadetId: string;
  cadetAcademyNo: string;
  cadetName: string;
  originalMarks: number | null;
  proposedMarks: number | null;
  marksDelta: number;
  reasonCategory: "RE_TOTALING" | "UNASSESSED_SECTION" | "MEDICAL_MAKEUP" | "BOARD_MODERATION";
  justification: string;
  requestedBy: string;
  requestedById?: string;
  requestedAt: string;
  advisoryNotes?: string;
  status: ModerationDecision;
  decisionBy?: string;
  decisionAt?: string;
  decisionRemarks?: string;
}

export interface ModerationKpiStats {
  pendingReview: number;
  approvedCount: number;
  returnedCount: number;
  rejectedCount: number;
}
