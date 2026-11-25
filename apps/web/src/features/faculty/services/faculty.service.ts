/**
 * Faculty service: real API only. Failures throw; empty results stay empty.
 * Everything the screens show (department, role, streams, classes, counts) is DERIVED from the server's records:
 *  - a "subject assignment" is (faculty, subject, class group);
 *  - a "class assignment" is (faculty, class group, role INSTRUCTOR | COURSE_OIC | HOF) and is a separate record type;
 *  - a person's role is the highest class role they hold, otherwise Instructor;
 *  - stream and course come from the class group's course.
 */
import { apiRequest } from "../../../lib/api";
import type {
  ClassAssignment, ClassRef, ClassRole, Dept, DerivedRole, FacultyRow, FacultySnapshot,
  RoleOption, SubjectAssignment, UserAccount,
} from "../types/faculty.types";

const BASE = "/api/v1";

async function all<T = any>(path: string): Promise<T[]> {
  const out: T[] = [];
  const sep = path.includes("?") ? "&" : "?";
  for (let p = 1; ; p++) {
    const r = await apiRequest<{ items: T[]; pages: number }>(`${BASE}${path}${sep}page=${p}&pageSize=200`);
    out.push(...r.items);
    if (p >= r.pages || r.items.length === 0) break;
  }
  return out;
}

const dateOnly = (v: unknown) => (v ? String(v).slice(0, 10) : "");
const ROLE_RANK: Record<ClassRole, number> = { HOF: 3, COURSE_OIC: 2, INSTRUCTOR: 1 };
const ROLE_LABEL: Record<ClassRole, DerivedRole> = { HOF: "HoF", COURSE_OIC: "Course OIC", INSTRUCTOR: "Instructor" };
export const roleLabel = (r: ClassRole) => ROLE_LABEL[r];

let cache: { at: number; value: Promise<FacultySnapshot> } | null = null;
export function invalidateFaculty() { cache = null; }

/** One consistent snapshot of faculty + assignments + the masters needed to resolve them. Cached 15 s. */
export function loadFacultySnapshot(): Promise<FacultySnapshot> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  const value = build();
  cache = { at: Date.now(), value };
  value.catch(() => { if (cache?.value === value) cache = null; });
  return value;
}

async function build(): Promise<FacultySnapshot> {
  const [fac, subjA, clsA, classesRaw, coursesRaw, streamsRaw, depts, subjects] = await Promise.all([
    all(`/faculty`),
    apiRequest<{ items: any[] }>(`${BASE}/faculty/assignments?activeOnly=false`),
    apiRequest<{ items: any[] }>(`${BASE}/faculty/class-assignments?activeOnly=false`),
    all(`/masters/classes`),
    all(`/masters/courses`),
    all(`/masters/academic-streams`),
    all<Dept>(`/masters/departments`),
    all(`/masters/subjects`),
  ]);
  const streamName = new Map(streamsRaw.map((s) => [s.id, s.name as string]));
  const courses = coursesRaw.map((c) => ({ id: c.id as string, code: c.code as string, name: c.name as string, streamId: (c.streamId ?? null) as string | null }));
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const classes: ClassRef[] = classesRaw.map((c) => {
    const course = courseById.get(c.courseId);
    return {
      id: c.id, code: c.code, name: c.name, active: c.active !== false,
      courseId: c.courseId ?? null, courseCode: course?.code ?? null,
      streamId: course?.streamId ?? null, streamName: course?.streamId ? streamName.get(course.streamId) ?? null : null,
      semesterLabel: c.semester?.label ?? null,
    };
  });
  const classById = new Map(classes.map((c) => [c.id, c]));
  const deptById = new Map(depts.map((d) => [d.id, d]));

  const subjectAssignments: SubjectAssignment[] = subjA.items.map((a) => {
    const c = classById.get(a.classGroupId);
    return {
      id: a.id, facultyId: a.facultyId, facultyName: a.faculty?.fullName ?? "", employeeNo: null,
      subjectId: a.subjectId, subjectCode: a.subject?.code ?? "", subjectName: a.subject?.name ?? "",
      classGroupId: a.classGroupId, classCode: a.classGroup?.code ?? c?.code ?? "",
      courseCode: c?.courseCode ?? null, streamName: c?.streamName ?? null, semesterLabel: c?.semesterLabel ?? null,
      fromDate: dateOnly(a.fromDate), endedAt: a.endedAt ?? null,
    };
  });
  const classAssignments: ClassAssignment[] = clsA.items.map((a) => {
    const c = classById.get(a.classGroupId);
    return {
      id: a.id, facultyId: a.facultyId, facultyName: a.faculty?.fullName ?? "", employeeNo: null,
      classGroupId: a.classGroupId, classCode: a.classGroup?.code ?? c?.code ?? "", className: a.classGroup?.name ?? c?.name ?? "",
      courseCode: c?.courseCode ?? null, streamName: c?.streamName ?? null, semesterLabel: c?.semesterLabel ?? null,
      role: a.role as ClassRole, fromDate: dateOnly(a.fromDate), endedAt: a.endedAt ?? null,
    };
  });

  const empById = new Map(fac.map((f) => [f.id, f.employeeNo ?? null]));
  for (const a of subjectAssignments) a.employeeNo = empById.get(a.facultyId) ?? null;
  for (const a of classAssignments) a.employeeNo = empById.get(a.facultyId) ?? null;

  const faculty: FacultyRow[] = fac.map((f) => {
    const subjects = subjectAssignments.filter((a) => a.facultyId === f.id && !a.endedAt);
    const classesA = classAssignments.filter((a) => a.facultyId === f.id && !a.endedAt);
    const top = classesA.reduce<ClassRole | null>((best, a) => (!best || ROLE_RANK[a.role] > ROLE_RANK[best] ? a.role : best), null);
    const classIds = new Set([...subjects.map((s) => s.classGroupId), ...classesA.map((c) => c.classGroupId)]);
    const refs = [...classIds].map((id) => classById.get(id)).filter(Boolean) as ClassRef[];
    return {
      id: f.id, employeeNo: f.employeeNo ?? null, fullName: f.fullName, rank: f.rank ?? null, designation: f.designation ?? null,
      email: f.email ?? null, phone: f.phone ?? null, qualifications: f.qualifications ?? null, specialization: f.specialization ?? null,
      active: f.active !== false,
      departments: (f.departments ?? []).map((d: any) => deptById.get(d.departmentId) ?? { id: d.departmentId, code: d.department?.code ?? "", name: d.department?.code ?? "" }),
      userId: f.userId ?? null, username: f.user?.username ?? null, accountStatus: f.user?.status ?? null,
      subjects, classes: classesA,
      role: top ? ROLE_LABEL[top] : "Instructor",
      streamIds: [...new Set(refs.map((r) => r.streamId).filter(Boolean) as string[])],
      courseIds: [...new Set(refs.map((r) => r.courseId).filter(Boolean) as string[])],
    };
  });

  return {
    faculty, subjectAssignments, classAssignments, classes,
    streams: streamsRaw.map((s) => ({ id: s.id, name: s.name })),
    courses, departments: depts,
    subjects: subjects.map((s) => ({ id: s.id, code: s.code, name: s.name, active: s.active !== false })),
    truncated: subjA.items.length >= 500 || clsA.items.length >= 500,
  };
}

