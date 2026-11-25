export type FacultyAcademicRole = "Instructor" | "HoF" | "Course OIC";
export type FacultyStatus = "Active" | "Inactive" | "On Leave";

export interface FacultyMember {
  id: string;
  employeeId: string;
  fullName: string;
  rank?: string;
  avatarUrl?: string;
  department: string;
  designation: string;
  assignedSubjects: string[];
  assignedClasses: string[];
  role: FacultyAcademicRole;
  status: FacultyStatus;
  email?: string;
  phone?: string;
  userId?: string;
  username?: string;
  accountStatus?: "ACTIVE" | "INACTIVE" | "PENDING_PASSWORD_RESET" | "UNLINKED";
  qualifications?: string;
  joiningDate?: string;
  specialization?: string;
  activeSubjectCount?: number;
}

export interface FacultyStats {
  totalFaculty: number;
  activeInstructors: number;
  subjectAssignments: number;
  classAssignments: number;
}

export interface SubjectAssignmentRecord {
  id: string;
  facultyId: string;
  facultyName: string;
  facultyEmpId: string;
  department: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  stream: string;
  course: string;
  semester: number;
  classGroupName: string;
  fromDate: string;
  endedAt?: string | null;
  status: "ACTIVE" | "CONCLUDED" | "REASSIGNED";
}

export interface ClassAssignmentRecord {
  id: string;
  classGroupId: string;
  classCode: string;
  className: string;
  course: string;
  semester: number;
  subjectCode: string;
  subjectName: string;
  facultyId: string;
  facultyName: string;
  facultyEmpId: string;
  workloadHours: number;
  status: "ACTIVE" | "PENDING" | "REPLACED";
}

export interface SupervisorRecord {
  id: string;
  facultyId: string;
  name: string;
  employeeId: string;
  rank?: string;
  designation: string;
  role: "HoF" | "Course OIC";
  department: string;
  assignedScope: string;
  instructorsCount: number;
  classesCount: number;
  marksProgress: number; // percentage 0-100
  status: "ACTIVE" | "INACTIVE";
}

export interface FacultyAccountItem {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  employeeId?: string;
  email?: string;
  roles: string[];
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "LOCKED";
  mustChangePassword: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface FacultyFiltersState {
  department: string;
  stream: string;
  course: string;
  role: string;
  status: string;
  q: string;
  page: number;
  pageSize: number;
}

export type FacultyTabType =
  | "directory"
  | "subject-assignments"
  | "class-assignments"
  | "supervisors"
  | "accounts";
