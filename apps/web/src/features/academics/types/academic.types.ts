export type AcademicTabKey =
  | "streams"
  | "courses"
  | "semesters"
  | "subjects"
  | "squadrons"
  | "classes"
  | "curriculum"
  | "class-allotment-rules";

export interface AcademicStats {
  academicStreams: { value: number; label: string };
  academyCourses: { value: number; label: string };
  subjects: { value: number; label: string };
  activeClasses: { value: number; label: string };
}

export interface SubjectItem {
  id: string;
  code: string;
  name: string;
  stream: { id: string; code: string; name: string };
  course: { id: string; code: string; name: string };
  semester: { id: string; number: number; label: string };
  department?: { id: string; code: string; name: string } | null;
  credits: number;
  theoryMax: number | null;
  practicalMax: number | null;
  totalMarks: number;
  status: "ACTIVE" | "INACTIVE";
  description?: string;
  assessments?: {
    type: string;
    max: number;
    weightage: number;
  }[];
}

export interface StreamItem {
  id: string;
  code: string;
  name: string;
  active: boolean;
  degreeType: string;
  durationYears: number;
  courseCount: number;
  subjectCount: number;
}

export interface CourseItem {
  id: string;
  code: string;
  name: string;
  stream?: { id: string; code: string; name: string } | null;
  startYear?: number | null;
  cadetCount: number;
  active: boolean;
}

export interface SemesterItem {
  id: string;
  academicYear?: { id: string; label: string } | null;
  number: number;
  label: string;
  startDate?: string | null;
  endDate?: string | null;
  subjectCount: number;
  active: boolean;
}

export interface SquadronItem {
  id: string;
  code: string;
  name: string;
  cadetCount: number;
  active: boolean;
}

export interface ClassGroupItem {
  id: string;
  code: string;
  name: string;
  course?: { id: string; code: string; name?: string } | null;
  semester?: { id: string; label: string } | null;
  cadetCount: number;
  active: boolean;
}

export interface CurriculumMappingItem {
  id: string;
  streamId: string;
  version: number;
  label: string;
  status: "DRAFT" | "CONFIRMED" | "RETIRED";
  subjects: {
    id: string;
    semesterId: string;
    semesterLabel: string;
    subjectId: string;
    code: string;
    name: string;
    credits: number;
    isElective: boolean;
  }[];
}

export interface AllotmentRuleItem {
  id: string;
  name: string;
  streamId: string;
  courseId: string;
  semesterId: string;
  targetClassId: string;
  priority: number;
  cadetCriteria: string;
  maxCapacity: number;
  status: "ACTIVE" | "CONFIG_REQUIRED";
}

export interface SubjectFilterParams {
  q?: string;
  streamId?: string;
  courseId?: string;
  semesterId?: string;
  departmentId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}
