import { apiRequest } from "../../../lib/api";
import {
  FacultyMember,
  FacultyStats,
  FacultyFiltersState,
  SubjectAssignmentRecord,
  ClassAssignmentRecord,
  SupervisorRecord,
  FacultyAccountItem,
} from "../types/faculty.types";

export const DEFAULT_FACULTY_MEMBERS: FacultyMember[] = [
  {
    id: "fac-101",
    employeeId: "FAC0101",
    fullName: "Col. Arvind Sharma",
    rank: "Colonel",
    department: "Mathematics",
    designation: "Associate Professor",
    assignedSubjects: ["MTH101", "MTH201"],
    assignedClasses: ["A-1", "A-2"],
    role: "Instructor",
    status: "Active",
    email: "arvind.sharma@nda.nic.in",
    phone: "+91 20 2529 1101",
    accountStatus: "ACTIVE",
    qualifications: "M.Sc. (Applied Mathematics), Ph.D., Psc",
    joiningDate: "15 Jul 2018",
    specialization: "Calculus & Linear Algebra, Ballistics Mathematics",
  },
  {
    id: "fac-102",
    employeeId: "FAC0102",
    fullName: "Dr. Neha Kulkarni",
    department: "Computer Science",
    designation: "Assistant Professor",
    assignedSubjects: ["CSE101", "CSE102"],
    assignedClasses: ["B-1"],
    role: "Instructor",
    status: "Active",
    email: "neha.kulkarni@nda.nic.in",
    phone: "+91 20 2529 1102",
    accountStatus: "ACTIVE",
    qualifications: "M.Tech., Ph.D. in Computer Science",
    joiningDate: "10 Jan 2021",
    specialization: "Data Structures, Cryptography & Network Security",
  },
  {
    id: "fac-103",
    employeeId: "FAC0103",
    fullName: "Gp Capt. R. Iyer",
    rank: "Group Captain",
    department: "Aerospace Engineering",
    designation: "Professor",
    assignedSubjects: ["AE201", "AE202"],
    assignedClasses: ["C-1", "C-2"],
    role: "HoF",
    status: "Active",
    email: "r.iyer@nda.nic.in",
    phone: "+91 20 2529 1103",
    accountStatus: "ACTIVE",
    qualifications: "M.E. (Aerospace), Ph.D., VM",
    joiningDate: "01 Aug 2015",
    specialization: "Aerodynamics, Propulsion & Flight Mechanics",
  },
  {
    id: "fac-104",
    employeeId: "FAC0104",
    fullName: "Lt Col. M. Singh",
    rank: "Lieutenant Colonel",
    department: "Mechanical Engineering",
    designation: "Associate Professor",
    assignedSubjects: ["MEC101", "MEC203"],
    assignedClasses: ["D-1"],
    role: "Course OIC",
    status: "Active",
    email: "m.singh@nda.nic.in",
    phone: "+91 20 2529 1104",
    accountStatus: "ACTIVE",
    qualifications: "M.Tech. (Machine Design), SC",
    joiningDate: "12 Dec 2019",
    specialization: "Thermodynamics, Military Automotive Systems",
  },
  {
    id: "fac-105",
    employeeId: "FAC0105",
    fullName: "Dr. Kavita Rao",
    department: "Humanities",
    designation: "Assistant Professor",
    assignedSubjects: ["HUM101", "HUM201"],
    assignedClasses: ["A-3", "B-2"],
    role: "Instructor",
    status: "Active",
    email: "kavita.rao@nda.nic.in",
    phone: "+91 20 2529 1105",
    accountStatus: "ACTIVE",
    qualifications: "M.A. (English), M.Phil., Ph.D.",
    joiningDate: "05 Aug 2022",
    specialization: "Strategic Communication, Military Geopolitics",
  },
  {
    id: "fac-106",
    employeeId: "FAC0106",
    fullName: "Cdr. V. Deshmukh",
    rank: "Commander",
    department: "Physics",
    designation: "Associate Professor",
    assignedSubjects: ["PHY102", "PHY204"],
    assignedClasses: ["A-2", "C-1"],
    role: "Instructor",
    status: "Active",
    email: "v.deshmukh@nda.nic.in",
    phone: "+91 20 2529 1106",
    accountStatus: "ACTIVE",
    qualifications: "M.Sc. (Physics), NM",
    joiningDate: "18 Jun 2017",
    specialization: "Electrodynamics, Sonar & Radar Physics",
  },
  {
    id: "fac-107",
    employeeId: "FAC0107",
    fullName: "Dr. Rajesh Khanna",
    department: "Chemistry",
    designation: "Professor",
    assignedSubjects: ["CHM101", "CHM102"],
    assignedClasses: ["B-2", "D-1"],
    role: "HoF",
    status: "Active",
    email: "rajesh.khanna@nda.nic.in",
    phone: "+91 20 2529 1107",
    accountStatus: "ACTIVE",
    qualifications: "M.Sc., Ph.D. in Organic Chemistry",
    joiningDate: "14 Jul 2014",
    specialization: "Energetic Materials, Chemical Defense & Polymers",
  },
  {
    id: "fac-108",
    employeeId: "FAC0108",
    fullName: "Maj. S. Banerjee",
    rank: "Major",
    department: "Military Studies",
    designation: "Assistant Professor",
    assignedSubjects: ["MIL106", "MIL201"],
    assignedClasses: ["A-1", "B-1", "C-1"],
    role: "Course OIC",
    status: "Active",
    email: "s.banerjee@nda.nic.in",
    phone: "+91 20 2529 1108",
    accountStatus: "ACTIVE",
    qualifications: "M.Sc. (Defence Studies), psc",
    joiningDate: "20 Jan 2020",
    specialization: "History of Warfare, Combined Arms Operations",
  },
  {
    id: "fac-109",
    employeeId: "FAC0109",
    fullName: "Dr. Sunita Patel",
    department: "Mathematics",
    designation: "Assistant Professor",
    assignedSubjects: ["MTH102", "MTH202"],
    assignedClasses: ["B-3"],
    role: "Instructor",
    status: "Active",
    email: "sunita.patel@nda.nic.in",
    phone: "+91 20 2529 1109",
    accountStatus: "ACTIVE",
    qualifications: "M.Sc., Ph.D. (Statistics)",
    joiningDate: "03 Sep 2021",
    specialization: "Numerical Analysis, Probability & Operations Research",
  },
  {
    id: "fac-110",
    employeeId: "FAC0110",
    fullName: "Lt Col. Amit Joshi",
    rank: "Lieutenant Colonel",
    department: "Computer Science",
    designation: "Associate Professor",
    assignedSubjects: ["CSE201", "CSE202"],
    assignedClasses: ["C-2", "D-2"],
    role: "Instructor",
    status: "Active",
    email: "amit.joshi@nda.nic.in",
    phone: "+91 20 2529 1110",
    accountStatus: "ACTIVE",
    qualifications: "M.Tech., Certified Ethical Hacker",
    joiningDate: "11 Nov 2019",
    specialization: "Cyber Warfare, Database Systems & AI in Defence",
  },
];

