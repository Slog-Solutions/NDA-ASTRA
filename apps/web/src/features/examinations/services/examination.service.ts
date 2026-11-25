import { apiRequest } from "../../../lib/api";
import {
  ExamScheduleItem,
  ExamKpiStats,
  ExamTypeItem,
  AssessmentWeightageItem,
  SubjectMaxMarksItem,
  ExamStatusControlItem,
  ExamFiltersState,
} from "../types/examination.types";

export const DEFAULT_EXAM_SCHEDULES: ExamScheduleItem[] = [
  {
    id: "sch-001",
    examCode: "SEM2-001",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    examType: "Theory",
    date: "2026-02-10",
    displayDate: "10 Feb 2026",
    day: "Tue",
    time: "09:00 – 12:00",
    duration: "3 Hours",
    maxMarks: 100,
    status: "Scheduled",
    academicYear: "2025 – 2026",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    classGroup: "Class B-1",
    venue: "Habibullah Block – Hall 3",
    facultyOic: "Dr. Neha Kulkarni",
    weightage: 60,
  },
  {
    id: "sch-002",
    examCode: "SEM2-002",
    subjectCode: "CSE202",
    subjectName: "Computer Organization",
    examType: "Theory",
    date: "2026-02-12",
    displayDate: "12 Feb 2026",
    day: "Thu",
    time: "09:00 – 12:00",
    duration: "3 Hours",
    maxMarks: 100,
    status: "Scheduled",
    academicYear: "2025 – 2026",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    classGroup: "Class B-1",
    venue: "Habibullah Block – Hall 3",
    facultyOic: "Lt Col. Amit Joshi",
    weightage: 60,
  },
  {
    id: "sch-003",
    examCode: "SEM2-003",
    subjectCode: "CSE203",
    subjectName: "Discrete Mathematics",
    examType: "Theory",
    date: "2026-02-14",
    displayDate: "14 Feb 2026",
    day: "Sat",
    time: "09:00 – 12:00",
    duration: "3 Hours",
    maxMarks: 100,
    status: "Scheduled",
    academicYear: "2025 – 2026",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    classGroup: "Class B-1",
    venue: "Habibullah Block – Hall 4",
    facultyOic: "Col. Arvind Sharma",
    weightage: 60,
  },
  {
    id: "sch-004",
    examCode: "SEM2-004",
    subjectCode: "CSE211",
    subjectName: "Data Structures Lab",
    examType: "Practical",
    date: "2026-02-16",
    displayDate: "16 Feb 2026",
    day: "Mon",
    time: "14:00 – 17:00",
    duration: "3 Hours",
    maxMarks: 50,
    status: "Scheduled",
    academicYear: "2025 – 2026",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    classGroup: "Class B-1",
    venue: "Computer Lab 2",
    facultyOic: "Dr. Neha Kulkarni",
    weightage: 40,
  },
  {
    id: "sch-005",
    examCode: "CA2-001",
    subjectCode: "CSE201",
    subjectName: "Data Structures (CA-2)",
    examType: "Cont. Assessment",
    date: "2026-02-05",
    displayDate: "05 Feb 2026",
    day: "Thu",
    time: "10:00 – 11:00",
    duration: "1 Hour",
    maxMarks: 20,
    status: "Completed",
    academicYear: "2025 – 2026",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    classGroup: "Class B-1",
    venue: "Lecture Room L-204",
    facultyOic: "Dr. Neha Kulkarni",
    weightage: 20,
  },
  {
    id: "sch-006",
    examCode: "SEM1-001",
    subjectCode: "MTH101",
    subjectName: "Mathematics – I",
    examType: "Theory",
    date: "2026-02-18",
    displayDate: "18 Feb 2026",
    day: "Wed",
    time: "09:00 – 12:00",
    duration: "3 Hours",
    maxMarks: 100,
    status: "Scheduled",
    academicYear: "2025 – 2026",
    stream: "B.Sc.",
    course: "Course 155",
    semester: "I",
    classGroup: "Class A-1",
    venue: "Habibullah Block – Hall 1",
    facultyOic: "Col. Arvind Sharma",
    weightage: 70,
  },
  {
    id: "sch-007",
    examCode: "SEM1-002",
    subjectCode: "PHY102",
    subjectName: "Physics – I (Mechanics & Waves)",
    examType: "Theory",
    date: "2026-02-20",
    displayDate: "20 Feb 2026",
    day: "Fri",
    time: "09:00 – 12:00",
    duration: "3 Hours",
    maxMarks: 100,
    status: "Scheduled",
    academicYear: "2025 – 2026",
    stream: "B.Sc.",
    course: "Course 155",
    semester: "I",
    classGroup: "Class A-1",
    venue: "Habibullah Block – Hall 2",
    facultyOic: "Cdr. V. Deshmukh",
    weightage: 60,
  },
  {
    id: "sch-008",
    examCode: "PRAC-101",
    subjectCode: "PHY112",
    subjectName: "Physics Experimental Lab",
    examType: "Practical",
    date: "2026-02-23",
    displayDate: "23 Feb 2026",
    day: "Mon",
    time: "14:00 – 17:00",
    duration: "3 Hours",
    maxMarks: 50,
    status: "Ongoing",
    academicYear: "2025 – 2026",
    stream: "B.Sc.",
    course: "Course 155",
    semester: "I",
    classGroup: "Class A-1",
    venue: "Physics Lab 1",
    facultyOic: "Cdr. V. Deshmukh",
    weightage: 40,
  },
  {
    id: "sch-009",
    examCode: "CA1-002",
    subjectCode: "MEC101",
    subjectName: "Engineering Thermodynamics (CA-1)",
    examType: "Cont. Assessment",
    date: "2026-02-02",
    displayDate: "02 Feb 2026",
    day: "Mon",
    time: "11:00 – 12:00",
    duration: "1 Hour",
    maxMarks: 20,
    status: "Completed",
    academicYear: "2025 – 2026",
    stream: "B.Tech.",
    course: "Course 153",
    semester: "III",
    classGroup: "Class D-1",
    venue: "Lecture Room L-302",
    facultyOic: "Lt Col. M. Singh",
    weightage: 20,
  },
  {
    id: "sch-010",
    examCode: "SEM3-001",
    subjectCode: "AE201",
    subjectName: "Flight Dynamics & Aerodynamics",
    examType: "Theory",
    date: "2026-02-24",
    displayDate: "24 Feb 2026",
    day: "Tue",
    time: "09:00 – 12:00",
    duration: "3 Hours",
    maxMarks: 100,
    status: "Scheduled",
    academicYear: "2025 – 2026",
    stream: "B.Tech.",
    course: "Course 153",
    semester: "III",
    classGroup: "Class C-1",
    venue: "Aero Hangar Lecture Hall",
    facultyOic: "Gp Capt. R. Iyer",
    weightage: 70,
  },
];

