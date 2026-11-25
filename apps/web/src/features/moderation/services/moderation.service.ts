import { apiRequest } from "../../../lib/api";
import { ModerationRequest, ModerationKpiStats } from "../types/moderation.types";

export const DEFAULT_MODERATION_REQUESTS: ModerationRequest[] = [
  {
    id: "mod-req-001",
    referenceNo: "MOD/154/SEM2/001",
    course: "Course 154",
    semester: "II",
    stream: "B.Sc. (Computer Science)",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    cadetId: "cdt-154-003",
    cadetAcademyNo: "NDA/154/003",
    cadetName: "Cdt. Karan Mehta",
    originalMarks: 76,
    proposedMarks: 82,
    marksDelta: 6,
    reasonCategory: "RE_TOTALING",
    justification: "Re-totalling discrepancy in Section C Question 4 (+6 marks verified by internal scrutiny committee).",
    requestedBy: "Dr. Neha Kulkarni (Instructor)",
    requestedAt: "2026-02-14 11:30",
    advisoryNotes: "Original answer script re-checked in presence of Head of Faculty.",
    status: "PENDING",
  },
  {
    id: "mod-req-002",
    referenceNo: "MOD/154/SEM2/002",
    course: "Course 154",
    semester: "II",
    stream: "B.Sc. (Computer Science)",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    cadetId: "cdt-154-005",
    cadetAcademyNo: "NDA/154/005",
    cadetName: "Cdt. Ishaan Verma",
    originalMarks: null,
    proposedMarks: 18,
    marksDelta: 18,
    reasonCategory: "MEDICAL_MAKEUP",
    justification: "Cadet was admitted to Military Hospital during original CA-1 exam. Make-up assessment conducted as authorized by DCCI.",
    requestedBy: "Col. Arvind Sharma (HoF)",
    requestedAt: "2026-02-10 14:15",
    status: "APPROVED",
    decisionBy: "Col. A. Sharma (Result Admin)",
    decisionAt: "2026-02-11 09:30",
    decisionRemarks: "Sanctioned under NDA Standing Order 42(c).",
  },
];

export async function fetchModerationRequests(): Promise<ModerationRequest[]> {
  try {
    return await apiRequest<ModerationRequest[]>("/api/v1/moderation/requests");
  } catch {
    return DEFAULT_MODERATION_REQUESTS;
  }
}

export async function fetchModerationKpiStats(): Promise<ModerationKpiStats> {
  try {
    return await apiRequest<ModerationKpiStats>("/api/v1/moderation/stats");
  } catch {
    return {
      pendingReview: 1,
      approvedCount: 1,
      returnedCount: 0,
      rejectedCount: 0,
    };
  }
}

export async function decideModerationRequest(payload: {
  requestId: string;
  decision: "APPROVED" | "RETURNED" | "REJECTED";
  remarks: string;
}): Promise<{ ok: boolean }> {
  return await apiRequest(`/api/v1/moderation/requests/${payload.requestId}/decide`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
