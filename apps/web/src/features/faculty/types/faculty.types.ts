export type FacultyTabType = "directory" | "subject-assignments" | "class-assignments" | "supervisors" | "accounts";
export type ClassRole = "INSTRUCTOR" | "COURSE_OIC" | "HOF";
export type DerivedRole = "Instructor" | "Course OIC" | "HoF";

export interface Dept { id: string; code: string; name: string }

/** A class group with its course / stream / semester resolved from the masters. */
export interface ClassRef {
  id: string;
  code: string;
  name: string;
  active: boolean;
  courseId: string | null;
  courseCode: string | null;
  streamId: string | null;
  streamName: string | null;
  semesterLabel: string | null;
}

export interface SubjectAssignment {
  id: string;
  facultyId: string;
  facultyName: string;
  employeeNo: string | null;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  classGroupId: string;
  classCode: string;
  courseCode: string | null;
  streamName: string | null;
  semesterLabel: string | null;
  fromDate: string;
  endedAt: string | null;
}

export interface ClassAssignment {
  id: string;
  facultyId: string;
  facultyName: string;
  employeeNo: string | null;
  classGroupId: string;
  classCode: string;
  className: string;
  courseCode: string | null;
  streamName: string | null;
  semesterLabel: string | null;
  role: ClassRole;
  fromDate: string;
  endedAt: string | null;
}

export interface FacultyRow {
  id: string;
  employeeNo: string | null;
  fullName: string;
  rank: string | null;
  designation: string | null;
  email: string | null;
  phone: string | null;
  qualifications: string | null;
  specialization: string | null;
  active: boolean;
  departments: Dept[];
  userId: string | null;
  username: string | null;
  accountStatus: string | null;
  /** Active records only. */
  subjects: SubjectAssignment[];
  classes: ClassAssignment[];
  /** Highest supervisory class role held (HoF > Course OIC > Instructor). */
  role: DerivedRole;
  /** Streams / courses this person teaches in or supervises, derived from active assignments. */
  streamIds: string[];
  courseIds: string[];
}

export interface FacultySnapshot {
  faculty: FacultyRow[];
  subjectAssignments: SubjectAssignment[];
  classAssignments: ClassAssignment[];
  classes: ClassRef[];
  streams: { id: string; name: string }[];
  courses: { id: string; code: string; name: string; streamId: string | null }[];
  departments: Dept[];
  subjects: { id: string; code: string; name: string; active: boolean }[];
  /** Assignment lists are capped by the server at 500 rows each. */
  truncated: boolean;
}

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  employeeId: string | null;
  email: string | null;
  status: string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  roles: { code: string; name: string }[];
  facultyId: string | null;
}

export interface RoleOption { id: string; code: string; name: string; description?: string | null }