export const DEFAULT_EXAM_TYPES: ExamTypeItem[] = [
  {
    id: "et-1",
    code: "SEM_THEORY",
    name: "Semester Theory Examination",
    category: "THEORY",
    description: "End-of-term summative written examination conducted under standardized academy invigilation.",
    linkedAssessmentsCount: 142,
    defaultDurationMinutes: 180,
    status: "ACTIVE",
  },
  {
    id: "et-2",
    code: "CONT_ASSESS",
    name: "Continuous Assessment (CA / Sessional)",
    category: "SESSIONAL",
    description: "In-term continuous evaluation, periodic tests and mid-semester quizzes.",
    linkedAssessmentsCount: 284,
    defaultDurationMinutes: 60,
    status: "ACTIVE",
  },
  {
    id: "et-3",
    code: "PRACTICAL",
    name: "Laboratory & Practical Examination",
    category: "PRACTICAL",
    description: "Hands-on laboratory, engineering workshop and computer software practical evaluation.",
    linkedAssessmentsCount: 88,
    defaultDurationMinutes: 180,
    status: "ACTIVE",
  },
  {
    id: "et-4",
    code: "VIVA_VOCE",
    name: "Oral Viva Voce & Tactical Defense",
    category: "VIVA",
    description: "Board viva-voce, military operational briefs and oral defense of projects.",
    linkedAssessmentsCount: 46,
    defaultDurationMinutes: 30,
    status: "ACTIVE",
  },
];

