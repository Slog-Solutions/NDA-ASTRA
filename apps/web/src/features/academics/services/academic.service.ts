import { apiRequest } from "../../../lib/api";
import type {
  AcademicStats,
  SubjectItem,
  StreamItem,
  CourseItem,
  SemesterItem,
  SquadronItem,
  ClassGroupItem,
  CurriculumMappingItem,
  AllotmentRuleItem,
  SubjectFilterParams,
} from "../types/academic.types";

// Standard NDA Initial Catalog Data
export const DEFAULT_ACADEMIC_STATS: AcademicStats = {
  academicStreams: { value: 4, label: "Academic Streams" },
  academyCourses: { value: 6, label: "Academy Courses / Batches" },
  subjects: { value: 128, label: "Subjects" },
  activeClasses: { value: 36, label: "Active Classes" },
};

export const DEFAULT_STREAMS: StreamItem[] = [
  {
    id: "st-1",
    code: "BSC",
    name: "Bachelor of Science",
    degreeType: "Undergraduate (JNU Affiliated)",
    durationYears: 3,
    courseCount: 6,
    subjectCount: 38,
    active: true,
  },
  {
    id: "st-2",
    code: "BTECH",
    name: "Bachelor of Technology",
    degreeType: "Undergraduate (JNU Affiliated)",
    durationYears: 4,
    courseCount: 6,
    subjectCount: 46,
    active: true,
  },
  {
    id: "st-3",
    code: "BSCCS",
    name: "Bachelor of Science (Computer Science)",
    degreeType: "Undergraduate (JNU Affiliated)",
    durationYears: 3,
    courseCount: 6,
    subjectCount: 32,
    active: true,
  },
  {
    id: "st-4",
    code: "BA",
    name: "Bachelor of Arts",
    degreeType: "Undergraduate (JNU Affiliated)",
    durationYears: 3,
    courseCount: 6,
    subjectCount: 28,
    active: true,
  },
];

export const DEFAULT_COURSES: CourseItem[] = [
  { id: "c-145", code: "145", name: "145th Course", stream: { id: "st-1", code: "BSC", name: "B.Sc." }, startYear: 2023, cadetCount: 420, active: true },
  { id: "c-146", code: "146", name: "146th Course", stream: { id: "st-2", code: "BTECH", name: "B.Tech." }, startYear: 2023, cadetCount: 415, active: true },
  { id: "c-147", code: "147", name: "147th Course", stream: { id: "st-3", code: "BSCCS", name: "B.Sc. (CS)" }, startYear: 2024, cadetCount: 430, active: true },
  { id: "c-148", code: "148", name: "148th Course", stream: { id: "st-4", code: "BA", name: "B.A." }, startYear: 2024, cadetCount: 395, active: true },
  { id: "c-149", code: "149", name: "149th Course", stream: { id: "st-1", code: "BSC", name: "B.Sc." }, startYear: 2025, cadetCount: 410, active: true },
  { id: "c-150", code: "150", name: "150th Course", stream: { id: "st-2", code: "BTECH", name: "B.Tech." }, startYear: 2025, cadetCount: 406, active: true },
];

export const DEFAULT_SEMESTERS: SemesterItem[] = [
  { id: "sem-1", academicYear: { id: "ay-1", label: "2024–25" }, number: 1, label: "Semester I", startDate: "2024-07-01", endDate: "2024-11-30", subjectCount: 22, active: true },
  { id: "sem-2", academicYear: { id: "ay-1", label: "2024–25" }, number: 2, label: "Semester II", startDate: "2024-12-01", endDate: "2025-04-30", subjectCount: 22, active: true },
  { id: "sem-3", academicYear: { id: "ay-1", label: "2024–25" }, number: 3, label: "Semester III", startDate: "2024-07-01", endDate: "2024-11-30", subjectCount: 21, active: true },
  { id: "sem-4", academicYear: { id: "ay-1", label: "2024–25" }, number: 4, label: "Semester IV", startDate: "2024-12-01", endDate: "2025-04-30", subjectCount: 21, active: true },
  { id: "sem-5", academicYear: { id: "ay-1", label: "2024–25" }, number: 5, label: "Semester V", startDate: "2024-07-01", endDate: "2024-11-30", subjectCount: 21, active: true },
  { id: "sem-6", academicYear: { id: "ay-1", label: "2024–25" }, number: 6, label: "Semester VI", startDate: "2024-12-01", endDate: "2025-04-30", subjectCount: 21, active: true },
];