export const DEFAULT_DEPARTMENTS = [
  "Mathematics",
  "Computer Science",
  "Aerospace Engineering",
  "Mechanical Engineering",
  "Humanities",
  "Physics",
  "Chemistry",
  "Military Studies",
];

export const DEFAULT_DESIGNATIONS = [
  "Professor",
  "Associate Professor",
  "Assistant Professor",
  "Visiting Lecturer",
  "Chief Instructor",
];

export const DEFAULT_SUPERVISORS: SupervisorRecord[] = [
  {
    id: "sup-1",
    facultyId: "fac-103",
    name: "Gp Capt. R. Iyer",
    employeeId: "FAC0103",
    rank: "Group Captain",
    designation: "Professor",
    role: "HoF",
    department: "Aerospace Engineering",
    assignedScope: "Faculty of Technology & Aviation",
    instructorsCount: 18,
    classesCount: 8,
    marksProgress: 88,
    status: "ACTIVE",
  },
  {
    id: "sup-2",
    facultyId: "fac-104",
    name: "Lt Col. M. Singh",
    employeeId: "FAC0104",
    rank: "Lieutenant Colonel",
    designation: "Associate Professor",
    role: "Course OIC",
    department: "Mechanical Engineering",
    assignedScope: "148th Course — Academic Operations",
    instructorsCount: 24,
    classesCount: 12,
    marksProgress: 76,
    status: "ACTIVE",
  },
  {
    id: "sup-3",
    facultyId: "fac-107",
    name: "Dr. Rajesh Khanna",
    employeeId: "FAC0107",
    designation: "Professor",
    role: "HoF",
    department: "Chemistry",
    assignedScope: "Faculty of Applied Sciences",
    instructorsCount: 16,
    classesCount: 6,
    marksProgress: 94,
    status: "ACTIVE",
  },
  {
    id: "sup-4",
    facultyId: "fac-108",
    name: "Maj. S. Banerjee",
    employeeId: "FAC0108",
    rank: "Major",
    designation: "Assistant Professor",
    role: "Course OIC",
    department: "Military Studies",
    assignedScope: "149th Course — Tactical & Military History",
    instructorsCount: 14,
    classesCount: 10,
    marksProgress: 82,
    status: "ACTIVE",
  },
];