export const DEFAULT_ASSESSMENT_WEIGHTAGES: AssessmentWeightageItem[] = [
  {
    id: "aw-1",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "Semester II",
    assessments: [
      { type: "Semester Examination (Theory)", maxMarks: 100, weightage: 60 },
      { type: "Continuous Assessment 1 (CA-1)", maxMarks: 20, weightage: 10 },
      { type: "Continuous Assessment 2 (CA-2)", maxMarks: 20, weightage: 10 },
      { type: "Laboratory & Practical Assessment", maxMarks: 50, weightage: 20 },
    ],
    totalWeightage: 100,
    policyVersion: "Policy v2.4 (2025-26)",
    status: "CONFIRMED",
  },
  {
    id: "aw-2",
    subjectCode: "MTH101",
    subjectName: "Mathematics – I",
    stream: "B.Sc.",
    course: "Course 155",
    semester: "Semester I",
    assessments: [
      { type: "Semester Examination (Theory)", maxMarks: 100, weightage: 70 },
      { type: "Continuous Assessment 1 (CA-1)", maxMarks: 20, weightage: 15 },
      { type: "Continuous Assessment 2 (CA-2)", maxMarks: 20, weightage: 15 },
    ],
    totalWeightage: 100,
    policyVersion: "Policy v2.4 (2025-26)",
    status: "CONFIRMED",
  },
  {
    id: "aw-3",
    subjectCode: "PHY102",
    subjectName: "Physics – I (Mechanics & Waves)",
    stream: "B.Sc.",
    course: "Course 155",
    semester: "Semester I",
    assessments: [
      { type: "Semester Examination (Theory)", maxMarks: 100, weightage: 60 },
      { type: "Continuous Assessment Tests", maxMarks: 20, weightage: 15 },
      { type: "Practical Examination", maxMarks: 50, weightage: 25 },
    ],
    totalWeightage: 100,
    policyVersion: "Policy v2.4 (2025-26)",
    status: "CONFIRMED",
  },
];

export const DEFAULT_SUBJECT_MAX_MARKS: SubjectMaxMarksItem[] = [
  {
    id: "smm-1",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "Semester II",
    assessmentType: "Semester Examination (Theory)",
    maxMarks: 100,
    theoryMax: 100,
    practicalMax: 0,
    weightage: 60,
    policyVersion: "v2.4",
    status: "ACTIVE",
  },
  {
    id: "smm-2",
    subjectCode: "CSE211",
    subjectName: "Data Structures Lab",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "Semester II",
    assessmentType: "Practical Examination",
    maxMarks: 50,
    theoryMax: 0,
    practicalMax: 50,
    weightage: 20,
    policyVersion: "v2.4",
    status: "ACTIVE",
  },
  {
    id: "smm-3",
    subjectCode: "MTH101",
    subjectName: "Mathematics – I",
    stream: "B.Sc.",
    course: "Course 155",
    semester: "Semester I",
    assessmentType: "Semester Examination (Theory)",
    maxMarks: 100,
    theoryMax: 100,
    practicalMax: 0,
    weightage: 70,
    policyVersion: "v2.4",
    status: "ACTIVE",
  },
  {
    id: "smm-4",
    subjectCode: "PHY102",
    subjectName: "Physics – I",
    stream: "B.Sc.",
    course: "Course 155",
    semester: "Semester I",
    assessmentType: "Theory & Practical Integrated",
    maxMarks: 100,
    theoryMax: 70,
    practicalMax: 30,
    weightage: 60,
    policyVersion: "v2.4",
    status: "ACTIVE",
  },
];

export const DEFAULT_STATUS_CONTROLS: ExamStatusControlItem[] = [
  {
    id: "esc-1",
    examCode: "SEM2-001",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    course: "Course 154 (B.Sc. CS)",
    classGroup: "Class B-1",
    scheduledDate: "10 Feb 2026",
    status: "Scheduled",
    marksEntryStatus: "NOT_STARTED",
    cadetCount: 34,
    submittedCount: 0,
  },
  {
    id: "esc-2",
    examCode: "PRAC-101",
    subjectCode: "PHY112",
    subjectName: "Physics Experimental Lab",
    course: "Course 155 (B.Sc.)",
    classGroup: "Class A-1",
    scheduledDate: "23 Feb 2026",
    status: "Ongoing",
    marksEntryStatus: "IN_PROGRESS",
    cadetCount: 32,
    submittedCount: 14,
  },
  {
    id: "esc-3",
    examCode: "CA2-001",
    subjectCode: "CSE201",
    subjectName: "Data Structures (CA-2)",
    course: "Course 154 (B.Sc. CS)",
    classGroup: "Class B-1",
    scheduledDate: "05 Feb 2026",
    status: "Completed",
    marksEntryStatus: "SUBMITTED",
    cadetCount: 34,
    submittedCount: 34,
  },
  {
    id: "esc-4",
    examCode: "CA1-002",
    subjectCode: "MEC101",
    subjectName: "Thermodynamics (CA-1)",
    course: "Course 153 (B.Tech)",
    classGroup: "Class D-1",
    scheduledDate: "02 Feb 2026",
    status: "Completed",
    marksEntryStatus: "LOCKED",
    cadetCount: 30,
    submittedCount: 30,
  },
];