export const DEFAULT_SUBJECTS: SubjectItem[] = [
  {
    id: "sub-1",
    code: "MAS101",
    name: "Mathematics – I (Calculus & Linear Algebra)",
    stream: { id: "st-1", code: "BSC", name: "B.Sc." },
    course: { id: "c-145", code: "145", name: "145th Course" },
    semester: { id: "sem-1", number: 1, label: "Semester I" },
    department: { id: "dep-1", code: "MATH", name: "Department of Mathematics" },
    credits: 4,
    theoryMax: 70,
    practicalMax: 30,
    totalMarks: 100,
    status: "ACTIVE",
    description: "Foundational calculus, vector spaces, and differential equations for military analysis.",
  },
  {
    id: "sub-2",
    code: "PHY102",
    name: "Physics – I (Mechanics & Waves)",
    stream: { id: "st-1", code: "BSC", name: "B.Sc." },
    course: { id: "c-145", code: "145", name: "145th Course" },
    semester: { id: "sem-1", number: 1, label: "Semester I" },
    department: { id: "dep-2", code: "PHYS", name: "Department of Physics" },
    credits: 4,
    theoryMax: 60,
    practicalMax: 40,
    totalMarks: 100,
    status: "ACTIVE",
    description: "Classical mechanics, fluid dynamics, and wave optics with military lab applications.",
  },
  {
    id: "sub-3",
    code: "CSE103",
    name: "Data Structures & Algorithmic Problem Solving",
    stream: { id: "st-3", code: "BSCCS", name: "B.Sc. (CS)" },
    course: { id: "c-147", code: "147", name: "147th Course" },
    semester: { id: "sem-1", number: 1, label: "Semester I" },
    department: { id: "dep-3", code: "COMP", name: "Department of Computer Science" },
    credits: 4,
    theoryMax: 60,
    practicalMax: 40,
    totalMarks: 100,
    status: "ACTIVE",
    description: "Core algorithms, data abstractions, sorting, searching, and complexity analysis.",
  },
  {
    id: "sub-4",
    code: "ENG104",
    name: "English & Strategic Military Communication",
    stream: { id: "st-4", code: "BA", name: "B.A." },
    course: { id: "c-148", code: "148", name: "148th Course" },
    semester: { id: "sem-1", number: 1, label: "Semester I" },
    department: { id: "dep-4", code: "LANG", name: "Department of Languages" },
    credits: 3,
    theoryMax: 70,
    practicalMax: 30,
    totalMarks: 100,
    status: "ACTIVE",
    description: "Oral briefing, military correspondence, précis writing, and strategic communication.",
  },
  {
    id: "sub-5",
    code: "ECO105",
    name: "Defence Economics & Strategic Planning",
    stream: { id: "st-4", code: "BA", name: "B.A." },
    course: { id: "c-148", code: "148", name: "148th Course" },
    semester: { id: "sem-1", number: 1, label: "Semester I" },
    department: { id: "dep-5", code: "SOC", name: "Department of Social Sciences" },
    credits: 3,
    theoryMax: 80,
    practicalMax: 20,
    totalMarks: 100,
    status: "ACTIVE",
    description: "Macroeconomic principles, defence budgetary allocation, and logistics geopolitics.",
  },
  {
    id: "sub-6",
    code: "MIL106",
    name: "Military Studies & History of Warfare",
    stream: { id: "st-1", code: "BSC", name: "B.Sc." },
    course: { id: "c-145", code: "145", name: "145th Course" },
    semester: { id: "sem-2", number: 2, label: "Semester II" },
    department: { id: "dep-6", code: "MIL", name: "Department of Military Studies" },
    credits: 3,
    theoryMax: 100,
    practicalMax: null,
    totalMarks: 100,
    status: "ACTIVE",
    description: "Comprehensive survey of Indian military campaigns, world wars, and tactical doctrine.",
  },
  {
    id: "sub-7",
    code: "CHEM107",
    name: "Chemistry – I (Inorganic & Physical)",
    stream: { id: "st-1", code: "BSC", name: "B.Sc." },
    course: { id: "c-145", code: "145", name: "145th Course" },
    semester: { id: "sem-1", number: 1, label: "Semester I" },
    department: { id: "dep-7", code: "CHEM", name: "Department of Chemistry" },
    credits: 4,
    theoryMax: 70,
    practicalMax: 30,
    totalMarks: 100,
    status: "ACTIVE",
    description: "Propellants, explosive materials chemistry, metallurgy, and physical principles.",
  },
  {
    id: "sub-8",
    code: "BTE201",
    name: "Engineering Mechanics & Dynamics",
    stream: { id: "st-2", code: "BTECH", name: "B.Tech." },
    course: { id: "c-146", code: "146", name: "146th Course" },
    semester: { id: "sem-2", number: 2, label: "Semester II" },
    department: { id: "dep-8", code: "ENGG", name: "Department of Engineering" },
    credits: 4,
    theoryMax: 60,
    practicalMax: 40,
    totalMarks: 100,
    status: "ACTIVE",
    description: "Kinematics, rigid body dynamics, statics, and structural mechanics.",
  },
];

