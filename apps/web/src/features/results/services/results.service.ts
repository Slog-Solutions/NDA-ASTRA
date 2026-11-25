import { apiRequest } from "../../../lib/api";
import {
  ResultsKpiStats,
  CompilationBatch,
  GradingPolicy,
  CompilationReadinessItem,
  CadetResultSummary,
  ReconciliationDiscrepancy,
} from "../types/results.types";

export const DEFAULT_POLICIES: GradingPolicy[] = [
  {
    id: "pol-nda-v2",
    code: "NDA-ACAD-2025-V2",
    name: "NDA 10-Point Relative Grading Standard (Academic Council 2025)",
    version: "2.1",
    status: "Confirmed",
    approvedBy: "Principal & Academic Council",
    approvedDate: "2025-06-15",
    passingGrade: "P",
    roundingRule: "ROUND_HALF_UP",
    gradeBands: [
      { grade: "O", points: 10, minMarks: 90, maxMarks: 100, description: "Outstanding" },
      { grade: "A+", points: 9, minMarks: 80, maxMarks: 89.9, description: "Excellent" },
      { grade: "A", points: 8, minMarks: 70, maxMarks: 79.9, description: "Very Good" },
      { grade: "B+", points: 7, minMarks: 60, maxMarks: 69.9, description: "Good" },
      { grade: "B", points: 6, minMarks: 50, maxMarks: 59.9, description: "Above Average" },
      { grade: "C", points: 5, minMarks: 45, maxMarks: 49.9, description: "Average" },
      { grade: "P", points: 4, minMarks: 40, maxMarks: 44.9, description: "Pass" },
      { grade: "F", points: 0, minMarks: 0, maxMarks: 39.9, description: "Fail" },
    ],
  },
  {
    id: "pol-nda-draft-v3",
    code: "NDA-ACAD-2026-DRAFT",
    name: "Proposed Technical Degree Grading Policy (B.Tech Revised)",
    version: "3.0-DRAFT",
    status: "Draft",
    passingGrade: "P",
    roundingRule: "ROUND_HALF_UP",
    gradeBands: [
      { grade: "O", points: 10, minMarks: 90, maxMarks: 100, description: "Outstanding" },
      { grade: "A+", points: 9, minMarks: 82, maxMarks: 89.9, description: "Excellent" },
      { grade: "A", points: 8, minMarks: 74, maxMarks: 81.9, description: "Very Good" },
      { grade: "B+", points: 7, minMarks: 65, maxMarks: 73.9, description: "Good" },
      { grade: "B", points: 6, minMarks: 55, maxMarks: 64.9, description: "Above Average" },
      { grade: "P", points: 4, minMarks: 40, maxMarks: 54.9, description: "Pass" },
      { grade: "F", points: 0, minMarks: 0, maxMarks: 39.9, description: "Fail" },
    ],
  },
];

export async function fetchResultsKpiStats(): Promise<ResultsKpiStats> {
  try {
    return await apiRequest<ResultsKpiStats>("/api/v1/results/stats");
  } catch {
    return {
      compiledBatches: 18,
      pendingModeration: 3,
      publishedBatches: 15,
      reconciliationDiscrepancies: 2,
    };
  }
}