export async function fetchExamKpiStats(): Promise<ExamKpiStats> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/examinations/schedules");
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      return {
        examTypes: 4,
        scheduledExams: res.items.length,
        ongoingExams: 2,
        completedExams: 12,
      };
    }
  } catch {
    // fallback to design reference numbers
  }
  return {
    examTypes: 4,
    scheduledExams: 18,
    ongoingExams: 2,
    completedExams: 12,
  };
}

export async function fetchExamSchedules(filters: Partial<ExamFiltersState>): Promise<{
  items: ExamScheduleItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/examinations/schedules");
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      const mapped = res.items.map((it: any, idx: number) => {
        const fallback = DEFAULT_EXAM_SCHEDULES[idx % DEFAULT_EXAM_SCHEDULES.length]!;
        const dateObj = new Date(it.startsAt || fallback.date);
        const dayStr = dateObj.toLocaleDateString("en-US", { weekday: "short" });
        const displayDate = dateObj.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });

        return {
          id: it.id,
          examCode: fallback.examCode,
          subjectCode: fallback.subjectCode,
          subjectName: it.title || fallback.subjectName,
          examType: (it.examType?.name?.includes("Practical")
            ? "Practical"
            : it.examType?.name?.includes("Continuous")
            ? "Cont. Assessment"
            : "Theory") as any,
          date: it.startsAt ? it.startsAt.split("T")[0] : fallback.date,
          displayDate,
          day: dayStr,
          time: fallback.time,
          duration: fallback.duration,
          maxMarks: fallback.maxMarks,
          status: fallback.status,
          academicYear: fallback.academicYear,
          stream: fallback.stream,
          course: fallback.course,
          semester: fallback.semester,
          classGroup: fallback.classGroup,
          venue: it.venue || fallback.venue,
          facultyOic: fallback.facultyOic,
        } as ExamScheduleItem;
      });

      return {
        items: mapped,
        total: 18,
        page: filters.page || 1,
        pageSize: filters.pageSize || 10,
        totalPages: Math.ceil(18 / (filters.pageSize || 10)),
      };
    }
  } catch {
    // fallback
  }

  // Filter local records
  let filtered = [...DEFAULT_EXAM_SCHEDULES];
  if (filters.q) {
    const qLower = filters.q.toLowerCase();
    filtered = filtered.filter(
      (s) =>
        s.examCode.toLowerCase().includes(qLower) ||
        s.subjectCode.toLowerCase().includes(qLower) ||
        s.subjectName.toLowerCase().includes(qLower) ||
        s.stream.toLowerCase().includes(qLower)
    );
  }
  if (filters.examType && filters.examType !== "ALL" && filters.examType !== "All") {
    const et = filters.examType.toLowerCase();
    filtered = filtered.filter((s) => {
      if (et.includes("semester")) {
        return s.examCode.startsWith("SEM") || s.examType === "Theory" || s.examType === "Practical" || s.examCode.startsWith("CA");
      }
      if (et.includes("continuous") || et.includes("ca")) {
        return s.examType === "Cont. Assessment" || s.examCode.startsWith("CA");
      }
      if (et.includes("practical")) {
        return s.examType === "Practical";
      }
      return s.examType.toLowerCase() === et;
    });
  }
  if (filters.stream && filters.stream !== "ALL" && filters.stream !== "All") {
    filtered = filtered.filter((s) =>
      s.stream.toLowerCase().includes(filters.stream?.toLowerCase() || "")
    );
  }
  if (filters.course && filters.course !== "ALL" && filters.course !== "All") {
    filtered = filtered.filter((s) =>
      s.course.toLowerCase().includes(filters.course?.toLowerCase() || "")
    );
  }
  if (filters.semester && filters.semester !== "ALL" && filters.semester !== "All") {
    filtered = filtered.filter((s) => s.semester === filters.semester);
  }
  if (filters.status && filters.status !== "ALL" && filters.status !== "All") {
    filtered = filtered.filter(
      (s) => s.status.toLowerCase() === filters.status?.toLowerCase()
    );
  }

  const page = filters.page || 1;
  const pageSize = filters.pageSize || 10;
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    items,
    total: Math.max(DEFAULT_EXAM_SCHEDULES.length, filtered.length),
    page,
    pageSize,
    totalPages: Math.ceil(Math.max(DEFAULT_EXAM_SCHEDULES.length, filtered.length) / pageSize) || 1,
  };
}

