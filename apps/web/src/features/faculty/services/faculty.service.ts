/**
 * Faculty service — real API only. Failures throw; empty results stay empty.
 * No employee numbers, e-mail addresses, departments, supervisors or counts are invented.
 */
import { apiRequest, errorMessage } from "../../../lib/api";
import type {
  ClassAssignmentRecord,
  FacultyAccountItem,
  FacultyFiltersState,
  FacultyMember,
  FacultyStats,
  SubjectAssignmentRecord,
  SupervisorRecord,
} from "../types/faculty.types";

const BASE = "/api/v1";

/**
 * Department names for the existing drawers/filters. These are loaded from the real department master
 * (see `loadDepartmentOptions`) — the array starts empty and is filled in place, so nothing is invented.
 * TODO(frontend): components should take these as props from `useFacultyManagement().departments`.
 */
export const DEFAULT_DEPARTMENTS: string[] = [];
/** Designation is free text on the server; these are UI suggestions only and are not validated. */
export const DEFAULT_DESIGNATIONS: string[] = ["Professor", "Associate Professor", "Assistant Professor", "Visiting Lecturer", "Chief Instructor"];

interface DepartmentRow { id: string; code: string; name: string }
let departmentCache: DepartmentRow[] = [];

export async function loadDepartmentOptions(): Promise<DepartmentRow[]> {
  const res = await apiRequest<{ items: DepartmentRow[] }>(`${BASE}/masters/departments?pageSize=200`);
  departmentCache = res.items;
  DEFAULT_DEPARTMENTS.splice(0, DEFAULT_DEPARTMENTS.length, ...res.items.map((d) => d.name));
  return res.items;
}

async function departmentIdFor(name: string): Promise<string> {
  if (departmentCache.length === 0) await loadDepartmentOptions();
  const hit = departmentCache.find((d) => d.name === name || d.code === name);
  if (!hit) throw new Error(`Department "${name}" does not exist. Choose one from the department list.`);
  return hit.id;
}

const dateOnly = (v: unknown) => (v ? String(v).slice(0, 10) : "");

function mapFaculty(it: any, subjectsByFaculty: Map<string, string[]>, classesByFaculty: Map<string, string[]>): FacultyMember {
  const active = it.active !== false;
  return {
    id: it.id,
    employeeId: it.employeeNo ?? "",
    fullName: it.fullName,
    rank: it.rank ?? undefined,
    department: it.departments?.[0]?.department?.name ?? it.departments?.[0]?.department?.code ?? "",
    designation: it.designation ?? "",
    assignedSubjects: subjectsByFaculty.get(it.id) ?? [],
    assignedClasses: classesByFaculty.get(it.id) ?? [],
    role: "Instructor", // faculty records carry no HoF/OIC role; supervisor roles come from class assignments
    status: active ? "Active" : "Inactive",
    email: it.email ?? undefined,
    phone: it.phone ?? undefined,
    userId: it.userId ?? undefined,
    username: it.user?.username,
    accountStatus: it.user ? (it.user.status === "ACTIVE" ? "ACTIVE" : it.user.status === "PENDING_PASSWORD_CHANGE" ? "PENDING_PASSWORD_RESET" : "INACTIVE") : "UNLINKED",
    qualifications: it.qualifications ?? undefined,
    specialization: it.specialization ?? undefined,
    activeSubjectCount: it._count?.subjects,
  };
}

async function assignmentIndexes() {
  const [subj, cls] = await Promise.all([
    apiRequest<{ items: any[] }>(`${BASE}/faculty/assignments`),
    apiRequest<{ items: any[] }>(`${BASE}/faculty/class-assignments`),
  ]);
  const s = new Map<string, string[]>();
  for (const a of subj.items) s.set(a.facultyId, [...new Set([...(s.get(a.facultyId) ?? []), a.subject?.code].filter(Boolean))]);
  const c = new Map<string, string[]>();
  for (const a of cls.items) c.set(a.facultyId, [...new Set([...(c.get(a.facultyId) ?? []), a.classGroup?.code].filter(Boolean))]);
  return { subj: subj.items, cls: cls.items, s, c };
}