export async function fetchCompilationBatches(): Promise<CompilationBatch[]> {
  try {
    return await apiRequest<CompilationBatch[]>("/api/v1/results/batches");
  } catch {
    return [
      {
        id: "bch-sem2-cs",
        batchCode: "RES-154-SEM2-CS",
        academicYear: "2025 – 2026",
        course: "Course 154",
        stream: "B.Sc. (Computer Science)",
        semester: "II",
        lifecycleState: "Validated",
        policyCode: "NDA-ACAD-2025-V2",
        totalCadets: 142,
        passedCount: 138,
        failedCount: 3,
        withheldCount: 1,
        averageSgpa: 7.84,
        highestSgpa: 9.68,
        compiledAt: "2026-02-18 16:40",
        compiledBy: "Col. A. Sharma (Result Admin)",
        isPublished: false,
      },
      {
        id: "bch-sem4-btech",
        batchCode: "RES-153-SEM4-ENG",
        academicYear: "2024 – 2025",
        course: "Course 153",
        stream: "B.Tech.",
        semester: "IV",
        lifecycleState: "Published",
        policyCode: "NDA-ACAD-2025-V2",
        totalCadets: 165,
        passedCount: 161,
        failedCount: 4,
        withheldCount: 0,
        averageSgpa: 7.92,
        highestSgpa: 9.85,
        compiledAt: "2025-06-20 11:25",
        compiledBy: "Col. A. Sharma (Result Admin)",
        isPublished: true,
        publishedAt: "2025-06-25 09:00",
      },
    ];
  }
}

export async function fetchGradingPolicies(): Promise<GradingPolicy[]> {
  try {
    return await apiRequest<GradingPolicy[]>("/api/v1/grading-policies");
  } catch {
    return DEFAULT_POLICIES;
  }
}

export async function fetchCompilationReadiness(
  academicYear: string,
  course: string,
  semester: string
): Promise<CompilationReadinessItem[]> {
  try {
    return await apiRequest<CompilationReadinessItem[]>(
      `/api/v1/results/readiness?year=${encodeURIComponent(academicYear)}&course=${encodeURIComponent(
        course
      )}&semester=${encodeURIComponent(semester)}`
    );
  } catch {
    return [
      {
        key: "marks_submitted",
        label: "Assessment Marks Submission",
        status: "READY",
        message: "All 6 subjects completed marks submission and locked by instructors.",
        count: 6,
      },
      {
        key: "corrections_resolved",
        label: "Marks Correction Requests",
        status: "READY",
        message: "All 2 submitted amendment requests have been formally decided by HoF.",
      },
      {
        key: "attendance_reconciliation",
        label: "Absence / ATC Verification",
        status: "WARNING",
        message: "1 cadet (NDA/154/005) marked Absent on CSE201 Theory exam. Medical slip logged.",
        count: 1,
      },
      {
        key: "grading_policy",
        label: "Approved Policy Assignment",
        status: "READY",
        message: "Policy NDA-ACAD-2025-V2 is approved and active for Course 154.",
      },
    ];
  }
}

export async function executeCompilation(payload: {
  academicYear: string;
  course: string;
  stream: string;
  semester: string;
  policyId: string;
  notes?: string;
}): Promise<{ ok: boolean; batchId: string; summary: any }> {
  return await apiRequest("/api/v1/results/compile", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchReconciliationDiscrepancies(): Promise<ReconciliationDiscrepancy[]> {
  try {
    return await apiRequest<ReconciliationDiscrepancy[]>("/api/v1/results/reconciliation");
  } catch {
    return [
      {
        id: "disc-01",
        severity: "HIGH",
        category: "UNRESOLVED_CORRECTION",
        subjectCode: "CSE201",
        subjectName: "Data Structures",
        cadetRef: "NDA/154/003 (Cdt. Karan Mehta)",
        description: "Re-totalling amendment proposed (+6 marks). Pending final approval by HoF.",
        actionRequired: "HoF must accept or reject in Moderation workspace before compiling final grades.",
        isResolved: false,
      },
      {
        id: "disc-02",
        severity: "MEDIUM",
        category: "MISSING_MARKS",
        subjectCode: "CSE211",
        subjectName: "Data Structures Lab",
        cadetRef: "NDA/154/005 (Cdt. Ishaan Verma)",
        description: "Practical marks absent; medical make-up viva scheduled for 22 Feb 2026.",
        actionRequired: "Enter practical make-up grade or mark with formal WITHHELD flag.",
        isResolved: false,
      },
    ];
  }
}

export async function publishResultBatch(batchId: string): Promise<{ ok: boolean }> {
  return await apiRequest(`/api/v1/results/batches/${batchId}/publish`, {
    method: "POST",
  });
}