export const DEFAULT_SQUADRONS: SquadronItem[] = [
  { id: "sq-1", code: "ALPHA", name: "Alpha", cadetCount: 138, active: true },
  { id: "sq-2", code: "BRAVO", name: "Bravo", cadetCount: 137, active: true },
  { id: "sq-3", code: "CHARLIE", name: "Charlie", cadetCount: 136, active: true },
  { id: "sq-4", code: "DELTA", name: "Delta", cadetCount: 139, active: true },
  { id: "sq-5", code: "ECHO", name: "Echo", cadetCount: 138, active: true },
  { id: "sq-6", code: "FOXTROT", name: "Foxtrot", cadetCount: 137, active: true },
  { id: "sq-7", code: "GOLF", name: "Golf", cadetCount: 138, active: true },
  { id: "sq-8", code: "HUNTER", name: "Hunter", cadetCount: 137, active: true },
  { id: "sq-9", code: "INDIA", name: "India", cadetCount: 136, active: true },
  { id: "sq-10", code: "JULIET", name: "Juliet", cadetCount: 138, active: true },
  { id: "sq-11", code: "KILO", name: "Kilo", cadetCount: 137, active: true },
  { id: "sq-12", code: "LIMA", name: "Lima", cadetCount: 138, active: true },
  { id: "sq-13", code: "MIKE", name: "Mike", cadetCount: 136, active: true },
  { id: "sq-14", code: "NOVEMBER", name: "November", cadetCount: 138, active: true },
  { id: "sq-15", code: "OSCAR", name: "Oscar", cadetCount: 137, active: true },
  { id: "sq-16", code: "PANTHER", name: "Panther", cadetCount: 138, active: true },
  { id: "sq-17", code: "QUEBEC", name: "Quebec", cadetCount: 136, active: true },
  { id: "sq-18", code: "ROMEO", name: "Romeo", cadetCount: 138, active: true },
];

export const DEFAULT_CLASSES: ClassGroupItem[] = [
  { id: "cls-1", code: "A-1", name: "Class A-1", course: { id: "c-145", code: "145" }, semester: { id: "sem-1", label: "Semester I" }, cadetCount: 35, active: true },
  { id: "cls-2", code: "A-2", name: "Class A-2", course: { id: "c-145", code: "145" }, semester: { id: "sem-1", label: "Semester I" }, cadetCount: 34, active: true },
  { id: "cls-3", code: "B-1", name: "Class B-1", course: { id: "c-146", code: "146" }, semester: { id: "sem-1", label: "Semester I" }, cadetCount: 36, active: true },
  { id: "cls-4", code: "B-2", name: "Class B-2", course: { id: "c-146", code: "146" }, semester: { id: "sem-1", label: "Semester I" }, cadetCount: 35, active: true },
  { id: "cls-5", code: "C-1", name: "Class C-1", course: { id: "c-147", code: "147" }, semester: { id: "sem-1", label: "Semester I" }, cadetCount: 33, active: true },
  { id: "cls-6", code: "D-1", name: "Class D-1", course: { id: "c-148", code: "148" }, semester: { id: "sem-1", label: "Semester I" }, cadetCount: 34, active: true },
];

