export type ExamAssessmentCategory =
  | "Theory"
  | "Practical"
  | "Cont. Assessment"
  | "Viva Voce";

export type ExamScheduleStatus =
  | "Scheduled"
  | "Ongoing"
  | "Completed"
  | "Cancelled"
  | "Postponed"
  | "Draft";

export interface ExamScheduleItem {
  id: string;
  examCode: string;
  subjectCode: string;
  subjectName: string;
  examType: ExamAssessmentCategory;
  date: string; // ISO date 'YYYY-MM-DD'
  displayDate: string; // '10 Feb 2026'
  day: string; // 'Tue', 'Thu', 'Sat', 'Mon'
  time: string; // '09:00 – 12:00'
  duration: string; // '3 Hours'
  maxMarks: number; // 100, 50, 20
  status: ExamScheduleStatus;
  academicYear: string; // '2025 – 2026'
  stream: string; // 'B.Sc. (Computer Science)'
  course: string; // 'Course 154'
  semester: string; // 'II'
  classGroup?: string; // 'Class B-1'
  venue?: string; // 'Hall 4 / Lab 2'
  facultyOic?: string; // 'Dr. Neha Kulkarni'
  weightage?: number; // 60, 40, 20
}

export interface ExamKpiStats {
  examTypes: number;
  scheduledExams: number;
  ongoingExams: number;
  completedExams: number;
}

export interface ExamTypeItem {
  id: string;
  code: string;
  name: string;
  category: "THEORY" | "PRACTICAL" | "SESSIONAL" | "VIVA";
  description: string;
  linkedAssessmentsCount: number;
  defaultDurationMinutes: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface AssessmentWeightageItem {
  id: string;
  subjectCode: string;
  subjectName: string;
  stream: string;
  course: string;
  semester: string;
  assessments: Array<{
    type: string;
    maxMarks: number;
    weightage: number;
  }>;
  totalWeightage: number;
  policyVersion: string;
  status: "CONFIRMED" | "DRAFT";
}

export interface SubjectMaxMarksItem {
  id: string;
  subjectCode: string;
  subjectName: string;
  stream: string;
  course: string;
  semester: string;
  assessmentType: string;
  maxMarks: number;
  theoryMax?: number;
  practicalMax?: number;
  weightage: number;
  policyVersion: string;
  status: "ACTIVE" | "LOCKED";
}

export interface ExamStatusControlItem {
  id: string;
  examCode: string;
  subjectCode: string;
  subjectName: string;
  course: string;
  classGroup: string;
  scheduledDate: string;
  status: ExamScheduleStatus;
  marksEntryStatus: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "LOCKED";
  cadetCount: number;
  submittedCount: number;
}

export interface ExamFiltersState {
  academicYear: string;
  examType: string;
  stream: string;
  course: string;
  semester: string;
  status: string;
  q: string;
  page: number;
  pageSize: number;
}

export type ExamTabType =
  | "types"
  | "schedules"
  | "schedule"
  | "assessments"
  | "weightage"
  | "max-marks"
  | "status";