/* ───────────── writes (each invalidates the snapshot) ───────────── */
const w = async <T,>(p: Promise<T>) => { const r = await p; invalidateFaculty(); return r; };

export interface FacultyInput {
  fullName: string; employeeNo?: string; rank?: string; designation?: string; email?: string; phone?: string;
  qualifications?: string; specialization?: string; departmentIds: string[]; active?: boolean;
}
const clean = (d: FacultyInput) => {
  const b: Record<string, unknown> = { fullName: d.fullName, departmentIds: d.departmentIds };
  for (const k of ["employeeNo", "rank", "designation", "email", "phone", "qualifications", "specialization"] as const) if (d[k]?.trim()) b[k] = d[k]!.trim();
  return b;
};
export const createFaculty = (d: FacultyInput) => w(apiRequest<any>(`${BASE}/faculty`, { method: "POST", body: JSON.stringify(clean(d)) }));
export const updateFaculty = (id: string, d: FacultyInput) =>
  w(apiRequest<any>(`${BASE}/faculty/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ ...clean(d), active: d.active ?? true }) }));

export const createSubjectAssignment = (b: { facultyId: string; subjectId: string; classGroupId: string }) =>
  w(apiRequest(`${BASE}/faculty/assignments`, { method: "POST", body: JSON.stringify(b) }));
export const endSubjectAssignment = (id: string) => w(apiRequest(`${BASE}/faculty/assignments/${encodeURIComponent(id)}/end`, { method: "POST" }));
export const createClassAssignment = (b: { facultyId: string; classGroupId: string; role: ClassRole }) =>
  w(apiRequest(`${BASE}/faculty/class-assignments`, { method: "POST", body: JSON.stringify(b) }));
export const endClassAssignment = (id: string) => w(apiRequest(`${BASE}/faculty/class-assignments/${encodeURIComponent(id)}/end`, { method: "POST" }));

/* ───────────── accounts ───────────── */
export async function fetchAccounts(): Promise<UserAccount[]> {
  const users = await all(`/admin/users`);
  return users
    .filter((u) => u.faculty?.id)
    .map((u) => ({
      id: u.id, username: u.username, displayName: u.displayName, employeeId: u.employeeId ?? null, email: u.email ?? null,
      status: u.status, mustChangePassword: Boolean(u.mustChangePassword), lastLoginAt: u.lastLoginAt ?? null,
      roles: (u.roleAssignments ?? []).map((r: any) => ({ code: r.role.code, name: r.role.name })), facultyId: u.faculty.id,
    }));
}
export async function fetchRoles(): Promise<RoleOption[]> {
  const r = await apiRequest<{ roles: RoleOption[] }>(`${BASE}/admin/roles`);
  return r.roles;
}
/** Returns the one-time temporary password. The caller must show it once and never store it. */
export const createLogin = (facultyId: string, username: string) =>
  w(apiRequest<{ username: string; temporaryPassword: string }>(`${BASE}/faculty/${encodeURIComponent(facultyId)}/create-login`, { method: "POST", body: JSON.stringify({ username }) }));
export const resetCredentials = (userId: string) =>
  apiRequest<{ temporaryPassword: string }>(`${BASE}/admin/users/${encodeURIComponent(userId)}/reset-credentials`, { method: "POST" });
export const setAccountStatus = (userId: string, status: "ACTIVE" | "DISABLED", reason: string) =>
  w(apiRequest(`${BASE}/admin/users/${encodeURIComponent(userId)}/status`, { method: "POST", body: JSON.stringify({ status, reason }) }));
export const setAccountRoles = (userId: string, roleCodes: string[]) =>
  w(apiRequest(`${BASE}/admin/users/${encodeURIComponent(userId)}/roles`, { method: "PUT", body: JSON.stringify({ roleCodes }) }));