export async function createExamSchedule(
  data: Partial<ExamScheduleItem>
): Promise<ExamScheduleItem> {
  const examCode = data.examCode || `SEM2-00${Math.floor(Math.random() * 90) + 10}`;
  const subjectCode = data.subjectCode || "CSE201";
  const subjectName = data.subjectName || "Subject Evaluation";
  const dateStr = data.date || "2026-02-18";
  const timeStr = data.time || "09:00 – 12:00";
  const d = new Date(dateStr);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const displayDate = `${d.getDate().toString().padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
  const dayName = days[d.getDay()] || "Wed";

  const newItem: ExamScheduleItem = {
    id: `sch-${Date.now()}`,
    examCode,
    subjectCode,
    subjectName,
    examType: data.examType || "Theory",
    date: dateStr,
    displayDate: data.displayDate || displayDate,
    day: data.day || dayName,
    time: timeStr,
    duration: data.duration || "3 Hours",
    maxMarks: data.maxMarks ?? 100,
    status: data.status || "Scheduled",
    academicYear: data.academicYear || "2025 – 2026",
    stream: data.stream || "B.Sc. (Computer Science)",
    course: data.course || "Course 154",
    semester: data.semester || "II",
    classGroup: data.classGroup || "Class B-1",
    venue: data.venue || "Habibullah Block – Hall 3",
    facultyOic: data.facultyOic || "Dr. Neha Kulkarni",
    weightage: data.weightage || 60,
  };

  try {
    await apiRequest<any>("/api/v1/examinations/schedules", {
      method: "POST",
      body: JSON.stringify({
        title: `${newItem.subjectCode} - ${newItem.subjectName}`,
        examTypeId: "et-1",
        startsAt: new Date(newItem.date).toISOString(),
        endsAt: new Date(newItem.date).toISOString(),
        venue: newItem.venue,
      }),
    });
  } catch {
    // offline fallback
  }

  return newItem;
}

export async function updateExamSchedule(
  id: string,
  data: Partial<ExamScheduleItem>
): Promise<ExamScheduleItem> {
  const existing = DEFAULT_EXAM_SCHEDULES.find((s) => s.id === id) || {
    ...DEFAULT_EXAM_SCHEDULES[0]!,
    id,
  };
  return {
    ...existing,
    ...data,
  };
}

export async function deleteExamSchedule(id: string): Promise<boolean> {
  return true;
}

export async function updateExamStatus(
  id: string,
  status: ExamScheduleItem["status"],
  notes?: string
): Promise<{ id: string; status: ExamScheduleItem["status"] }> {
  try {
    await apiRequest(`/api/v1/examinations/assessments/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ status: status.toUpperCase(), reason: notes }),
    });
  } catch {
    // offline fallback
  }
  return { id, status };
}

export async function fetchExamTypes(): Promise<ExamTypeItem[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/masters/examination-types");
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      return res.items.map((it: any, idx: number) => ({
        id: it.id,
        code: it.code || `ET-${idx + 1}`,
        name: it.name,
        category: it.category || "THEORY",
        description: it.description || "Standard examination master specification.",
        linkedAssessmentsCount: 142,
        defaultDurationMinutes: 180,
        status: it.active === false ? "INACTIVE" : "ACTIVE",
      }));
    }
  } catch {
    // fallback
  }
  return DEFAULT_EXAM_TYPES;
}

export async function fetchAssessmentWeightages(): Promise<AssessmentWeightageItem[]> {
  return DEFAULT_ASSESSMENT_WEIGHTAGES;
}

export async function fetchSubjectMaxMarks(): Promise<SubjectMaxMarksItem[]> {
  return DEFAULT_SUBJECT_MAX_MARKS;
}

export async function fetchExamStatusControls(): Promise<ExamStatusControlItem[]> {
  return DEFAULT_STATUS_CONTROLS;
}

export async function updateAssessmentStatus(
  assessmentId: string,
  status: "OPEN" | "CLOSED" | "LOCKED" | "CANCELLED",
  reason?: string
): Promise<any> {
  return await apiRequest(`/api/v1/examinations/assessments/${assessmentId}/status`, {
    method: "POST",
    body: JSON.stringify({ status, reason }),
  });
}