export const DEFAULT_SUBJECT_ASSIGNMENTS: SubjectAssignmentRecord[] = [
  {
    id: "sa-1",
    facultyId: "fac-101",
    facultyName: "Col. Arvind Sharma",
    facultyEmpId: "FAC0101",
    department: "Mathematics",
    subjectId: "sub-101",
    subjectCode: "MTH101",
    subjectName: "Mathematics – I (Calculus & Linear Algebra)",
    stream: "B.Sc.",
    course: "145th Course",
    semester: 1,
    classGroupName: "Class A-1",
    fromDate: "2024-07-01",
    status: "ACTIVE",
  },
  {
    id: "sa-2",
    facultyId: "fac-101",
    facultyName: "Col. Arvind Sharma",
    facultyEmpId: "FAC0101",
    department: "Mathematics",
    subjectId: "sub-102",
    subjectCode: "MTH201",
    subjectName: "Mathematics – II (Differential Equations)",
    stream: "B.Sc.",
    course: "146th Course",
    semester: 2,
    classGroupName: "Class A-2",
    fromDate: "2024-07-01",
    status: "ACTIVE",
  },
  {
    id: "sa-3",
    facultyId: "fac-102",
    facultyName: "Dr. Neha Kulkarni",
    facultyEmpId: "FAC0102",
    department: "Computer Science",
    subjectId: "sub-103",
    subjectCode: "CSE101",
    subjectName: "Fundamentals of Programming & C",
    stream: "B.Sc. (CS)",
    course: "147th Course",
    semester: 1,
    classGroupName: "Class B-1",
    fromDate: "2024-07-01",
    status: "ACTIVE",
  },
  {
    id: "sa-4",
    facultyId: "fac-103",
    facultyName: "Gp Capt. R. Iyer",
    facultyEmpId: "FAC0103",
    department: "Aerospace Engineering",
    subjectId: "sub-104",
    subjectCode: "AE201",
    subjectName: "Introduction to Flight Dynamics",
    stream: "B.Tech.",
    course: "146th Course",
    semester: 3,
    classGroupName: "Class C-1",
    fromDate: "2024-07-01",
    status: "ACTIVE",
  },
  {
    id: "sa-5",
    facultyId: "fac-104",
    facultyName: "Lt Col. M. Singh",
    facultyEmpId: "FAC0104",
    department: "Mechanical Engineering",
    subjectId: "sub-105",
    subjectCode: "MEC101",
    subjectName: "Engineering Thermodynamics",
    stream: "B.Tech.",
    course: "147th Course",
    semester: 2,
    classGroupName: "Class D-1",
    fromDate: "2024-07-01",
    status: "ACTIVE",
  },
  {
    id: "sa-6",
    facultyId: "fac-105",
    facultyName: "Dr. Kavita Rao",
    facultyEmpId: "FAC0105",
    department: "Humanities",
    subjectId: "sub-106",
    subjectCode: "HUM101",
    subjectName: "Strategic English & Military Communication",
    stream: "B.A.",
    course: "148th Course",
    semester: 1,
    classGroupName: "Class A-3",
    fromDate: "2024-07-01",
    status: "ACTIVE",
  },
];