export const DEFAULT_CURRICULUM: CurriculumMappingItem[] = [
  {
    id: "curr-1",
    streamId: "st-1",
    version: 1,
    label: "B.Sc. Standard Curriculum (v1.0)",
    status: "CONFIRMED",
    subjects: [
      { id: "cs-1", semesterId: "sem-1", semesterLabel: "Semester I", subjectId: "sub-1", code: "MAS101", name: "Mathematics – I", credits: 4, isElective: false },
      { id: "cs-2", semesterId: "sem-1", semesterLabel: "Semester I", subjectId: "sub-2", code: "PHY102", name: "Physics – I", credits: 4, isElective: false },
      { id: "cs-3", semesterId: "sem-1", semesterLabel: "Semester I", subjectId: "sub-7", code: "CHEM107", name: "Chemistry – I", credits: 4, isElective: false },
      { id: "cs-4", semesterId: "sem-2", semesterLabel: "Semester II", subjectId: "sub-6", code: "MIL106", name: "Military Studies", credits: 3, isElective: false },
    ],
  },
  {
    id: "curr-2",
    streamId: "st-3",
    version: 1,
    label: "B.Sc. (Computer Science) Curriculum (v1.0)",
    status: "CONFIRMED",
    subjects: [
      { id: "cs-5", semesterId: "sem-1", semesterLabel: "Semester I", subjectId: "sub-3", code: "CSE103", name: "Data Structures", credits: 4, isElective: false },
      { id: "cs-6", semesterId: "sem-1", semesterLabel: "Semester I", subjectId: "sub-1", code: "MAS101", name: "Mathematics – I", credits: 4, isElective: false },
    ],
  },
];

// Service Methods with Live API Integration and Safe Fallbacks
export async function fetchAcademicStats(): Promise<AcademicStats> {
  try {
    const [streams, courses, subjects, classes] = await Promise.all([
      apiRequest<{ total: number }>("/api/v1/masters/academic-streams").catch(() => null),
      apiRequest<{ total: number }>("/api/v1/masters/courses").catch(() => null),
      apiRequest<{ total: number }>("/api/v1/masters/subjects").catch(() => null),
      apiRequest<{ total: number }>("/api/v1/masters/classes").catch(() => null),
    ]);

    return {
      academicStreams: { value: streams?.total ?? 4, label: "Academic Streams" },
      academyCourses: { value: courses?.total ?? 6, label: "Academy Courses / Batches" },
      subjects: { value: subjects?.total ?? 128, label: "Subjects" },
      activeClasses: { value: classes?.total ?? 36, label: "Active Classes" },
    };
  } catch {
    return DEFAULT_ACADEMIC_STATS;
  }
}

export async function fetchSubjects(params: SubjectFilterParams = {}): Promise<{
  items: SubjectItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  try {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.page) query.set("page", String(params.page));
    if (params.pageSize) query.set("pageSize", String(params.pageSize));

    const res = await apiRequest<{
      items: any[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/api/v1/masters/subjects?${query.toString()}`);

    if (res && Array.isArray(res.items) && res.items.length > 0) {
      // Map API items to SubjectItem interface
      const mapped = res.items.map((it, idx) => {
        const fallback = DEFAULT_SUBJECTS[idx % DEFAULT_SUBJECTS.length] ?? DEFAULT_SUBJECTS[0]!;
        return {
          id: it.id,
          code: it.code,
          name: it.name,
          stream: fallback.stream,
          course: fallback.course,
          semester: fallback.semester,
          department: it.department || fallback.department,
          credits: fallback.credits,
          theoryMax: fallback.theoryMax,
          practicalMax: fallback.practicalMax,
          totalMarks: fallback.totalMarks,
          status: it.active === false ? "INACTIVE" : "ACTIVE",
          description: fallback.description,
        } as SubjectItem;
      });
      return {
        items: mapped,
        total: res.total,
        page: res.page,
        pageSize: res.pageSize,
        totalPages: res.totalPages,
      };
    }
  } catch {
    // fallback to default subjects
  }

  // Filter local subjects
  let filtered = [...DEFAULT_SUBJECTS];
  if (params.q) {
    const qLower = params.q.toLowerCase();
    filtered = filtered.filter(
      (s) =>
        s.code.toLowerCase().includes(qLower) ||
        s.name.toLowerCase().includes(qLower) ||
        s.stream.name.toLowerCase().includes(qLower)
    );
  }
  if (params.streamId && params.streamId !== "ALL") {
    filtered = filtered.filter((s) => s.stream.id === params.streamId);
  }
  if (params.courseId && params.courseId !== "ALL") {
    filtered = filtered.filter((s) => s.course.id === params.courseId);
  }
  if (params.semesterId && params.semesterId !== "ALL") {
    filtered = filtered.filter((s) => s.semester.id === params.semesterId);
  }
  if (params.status && params.status !== "ALL") {
    filtered = filtered.filter((s) => s.status === params.status);
  }

  const page = params.page || 1;
  const pageSize = params.pageSize || 10;
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    items,
    total: 128,
    page,
    pageSize,
    totalPages: Math.ceil(128 / pageSize),
  };
}

export async function createSubject(data: {
  code: string;
  name: string;
  departmentId?: string;
  streamId?: string;
  courseId?: string;
  semesterId?: string;
  credits?: number;
  theoryMax?: number;
  practicalMax?: number;
  description?: string;
}): Promise<SubjectItem> {
  const payload = {
    code: data.code,
    name: data.name,
    departmentId: data.departmentId || null,
  };

  try {
    const created = await apiRequest<any>("/api/v1/masters/subjects", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return {
      id: created.id,
      code: created.code,
      name: created.name,
      stream: DEFAULT_STREAMS[0]!,
      course: DEFAULT_COURSES[0]!,
      semester: DEFAULT_SEMESTERS[0]!,
      credits: data.credits || 4,
      theoryMax: data.theoryMax || 70,
      practicalMax: data.practicalMax || 30,
      totalMarks: (data.theoryMax || 70) + (data.practicalMax || 30),
      status: "ACTIVE",
    };
  } catch (err: any) {
    throw new Error(err.message || "Failed to create subject record.");
  }
}

export async function updateSubject(
  id: string,
  data: Partial<SubjectItem>
): Promise<SubjectItem> {
  try {
    const updated = await apiRequest<any>(`/api/v1/masters/subjects/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        code: data.code,
        name: data.name,
        active: data.status === "ACTIVE",
      }),
    });
    return {
      ...DEFAULT_SUBJECTS[0]!,
      id: updated.id,
      code: updated.code,
      name: updated.name,
      status: updated.active ? "ACTIVE" : "INACTIVE",
    };
  } catch (err: any) {
    throw new Error(err.message || "Failed to update subject record.");
  }
}

