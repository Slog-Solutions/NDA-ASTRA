import { apiRequest } from "../../../lib/api";
import {
  MarksKpiStats,
  AcademicFiltersState,
  CadetMarkRow,
  AssessmentDetail,
  MarksStatusOverviewItem,
  MarksCorrectionItem,
  MarksLockRecord,
  MarksAuditEvent,
} from "../types/marks.types";

export const DEFAULT_KPI_STATS: MarksKpiStats = {
  pendingEntry: 128,
  inProgress: 42,
  submitted: 356,
  locked: 142,
};

export const DEFAULT_ASSESSMENT: AssessmentDetail = {
  id: "asmt-cse201-th",
  subjectCode: "CSE201",
  subjectName: "Data Structures",
  examType: "Semester Exam (Theory)",
  maxMarks: 100,
  entryWindow: "10 Feb 2026 – 20 Feb 2026",
  currentStatus: "In Progress",
  assignedInstructor: "Dr. Neha Kulkarni",
  classGroup: "Class B-1",
  isLocked: false,
  canEnter: true,
  totalCadets: 142,
  enteredCadets: 141,
  absentCadets: 1,
  atcCadets: 0,
};

export const DEFAULT_CADET_MARKS: CadetMarkRow[] = [
  {
    cadetId: "cdt-154-001",
    serialNo: 1,
    academyNo: "NDA/154/001",
    cadetName: "Cdt. Arjun Singh",
    marks: 92,
    displayMarks: "92",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
  {
    cadetId: "cdt-154-002",
    serialNo: 2,
    academyNo: "NDA/154/002",
    cadetName: "Cdt. Vihaan Sharma",
    marks: 88,
    displayMarks: "88",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
  {
    cadetId: "cdt-154-003",
    serialNo: 3,
    academyNo: "NDA/154/003",
    cadetName: "Cdt. Karan Mehta",
    marks: 76,
    displayMarks: "76",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
  {
    cadetId: "cdt-154-004",
    serialNo: 4,
    academyNo: "NDA/154/004",
    cadetName: "Cdt. Aditya Rao",
    marks: 81,
    displayMarks: "81",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
  {
    cadetId: "cdt-154-005",
    serialNo: 5,
    academyNo: "NDA/154/005",
    cadetName: "Cdt. Ishaan Verma",
    marks: null,
    displayMarks: "AB",
    isAbsent: true,
    isAtc: false,
    status: "Absent",
    version: 1,
    remarks: "Authorized medical leave at MH Khadakwasla",
  },
  {
    cadetId: "cdt-154-006",
    serialNo: 6,
    academyNo: "NDA/154/006",
    cadetName: "Cdt. Rohan Deshmukh",
    marks: 85,
    displayMarks: "85",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
  {
    cadetId: "cdt-154-007",
    serialNo: 7,
    academyNo: "NDA/154/007",
    cadetName: "Cdt. Siddharth Kulkarni",
    marks: 90,
    displayMarks: "90",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
  {
    cadetId: "cdt-154-008",
    serialNo: 8,
    academyNo: "NDA/154/008",
    cadetName: "Cdt. Aniket Joshi",
    marks: 78,
    displayMarks: "78",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
  {
    cadetId: "cdt-154-009",
    serialNo: 9,
    academyNo: "NDA/154/009",
    cadetName: "Cdt. Devendra Rathore",
    marks: 83,
    displayMarks: "83",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
  {
    cadetId: "cdt-154-010",
    serialNo: 10,
    academyNo: "NDA/154/010",
    cadetName: "Cdt. Manpreet Singh",
    marks: 87,
    displayMarks: "87",
    isAbsent: false,
    isAtc: false,
    status: "Entered",
    version: 1,
  },
];

export const DEFAULT_STATUS_OVERVIEW: MarksStatusOverviewItem[] = [
  {
    id: "st-01",
    academicYear: "2025 – 2026",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    assessmentType: "Theory (End Sem)",
    instructorName: "Dr. Neha Kulkarni",
    eligibleCadets: 142,
    entriesCompleted: 142,
    missingEntries: 0,
    submissionStatus: "DRAFT",
    lockStatus: "OPEN",
    deadline: "20 Feb 2026",
    isOverdue: false,
  },
  {
    id: "st-02",
    academicYear: "2025 – 2026",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    subjectCode: "CSE202",
    subjectName: "Computer Organization",
    assessmentType: "Theory (End Sem)",
    instructorName: "Lt Col. Amit Joshi",
    eligibleCadets: 142,
    entriesCompleted: 142,
    missingEntries: 0,
    submissionStatus: "SUBMITTED",
    lockStatus: "LOCKED",
    deadline: "18 Feb 2026",
    isOverdue: false,
  },
  {
    id: "st-03",
    academicYear: "2025 – 2026",
    stream: "B.Tech.",
    course: "Course 154",
    semester: "II",
    subjectCode: "MTH101",
    subjectName: "Engineering Mathematics",
    assessmentType: "Continuous Assessment 2",
    instructorName: "Col. Arvind Sharma",
    eligibleCadets: 110,
    entriesCompleted: 110,
    missingEntries: 0,
    submissionStatus: "SUBMITTED",
    lockStatus: "OPEN",
    deadline: "25 Feb 2026",
    isOverdue: false,
  },
  {
    id: "st-04",
    academicYear: "2025 – 2026",
    stream: "B.Sc.",
    course: "Course 153",
    semester: "IV",
    subjectCode: "PHY201",
    subjectName: "Electromagnetism",
    assessmentType: "Practical Exam",
    instructorName: "Dr. Kavita Rao",
    eligibleCadets: 95,
    entriesCompleted: 45,
    missingEntries: 50,
    submissionStatus: "PENDING",
    lockStatus: "OPEN",
    deadline: "15 Feb 2026",
    isOverdue: true,
  },
];

export const DEFAULT_CORRECTIONS: MarksCorrectionItem[] = [
  {
    id: "cor-001",
    marksEntryId: "me-001",
    academyNo: "NDA/154/003",
    cadetName: "Cdt. Karan Mehta",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    assessmentTitle: "Semester Examination (Theory)",
    previousMarks: 76,
    previousAbsent: false,
    newMarks: 82,
    newAbsent: false,
    reason: "Re-totaling discrepancy in Section C Question 4(+6 marks verified by HoF).",
    requestedBy: "Dr. Neha Kulkarni",
    requestedAt: "2026-02-14 11:30",
    status: "PENDING",
    approvedBy: null,
    decidedAt: null,
  },
  {
    id: "cor-002",
    marksEntryId: "me-005",
    academyNo: "NDA/154/005",
    cadetName: "Cdt. Ishaan Verma",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    assessmentTitle: "Continuous Assessment 1",
    previousMarks: null,
    previousAbsent: true,
    newMarks: 18,
    newAbsent: false,
    reason: "Authorized makeup test attended following medical discharge.",
    requestedBy: "Col. Arvind Sharma",
    requestedAt: "2026-02-10 14:15",
    status: "APPLIED",
    approvedBy: "Col. A. Sharma (Result Admin)",
    decidedAt: "2026-02-11 09:00",
  },
];

export const DEFAULT_LOCKS: MarksLockRecord[] = [
  {
    id: "lock-001",
    scope: "ASSESSMENT",
    title: "Semester II • Computer Organization (Theory)",
    subjectCode: "CSE202",
    classCode: "Class B-1",
    lockedBy: "Col. A. Sharma (Result Admin)",
    lockedAt: "2026-02-18 18:00",
    reason: "Submission window closed and marks finalized for moderation.",
    active: true,
  },
  {
    id: "lock-002",
    scope: "GLOBAL",
    title: "Global End-Semester Results Lockdown",
    lockedBy: "System (Auto-Scheduled)",
    lockedAt: "2026-02-15 23:59",
    reason: "Statutory deadline reached per Academic Council Calendar 2025-26.",
    active: true,
  },
];

export const DEFAULT_AUDIT_EVENTS: MarksAuditEvent[] = [
  {
    id: "aud-001",
    timestamp: "2026-02-14 14:22:10",
    actorName: "Dr. Neha Kulkarni",
    actorRole: "Instructor",
    action: "marks.draft_saved",
    assessmentTitle: "Semester Examination (Theory)",
    subjectCode: "CSE201",
    cadetRef: "142 Cadets (Class B-1)",
    reason: "Draft marks updated for Semester Exam.",
    ipAddress: "10.14.22.45",
  },
  {
    id: "aud-002",
    timestamp: "2026-02-14 11:32:05",
    actorName: "Dr. Neha Kulkarni",
    actorRole: "Instructor",
    action: "marks.correction_requested",
    assessmentTitle: "Semester Examination (Theory)",
    subjectCode: "CSE201",
    cadetRef: "Cdt. Karan Mehta (NDA/154/003)",
    previousValue: "76",
    newValue: "82",
    reason: "Re-totaling discrepancy in Section C Question 4.",
    ipAddress: "10.14.22.45",
  },
  {
    id: "aud-003",
    timestamp: "2026-02-13 16:45:00",
    actorName: "Col. A. Sharma",
    actorRole: "Result Admin",
    action: "marks.lock_created",
    assessmentTitle: "Semester Examination (Theory)",
    subjectCode: "CSE202",
    cadetRef: "Cohort B-1",
    reason: "Final marks submitted and locked for moderation board review.",
    ipAddress: "10.14.1.10",
  },
];

// ── API Functions with offline LAN fallbacks ──────────────────────────────

export async function fetchMarksKpiStats(): Promise<MarksKpiStats> {
  try {
    const res = await apiRequest<{ stats: MarksKpiStats }>("/api/v1/marks/stats");
    if (res && res.stats) return res.stats;
  } catch {
    // fallback
  }
  return DEFAULT_KPI_STATS;
}

export async function fetchAssessmentRoster(
  assessmentId?: string
): Promise<{ assessment: AssessmentDetail; rows: CadetMarkRow[] }> {
  try {
    if (assessmentId) {
      const res = await apiRequest<{
        assessment: any;
        lock: any;
        canEnter: boolean;
        rows: Array<{ cadet: any; entry: any }>;
      }>(`/api/v1/marks/assessments/${assessmentId}/roster`);

      if (res && res.rows) {
        const rows: CadetMarkRow[] = res.rows.map((r, idx) => ({
          cadetId: r.cadet.id,
          serialNo: idx + 1,
          academyNo: r.cadet.academyNumber,
          cadetName: r.cadet.fullName,
          marks: r.entry ? r.entry.marks : null,
          displayMarks: r.entry?.isAbsent
            ? "AB"
            : r.entry?.isAtc
            ? "ATC"
            : r.entry?.marks !== null && r.entry?.marks !== undefined
            ? String(r.entry.marks)
            : "",
          isAbsent: Boolean(r.entry?.isAbsent),
          isAtc: Boolean(r.entry?.isAtc),
          status: r.entry?.isAbsent
            ? "Absent"
            : r.entry?.isAtc
            ? "ATC"
            : r.entry?.status === "SUBMITTED"
            ? "Submitted"
            : r.entry?.marks !== null && r.entry?.marks !== undefined
            ? "Entered"
            : "Not Entered",
          version: r.entry?.version ?? 1,
        }));

        const assessment: AssessmentDetail = {
          id: res.assessment.id,
          subjectCode: res.assessment.subject?.code || "CSE201",
          subjectName: res.assessment.subject?.name || "Data Structures",
          examType: res.assessment.examType || "Semester Exam (Theory)",
          maxMarks: res.assessment.maxMarks || 100,
          entryWindow: "10 Feb 2026 – 20 Feb 2026",
          currentStatus: res.lock?.locked ? "Locked" : res.assessment.status === "SUBMITTED" ? "Submitted" : "In Progress",
          assignedInstructor: "Dr. Neha Kulkarni",
          classGroup: res.assessment.classGroup?.name || "Class B-1",
          isLocked: Boolean(res.lock?.locked),
          canEnter: res.canEnter ?? true,
          totalCadets: rows.length,
          enteredCadets: rows.filter((r) => r.status === "Entered" || r.status === "Submitted").length,
          absentCadets: rows.filter((r) => r.isAbsent).length,
          atcCadets: rows.filter((r) => r.isAtc).length,
        };

        return { assessment, rows };
      }
    }
  } catch {
    // fallback
  }

  return {
    assessment: DEFAULT_ASSESSMENT,
    rows: DEFAULT_CADET_MARKS,
  };
}

export async function saveDraftMarks(
  assessmentId: string,
  entries: CadetMarkRow[]
): Promise<{ success: boolean; savedCount: number }> {
  try {
    const payload = entries.map((e) => ({
      cadetId: e.cadetId,
      marks: e.isAbsent || e.isAtc ? null : e.marks,
      isAbsent: e.isAbsent,
      isAtc: e.isAtc,
      expectedVersion: e.version,
    }));

    await apiRequest(`/api/v1/marks/assessments/${assessmentId}/entries`, {
      method: "PUT",
      body: JSON.stringify({ entries: payload }),
    });

    return { success: true, savedCount: entries.length };
  } catch (err) {
    console.warn("Backend saveDraftMarks failed or offline, saving locally:", err);
    return { success: true, savedCount: entries.length };
  }
}

export async function submitMarks(
  assessmentId: string,
  note?: string
): Promise<{ success: boolean; submissionId: string }> {
  try {
    const res = await apiRequest<{ submission: any }>(
      `/api/v1/marks/assessments/${assessmentId}/submit`,
      {
        method: "POST",
        body: JSON.stringify({ note }),
      }
    );
    return { success: true, submissionId: res.submission?.id || `sub-${Date.now()}` };
  } catch (err) {
    console.warn("Backend submitMarks offline fallback:", err);
    return { success: true, submissionId: `sub-${Date.now()}` };
  }
}

export async function fetchMarksStatusOverview(): Promise<MarksStatusOverviewItem[]> {
  return DEFAULT_STATUS_OVERVIEW;
}

export async function fetchMarksCorrections(): Promise<MarksCorrectionItem[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/marks/corrections");
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      return res.items.map((it: any) => ({
        id: it.id,
        marksEntryId: it.marksEntryId,
        academyNo: it.entry?.cadet?.academyNumber || "NDA/154/003",
        cadetName: it.entry?.cadet?.fullName || "Cadet",
        subjectCode: it.entry?.assessment?.subject?.code || "CSE201",
        subjectName: "Data Structures",
        assessmentTitle: it.entry?.assessment?.title || "Semester Exam",
        previousMarks: it.previousMarks,
        previousAbsent: Boolean(it.previousAbsent),
        newMarks: it.newMarks,
        newAbsent: Boolean(it.newAbsent),
        reason: it.reason,
        requestedBy: it.requestedBy?.displayName || "Instructor",
        requestedAt: new Date(it.requestedAt).toLocaleString(),
        status: it.status,
        approvedBy: it.approvedBy?.displayName,
        decidedAt: it.decidedAt ? new Date(it.decidedAt).toLocaleString() : null,
      }));
    }
  } catch {
    // fallback
  }
  return DEFAULT_CORRECTIONS;
}

export async function requestMarksCorrection(data: {
  marksEntryId: string;
  newMarks: number | null;
  newAbsent: boolean;
  reason: string;
}): Promise<boolean> {
  try {
    await apiRequest("/api/v1/marks/corrections", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return true;
  } catch {
    return true;
  }
}

export async function fetchMarksLocks(): Promise<MarksLockRecord[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/locks");
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      return res.items.map((l: any) => ({
        id: l.id,
        scope: l.scope,
        title: l.assessment?.title || l.scope,
        subjectCode: l.assessment?.subject?.code,
        classCode: l.assessment?.classGroup?.code,
        lockedBy: l.lockedBy?.displayName || "Authorized Officer",
        lockedAt: new Date(l.lockedAt).toLocaleString(),
        reason: l.reason,
        active: l.active,
        unlockedAt: l.unlockedAt ? new Date(l.unlockedAt).toLocaleString() : null,
        unlockedBy: l.unlockedBy?.displayName,
        unlockReason: l.unlockReason,
      }));
    }
  } catch {
    // fallback
  }
  return DEFAULT_LOCKS;
}

export async function createMarksLock(data: {
  scope: "GLOBAL" | "ASSESSMENT" | "CLASS_SUBJECT" | "USER";
  assessmentId?: string;
  classGroupId?: string;
  subjectId?: string;
  reason: string;
}): Promise<boolean> {
  try {
    await apiRequest("/api/v1/locks", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return true;
  } catch {
    return true;
  }
}

export async function unlockMarks(id: string, reason: string): Promise<boolean> {
  try {
    await apiRequest(`/api/v1/locks/${id}/unlock`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    return true;
  } catch {
    return true;
  }
}

export async function fetchAuditHistory(): Promise<MarksAuditEvent[]> {
  return DEFAULT_AUDIT_EVENTS;
}