export async function fetchFacultyStats(): Promise<FacultyStats> {
  const [list, idx] = await Promise.all([apiRequest<{ total: number; items: any[] }>(`${BASE}/faculty?pageSize=200`), assignmentIndexes()]);
  return {
    totalFaculty: list.total,
    activeInstructors: list.items.filter((f) => f.active !== false && f.user?.status === "ACTIVE").length,
    subjectAssignments: idx.subj.length,
    classAssignments: idx.cls.length,
  };
}

export async function fetchFacultyList(params: Partial<FacultyFiltersState>): Promise<{ items: FacultyMember[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const q = new URLSearchParams();
  if (params.q) q.set("q", params.q);
  q.set("page", String(params.page || 1));
  q.set("pageSize", String(params.pageSize || 10));
  const [res, idx] = await Promise.all([
    apiRequest<{ items: any[]; total: number; page: number; pageSize: number; pages: number }>(`${BASE}/faculty?${q.toString()}`),
    assignmentIndexes(),
  ]);
  let items = res.items.map((it) => mapFaculty(it, idx.s, idx.c));
  // department/status filters are applied to the returned page; the API has no such filters yet
  if (params.department && params.department !== "ALL") items = items.filter((f) => f.department === params.department);
  if (params.status && params.status !== "ALL") items = items.filter((f) => f.status === params.status);
  return { items, total: res.total, page: res.page, pageSize: res.pageSize, totalPages: res.pages };
}

export interface CreateFacultyInput {
  fullName: string;
  employeeNo: string;
  rank?: string;
  department: string;
  designation: string;
  role?: "Instructor" | "HoF" | "Course OIC";
  email?: string;
  phone?: string;
  qualifications?: string;
  specialization?: string;
}

/** Creates the faculty record on the server and returns what the server stored. Throws on any failure. */
export async function createFacultyMember(data: CreateFacultyInput): Promise<FacultyMember> {
  const departmentId = await departmentIdFor(data.department);
  const created = await apiRequest<any>(`${BASE}/faculty`, {
    method: "POST",
    body: JSON.stringify({
      fullName: data.fullName,
      employeeNo: data.employeeNo || undefined,
      rank: data.rank || undefined,
      designation: data.designation || undefined,
      email: data.email || undefined,
      phone: data.phone || undefined,
      qualifications: data.qualifications || undefined,
      specialization: data.specialization || undefined,
      departmentIds: [departmentId],
    }),
  });
  return mapFaculty({ ...created, departments: [{ department: { name: data.department } }] }, new Map(), new Map());
}

export async function updateFacultyMember(id: string, data: Partial<CreateFacultyInput> & { active?: boolean }): Promise<void> {
  const body: Record<string, unknown> = { ...data };
  delete body.department;
  delete body.role;
  if (data.department) body.departmentIds = [await departmentIdFor(data.department)];
  await apiRequest(`${BASE}/faculty/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) });
}

export async function fetchSubjectAssignments(facultyId?: string): Promise<SubjectAssignmentRecord[]> {
  const q = facultyId ? `?facultyId=${encodeURIComponent(facultyId)}&activeOnly=false` : "?activeOnly=false";
  const res = await apiRequest<{ items: any[] }>(`${BASE}/faculty/assignments${q}`);
  return res.items.map((it) => ({
    id: it.id,
    facultyId: it.facultyId,
    facultyName: it.faculty?.fullName ?? "",
    facultyEmpId: it.faculty?.employeeNo ?? "",
    department: "",
    subjectId: it.subjectId,
    subjectCode: it.subject?.code ?? "",
    subjectName: it.subject?.name ?? "",
    stream: "",
    course: "",
    semester: 0,
    classGroupName: it.classGroup?.code ?? "",
    fromDate: dateOnly(it.fromDate),
    endedAt: it.endedAt ?? null,
    status: it.endedAt ? ("CONCLUDED" as const) : ("ACTIVE" as const),
  }));
}

export async function createSubjectAssignment(data: { facultyId: string; subjectId: string; classGroupId: string }): Promise<void> {
  await apiRequest(`${BASE}/faculty/assignments`, { method: "POST", body: JSON.stringify(data) });
}

export async function endSubjectAssignment(assignmentId: string): Promise<void> {
  await apiRequest(`${BASE}/faculty/assignments/${encodeURIComponent(assignmentId)}/end`, { method: "POST" });
}

export async function fetchClassAssignments(): Promise<ClassAssignmentRecord[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/faculty/class-assignments`);
  return res.items.map((a) => ({
    id: a.id,
    classGroupId: a.classGroupId,
    classCode: a.classGroup?.code ?? "",
    className: a.classGroup?.name ?? "",
    course: "",
    semester: 0,
    subjectCode: "",
    subjectName: a.role,
    facultyId: a.facultyId,
    facultyName: a.faculty?.fullName ?? "",
    facultyEmpId: a.faculty?.employeeNo ?? "",
    workloadHours: 0, // the API does not track workload; 0 means "not recorded"
    status: a.endedAt ? ("REPLACED" as const) : ("ACTIVE" as const),
  }));
}

export async function createClassAssignment(data: { facultyId: string; classGroupId: string; role: "INSTRUCTOR" | "COURSE_OIC" | "HOF" }): Promise<void> {
  await apiRequest(`${BASE}/faculty/class-assignments`, { method: "POST", body: JSON.stringify(data) });
}

export async function endClassAssignment(id: string): Promise<void> {
  await apiRequest(`${BASE}/faculty/class-assignments/${encodeURIComponent(id)}/end`, { method: "POST" });
}

/** HoF / Course-OIC responsibilities are the class assignments with those roles. */
export async function fetchSupervisors(): Promise<SupervisorRecord[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/faculty/class-assignments`);
  const sup = res.items.filter((a) => a.role === "HOF" || a.role === "COURSE_OIC");
  return sup.map((a) => ({
    id: a.id,
    facultyId: a.facultyId,
    name: a.faculty?.fullName ?? "",
    employeeId: a.faculty?.employeeNo ?? "",
    designation: "",
    role: a.role === "HOF" ? ("HoF" as const) : ("Course OIC" as const),
    department: "",
    assignedScope: a.classGroup?.code ?? "",
    instructorsCount: res.items.filter((x) => x.classGroupId === a.classGroupId && x.role === "INSTRUCTOR").length,
    classesCount: 1,
    marksProgress: 0, // not computed by this view; see the marks status overview for real progress
    status: "ACTIVE" as const,
  }));
}

const userStatus = (s: string): FacultyAccountItem["status"] =>
  s === "ACTIVE" ? "ACTIVE" : s === "LOCKED" ? "LOCKED" : s === "DISABLED" ? "INACTIVE" : s === "SUSPENDED" ? "SUSPENDED" : "INACTIVE";

export async function fetchFacultyAccounts(): Promise<FacultyAccountItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/admin/users?pageSize=100`);
  return res.items.map((u) => ({
    id: u.id,
    userId: u.id,
    username: u.username,
    displayName: u.displayName,
    employeeId: u.employeeId ?? undefined,
    email: u.email ?? undefined,
    roles: (u.roles ?? u.roleAssignments?.map((r: any) => r.role ?? r) ?? []).map((r: any) => (typeof r === "string" ? r : r.name ?? r.code)),
    status: userStatus(u.status),
    mustChangePassword: Boolean(u.mustChangePassword),
    lastLoginAt: u.lastLoginAt ?? null,
    createdAt: dateOnly(u.createdAt),
  }));
}

/**
 * Resets the credentials on the server. The temporary password is shown ONCE to the administrator, who must hand it
 * over through an approved channel; the system does not dispatch it anywhere. A failure is reported as a failure.
 */
export async function resetTemporaryPassword(userId: string): Promise<{ success: boolean; message: string; temporaryPassword?: string }> {
  try {
    const res = await apiRequest<{ temporaryPassword: string }>(`${BASE}/admin/users/${encodeURIComponent(userId)}/reset-credentials`, { method: "POST" });
    return {
      success: true,
      temporaryPassword: res.temporaryPassword,
      message: `Temporary password: ${res.temporaryPassword} - shown once. Hand it over through an approved channel; the user must change it at next sign-in.`,
    };
  } catch (e) {
    return { success: false, message: `Password was NOT reset: ${errorMessage(e)}` };
  }
}
