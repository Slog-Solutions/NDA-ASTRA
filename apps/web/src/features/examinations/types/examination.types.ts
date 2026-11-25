/** Route segments under /examinations/:tab. "schedule" and "weightage" are legacy aliases kept so old links still resolve. */
export type ExamTabType = "types" | "schedules" | "schedule" | "assessments" | "weightage" | "max-marks" | "status";

export type AssessmentStatus = "PLANNED" | "OPEN" | "CLOSED" | "LOCKED" | "CANCELLED";

/** Mirrors the server's transition table (examinations.ts). The server stays the authority. */
export const ASSESSMENT_TRANSITIONS: Record<AssessmentStatus, AssessmentStatus[]> = {
  PLANNED: ["OPEN", "CANCELLED"], OPEN: ["CLOSED", "CANCELLED"], CLOSED: ["OPEN", "LOCKED"], LOCKED: [], CANCELLED: [],
};

export interface ExamTypeRow { id: string; code: string; name: string; active: boolean }

export interface ScheduleRow {
  id: string;
  title: string;
  examTypeId: string;
  examTypeName: string;
  subjectId: string | null;
  subjectCode: string | null;
  subjectName: string | null;
  classGroupId: string | null;
  classCode: string | null;
  courseId: string | null;
  courseCode: string | null;
  streamId: string | null;
  streamName: string | null;
  semesterId: string | null;
  semesterLabel: string | null;
  academicYearId: string | null;
  academicYearLabel: string | null;
  assessmentId: string | null;
  /** From the linked assessment; null means no assessment is linked (not configured), not zero. */
  maxMarks: number | null;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  notes: string | null;
  published: boolean;
  publishedAt: string | null;
}

export interface AssessmentRow {
  id: string;
  title: string;
  category: string | null;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  classGroupId: string;
  classCode: string;
  courseId: string | null;
  courseCode: string | null;
  streamId: string | null;
  streamName: string | null;
  semesterId: string;
  semesterLabel: string;
  academicYearId: string | null;
  academicYearLabel: string | null;
  examTypeId: string;
  examTypeName: string;
  maxMarks: number;
  weightage: number;
  status: AssessmentStatus;
  version: number;
  entryOpensAt: string | null;
  entryClosesAt: string | null;
  autoLockAt: string | null;
}

export interface Lookups {
  examTypes: ExamTypeRow[];
  streams: { id: string; name: string }[];
  courses: { id: string; code: string; name: string; streamId: string | null }[];
  years: { id: string; label: string }[];
  semesters: { id: string; label: string; academicYearId: string | null }[];
  classes: { id: string; code: string; name: string; active: boolean; courseId: string | null; semesterId: string | null }[];
  subjects: { id: string; code: string; name: string; active: boolean }[];
}

export interface ExamSnapshot extends Lookups {
  schedules: ScheduleRow[];
  assessments: AssessmentRow[];
  /** The server lists at most 500 schedules. */
  schedulesTruncated: boolean;
}