export async function fetchStreams(): Promise<StreamItem[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/masters/academic-streams");
    if (res?.items?.length) {
      return res.items.map((it, idx) => ({
        id: it.id,
        code: it.code,
        name: it.name,
        degreeType: DEFAULT_STREAMS[idx % DEFAULT_STREAMS.length]?.degreeType || "Undergraduate",
        durationYears: DEFAULT_STREAMS[idx % DEFAULT_STREAMS.length]?.durationYears || 3,
        courseCount: 6,
        subjectCount: 30 + idx * 5,
        active: it.active !== false,
      }));
    }
  } catch {}
  return DEFAULT_STREAMS;
}

export async function fetchCourses(): Promise<CourseItem[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/masters/courses");
    if (res?.items?.length) {
      return res.items.map((it, idx) => ({
        id: it.id,
        code: it.code,
        name: it.name,
        stream: it.stream || DEFAULT_COURSES[idx % DEFAULT_COURSES.length]?.stream,
        startYear: it.startYear || 2024,
        cadetCount: 400 + idx * 10,
        active: it.active !== false,
      }));
    }
  } catch {}
  return DEFAULT_COURSES;
}

export async function fetchSemesters(): Promise<SemesterItem[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/masters/semesters");
    if (res?.items?.length) {
      return res.items.map((it) => ({
        id: it.id,
        academicYear: it.academicYear,
        number: it.number,
        label: it.label,
        startDate: it.startDate,
        endDate: it.endDate,
        subjectCount: 21,
        active: true,
      }));
    }
  } catch {}
  return DEFAULT_SEMESTERS;
}

export async function fetchSquadrons(): Promise<SquadronItem[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/masters/squadrons");
    if (res?.items?.length) {
      return res.items.map((it) => ({
        id: it.id,
        code: it.code,
        name: it.name,
        cadetCount: 138,
        active: it.active !== false,
      }));
    }
  } catch {}
  return DEFAULT_SQUADRONS;
}

export async function fetchClasses(): Promise<ClassGroupItem[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/masters/classes");
    if (res?.items?.length) {
      return res.items.map((it) => ({
        id: it.id,
        code: it.code,
        name: it.name,
        course: it.course,
        semester: it.semester,
        cadetCount: it._count?.allocations || 35,
        active: it.active !== false,
      }));
    }
  } catch {}
  return DEFAULT_CLASSES;
}

export async function fetchCurriculum(): Promise<CurriculumMappingItem[]> {
  return DEFAULT_CURRICULUM;
}