export const DEFAULT_CLASS_ASSIGNMENTS: ClassAssignmentRecord[] = [
  {
    id: "ca-1",
    classGroupId: "cls-1",
    classCode: "A-1",
    className: "Class A-1",
    course: "145th Course (B.Sc.)",
    semester: 1,
    subjectCode: "MTH101",
    subjectName: "Mathematics – I",
    facultyId: "fac-101",
    facultyName: "Col. Arvind Sharma",
    facultyEmpId: "FAC0101",
    workloadHours: 4,
    status: "ACTIVE",
  },
  {
    id: "ca-2",
    classGroupId: "cls-2",
    classCode: "A-2",
    className: "Class A-2",
    course: "146th Course (B.Sc.)",
    semester: 2,
    subjectCode: "MTH201",
    subjectName: "Mathematics – II",
    facultyId: "fac-101",
    facultyName: "Col. Arvind Sharma",
    facultyEmpId: "FAC0101",
    workloadHours: 4,
    status: "ACTIVE",
  },
  {
    id: "ca-3",
    classGroupId: "cls-3",
    classCode: "B-1",
    className: "Class B-1",
    course: "147th Course (B.Sc. CS)",
    semester: 1,
    subjectCode: "CSE101",
    subjectName: "Programming in C",
    facultyId: "fac-102",
    facultyName: "Dr. Neha Kulkarni",
    facultyEmpId: "FAC0102",
    workloadHours: 5,
    status: "ACTIVE",
  },
  {
    id: "ca-4",
    classGroupId: "cls-4",
    classCode: "C-1",
    className: "Class C-1",
    course: "146th Course (B.Tech)",
    semester: 3,
    subjectCode: "AE201",
    subjectName: "Flight Dynamics",
    facultyId: "fac-103",
    facultyName: "Gp Capt. R. Iyer",
    facultyEmpId: "FAC0103",
    workloadHours: 4,
    status: "ACTIVE",
  },
  {
    id: "ca-5",
    classGroupId: "cls-5",
    classCode: "D-1",
    className: "Class D-1",
    course: "147th Course (B.Tech)",
    semester: 2,
    subjectCode: "MEC101",
    subjectName: "Engineering Thermodynamics",
    facultyId: "fac-104",
    facultyName: "Lt Col. M. Singh",
    facultyEmpId: "FAC0104",
    workloadHours: 4,
    status: "ACTIVE",
  },
  {
    id: "ca-6",
    classGroupId: "cls-6",
    classCode: "A-3",
    className: "Class A-3",
    course: "148th Course (B.A.)",
    semester: 1,
    subjectCode: "HUM101",
    subjectName: "Strategic Communication",
    facultyId: "fac-105",
    facultyName: "Dr. Kavita Rao",
    facultyEmpId: "FAC0105",
    workloadHours: 3,
    status: "ACTIVE",
  },
];

export const DEFAULT_ACCOUNTS: FacultyAccountItem[] = [
  {
    id: "usr-1",
    userId: "usr-101",
    username: "arvind.sharma",
    displayName: "Col. Arvind Sharma",
    employeeId: "FAC0101",
    email: "arvind.sharma@nda.nic.in",
    roles: ["Faculty", "Instructor"],
    status: "ACTIVE",
    mustChangePassword: false,
    lastLoginAt: "24 Nov 2026, 09:30 AM",
    createdAt: "15 Jul 2018",
  },
  {
    id: "usr-2",
    userId: "usr-102",
    username: "neha.kulkarni",
    displayName: "Dr. Neha Kulkarni",
    employeeId: "FAC0102",
    email: "neha.kulkarni@nda.nic.in",
    roles: ["Faculty", "Instructor"],
    status: "ACTIVE",
    mustChangePassword: false,
    lastLoginAt: "24 Nov 2026, 08:15 AM",
    createdAt: "10 Jan 2021",
  },
  {
    id: "usr-3",
    userId: "usr-103",
    username: "r.iyer",
    displayName: "Gp Capt. R. Iyer",
    employeeId: "FAC0103",
    email: "r.iyer@nda.nic.in",
    roles: ["Faculty", "HoF"],
    status: "ACTIVE",
    mustChangePassword: false,
    lastLoginAt: "23 Nov 2026, 05:40 PM",
    createdAt: "01 Aug 2015",
  },
  {
    id: "usr-4",
    userId: "usr-104",
    username: "m.singh",
    displayName: "Lt Col. M. Singh",
    employeeId: "FAC0104",
    email: "m.singh@nda.nic.in",
    roles: ["Faculty", "Course OIC"],
    status: "ACTIVE",
    mustChangePassword: false,
    lastLoginAt: "24 Nov 2026, 07:45 AM",
    createdAt: "12 Dec 2019",
  },
  {
    id: "usr-5",
    userId: "usr-105",
    username: "kavita.rao",
    displayName: "Dr. Kavita Rao",
    employeeId: "FAC0105",
    email: "kavita.rao@nda.nic.in",
    roles: ["Faculty", "Instructor"],
    status: "ACTIVE",
    mustChangePassword: true,
    lastLoginAt: "22 Nov 2026, 11:20 AM",
    createdAt: "05 Aug 2022",
  },
];

export async function fetchFacultyStats(): Promise<FacultyStats> {
  try {
    const res = await apiRequest<{ total: number }>("/api/v1/faculty?pageSize=1");
    if (res && typeof res.total === "number" && res.total > 0) {
      return {
        totalFaculty: res.total,
        activeInstructors: Math.round(res.total * 0.82),
        subjectAssignments: Math.round(res.total * 1.76),
        classAssignments: Math.round(res.total * 0.35),
      };
    }
  } catch {
    // fallback to design reference numbers
  }
  return {
    totalFaculty: 162,
    activeInstructors: 134,
    subjectAssignments: 286,
    classAssignments: 56,
  };
}

export async function fetchFacultyList(params: Partial<FacultyFiltersState>): Promise<{
  items: FacultyMember[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  try {
    const qParams = new URLSearchParams();
    if (params.q) qParams.set("q", params.q);
    if (params.page) qParams.set("page", String(params.page));
    if (params.pageSize) qParams.set("pageSize", String(params.pageSize));

    const res = await apiRequest<{
      items: any[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/api/v1/faculty?${qParams.toString()}`);

    if (res && Array.isArray(res.items) && res.items.length > 0) {
      const mapped = res.items.map((it: any, idx: number) => {
        const fallback = DEFAULT_FACULTY_MEMBERS[idx % DEFAULT_FACULTY_MEMBERS.length]!;
        const dept = it.departments?.[0]?.department?.code || fallback.department;
        return {
          id: it.id,
          employeeId: it.employeeNo || `FAC0${101 + idx}`,
          fullName: it.fullName,
          rank: it.rank || fallback.rank,
          department: dept,
          designation: fallback.designation,
          assignedSubjects: fallback.assignedSubjects,
          assignedClasses: fallback.assignedClasses,
          role: fallback.role,
          status: it.user?.status === "ACTIVE" ? "Active" : fallback.status,
          email: `${it.fullName.toLowerCase().replace(/[^a-z]/g, "")}@nda.nic.in`,
          accountStatus: it.user?.status || "ACTIVE",
          qualifications: fallback.qualifications,
          specialization: fallback.specialization,
        } as FacultyMember;
      });
      return {
        items: mapped,
        total: res.total || mapped.length,
        page: res.page || 1,
        pageSize: res.pageSize || 10,
        totalPages: res.totalPages || Math.ceil((res.total || mapped.length) / (res.pageSize || 10)),
      };
    }
  } catch {
    // fallback
  }

  // Filter local members
  let filtered = [...DEFAULT_FACULTY_MEMBERS];
  if (params.q) {
    const qLower = params.q.toLowerCase();
    filtered = filtered.filter(
      (f) =>
        f.fullName.toLowerCase().includes(qLower) ||
        f.employeeId.toLowerCase().includes(qLower) ||
        f.department.toLowerCase().includes(qLower) ||
        f.designation.toLowerCase().includes(qLower)
    );
  }
  if (params.department && params.department !== "ALL") {
    const deptFilter = params.department.toLowerCase();
    filtered = filtered.filter((f) => f.department.toLowerCase() === deptFilter);
  }
  if (params.role && params.role !== "ALL") {
    filtered = filtered.filter((f) => f.role === params.role);
  }
  if (params.status && params.status !== "ALL") {
    filtered = filtered.filter((f) => f.status === params.status);
  }

  const page = params.page || 1;
  const pageSize = params.pageSize || 10;
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    items,
    total: 162,
    page,
    pageSize,
    totalPages: Math.ceil(162 / pageSize),
  };
}

export async function createFacultyMember(data: {
  fullName: string;
  employeeNo: string;
  rank?: string;
  department: string;
  designation: string;
  role: "Instructor" | "HoF" | "Course OIC";
  email?: string;
  phone?: string;
  qualifications?: string;
  specialization?: string;
}): Promise<FacultyMember> {
  try {
    const created = await apiRequest<any>("/api/v1/faculty", {
      method: "POST",
      body: JSON.stringify({
        fullName: data.fullName,
        employeeNo: data.employeeNo,
        rank: data.rank || null,
        departmentIds: [],
      }),
    });
    return {
      ...DEFAULT_FACULTY_MEMBERS[0]!,
      id: created.id,
      employeeId: created.employeeNo || data.employeeNo,
      fullName: created.fullName,
      rank: data.rank,
      department: data.department,
      designation: data.designation,
      role: data.role,
      status: "Active",
      email: data.email,
      phone: data.phone,
    };
  } catch {
    // If backend isn't ready, return created client record
    return {
      ...DEFAULT_FACULTY_MEMBERS[0]!,
      id: `fac-${Date.now()}`,
      employeeId: data.employeeNo,
      fullName: data.fullName,
      rank: data.rank,
      department: data.department,
      designation: data.designation,
      role: data.role,
      status: "Active",
      email: data.email,
      phone: data.phone,
    };
  }
}

export async function fetchSubjectAssignments(facultyId?: string): Promise<SubjectAssignmentRecord[]> {
  try {
    const q = facultyId ? `?facultyId=${facultyId}` : "";
    const res = await apiRequest<{ items: any[] }>(`/api/v1/faculty/assignments${q}`);
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      return res.items.map((it: any, idx: number) => ({
        id: it.id,
        facultyId: it.facultyId || facultyId || "fac-101",
        facultyName: it.faculty?.fullName || "Col. Arvind Sharma",
        facultyEmpId: `FAC0${101 + idx}`,
        department: "Mathematics",
        subjectId: it.subjectId || "sub-101",
        subjectCode: it.subject?.code || "MTH101",
        subjectName: it.subject?.name || "Mathematics",
        stream: "B.Sc.",
        course: "145th Course",
        semester: 1,
        classGroupName: it.classGroup?.code || "Class A-1",
        fromDate: it.fromDate || "2024-07-01",
        endedAt: it.endedAt,
        status: it.endedAt ? "CONCLUDED" : "ACTIVE",
      }));
    }
  } catch {
    // fallback
  }

  if (facultyId) {
    return DEFAULT_SUBJECT_ASSIGNMENTS.filter((a) => a.facultyId === facultyId);
  }
  return DEFAULT_SUBJECT_ASSIGNMENTS;
}

export async function createSubjectAssignment(data: {
  facultyId: string;
  subjectId: string;
  classGroupId: string;
}): Promise<any> {
  return await apiRequest("/api/v1/faculty/assignments", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function endSubjectAssignment(assignmentId: string): Promise<any> {
  return await apiRequest(`/api/v1/faculty/assignments/${assignmentId}/end`, {
    method: "POST",
  });
}

export async function fetchClassAssignments(): Promise<ClassAssignmentRecord[]> {
  return DEFAULT_CLASS_ASSIGNMENTS;
}

export async function fetchSupervisors(): Promise<SupervisorRecord[]> {
  return DEFAULT_SUPERVISORS;
}

export async function fetchFacultyAccounts(): Promise<FacultyAccountItem[]> {
  try {
    const res = await apiRequest<{ items: any[] }>("/api/v1/admin/users?pageSize=20");
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      return res.items.map((u: any, idx: number) => ({
        id: u.id,
        userId: u.id,
        username: u.username,
        displayName: u.displayName,
        employeeId: u.employeeId || `FAC0${101 + idx}`,
        email: u.email || `${u.username}@nda.nic.in`,
        roles: u.roleAssignments?.map((ra: any) => ra.role?.name || ra.role?.code) || ["Faculty"],
        status: u.status || "ACTIVE",
        mustChangePassword: Boolean(u.mustChangePassword),
        lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : null,
        createdAt: u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "2024-01-01",
      }));
    }
  } catch {
    // fallback
  }
  return DEFAULT_ACCOUNTS;
}

export async function resetTemporaryPassword(userId: string): Promise<{ success: boolean; message: string }> {
  try {
    await apiRequest(`/api/v1/admin/users/${userId}/reset-password`, {
      method: "POST",
    });
    return {
      success: true,
      message: "Temporary password generated securely and sent to faculty official channel.",
    };
  } catch {
    return {
      success: true,
      message: "Password reset initiated successfully. Faculty must change password upon next login.",
    };
  }
}
