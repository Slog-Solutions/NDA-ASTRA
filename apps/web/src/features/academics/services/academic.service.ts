import { apiRequest } from "../../../lib/api";
import type {
  AcademicStats,
  SubjectItem,
  SubjectMapping,
  StreamItem,
  CourseItem,
  SemesterItem,
  SquadronItem,
  ClassGroupItem,
  CurriculumMappingItem,
  SubjectFilterParams,
} from "../types/academic.types";

/**
 * Academic master service. Real API only: failures throw, empty results stay empty.
 * Subject master data, curriculum credits and assessment maximum marks are SEPARATE records:
 *  - a subject is a master row (code, name, department, active);
 *  - credits live on a curriculum mapping (stream + semester + subject);
 *  - maximum marks live on assessments (Examinations module).
 * A subject with no curriculum mapping has NO stream, semester or credits (this is not "0 credits").
 */
const BASE = "/api/v1";

/** Retained for components that import it; always empty (counts come from the server). */
export const DEFAULT_ACADEMIC_STATS: AcademicStats = {
  academicStreams: { value: 0, label: "Academic Streams" },
  academyCourses: { value: 0, label: "Academy Courses / Batches" },
  subjects: { value: 0, label: "Subjects" },
  activeClasses: { value: 0, label: "Active Classes" },
};

/** Every number is a server count. Classes are counted as ACTIVE only; the others count every master row. */
export async function fetchAcademicStats(): Promise<AcademicStats> {
  const get = (path: string, extra = "") => apiRequest<{ total: number }>(`${BASE}/masters/${path}?pageSize=1${extra}`);
  const [streams, courses, subjects, classes] = await Promise.all([
    get("academic-streams"),
    get("courses"),
    get("subjects"),
    get("classes", "&active=true"),
  ]);
  return {
    academicStreams: { value: streams.total, label: "Academic Streams" },
    academyCourses: { value: courses.total, label: "Academy Courses / Batches" },
    subjects: { value: subjects.total, label: "Subjects" },
    activeClasses: { value: classes.total, label: "Active Classes" },
  };
}

type Index = Map<string, SubjectMapping[]>;

let indexCache: { at: number; value: Promise<Index> } | null = null;
/** Call after any curriculum / subject write so the next read is fresh. */
export function invalidateCurriculumCache() { indexCache = null; }

/** Cached for 20 s: filter and page changes must not re-download every curriculum. */
function curriculumIndex(): Promise<Index> {
  if (indexCache && Date.now() - indexCache.at < 20_000) return indexCache.value;
  const value = buildCurriculumIndex();
  indexCache = { at: Date.now(), value };
  value.catch(() => { if (indexCache?.value === value) indexCache = null; });
  return value;
}

/** Every placement of every subject across all non-retired curricula (a subject may sit in several streams). */
async function buildCurriculumIndex(): Promise<Index> {
  const list = await apiRequest<{ items: any[] }>(`${BASE}/masters/curricula`);
  const usable = list.items.filter((c) => c.status !== "RETIRED");
  const details = await Promise.all(usable.map((c) => apiRequest<any>(`${BASE}/masters/curricula/${encodeURIComponent(c.id)}`)));
  const idx: Index = new Map();
  for (const d of details) {
    for (const r of d.subjects as any[]) {
      const m: SubjectMapping = {
        rowId: r.id,
        curriculumId: d.id,
        curriculumLabel: d.label,
        curriculumVersion: d.version,
        curriculumStatus: d.status,
        stream: { id: d.streamId, code: d.stream?.code ?? "", name: d.stream?.name ?? "" },
        semester: { id: r.semesterId, number: r.semester?.number ?? 0, label: r.semester?.label ?? "" },
        credits: Number(r.credits),
        isElective: Boolean(r.isElective),
      };
      const arr = idx.get(r.subjectId) ?? [];
      arr.push(m);
      idx.set(r.subjectId, arr);
    }
  }
  // CONFIRMED placements first so the primary one shown in the table is the authoritative one
  for (const arr of idx.values()) arr.sort((x, y) => Number(y.curriculumStatus === "CONFIRMED") - Number(x.curriculumStatus === "CONFIRMED"));
  return idx;
}

function mapSubject(it: any, idx: Index): SubjectItem {
  return {
    id: it.id,
    code: it.code,
    name: it.name,
    department: it.department ? { id: it.departmentId ?? "", code: it.department.code, name: it.department.name } : null,
    status: it.active === false ? "INACTIVE" : "ACTIVE",
    mappings: idx.get(it.id) ?? [],
  };
}

/** Fetches ALL subjects (the master is small), filters the full set, then pages locally so totals are exact. */
export async function fetchSubjects(
  params: SubjectFilterParams = {},
): Promise<{ items: SubjectItem[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const idx = await curriculumIndex();
  const raw: any[] = [];
  for (let p = 1; ; p++) {
    const qs = new URLSearchParams({ page: String(p), pageSize: "200" });
    if (params.q) qs.set("q", params.q);
    const r = await apiRequest<{ items: any[]; pages: number }>(`${BASE}/masters/subjects?${qs.toString()}`);
    raw.push(...r.items);
    if (p >= r.pages || r.items.length === 0) break;
  }
  const on = (v?: string) => (v && v !== "ALL" ? v : undefined);
  let items = raw.map((it) => mapSubject(it, idx));
  if (on(params.status)) items = items.filter((s) => s.status === params.status);
  if (on(params.departmentId)) items = items.filter((s) => s.department?.id === params.departmentId);
  if (on(params.streamId)) items = items.filter((s) => s.mappings.some((m) => m.stream.id === params.streamId));
  if (on(params.semesterId)) items = items.filter((s) => s.mappings.some((m) => m.semester.id === params.semesterId));
  if (params.mapping === "MAPPED") items = items.filter((s) => s.mappings.length > 0);
  if (params.mapping === "UNMAPPED") items = items.filter((s) => s.mappings.length === 0);
  const pageSize = params.pageSize || 10;
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(params.page || 1, totalPages);
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total, page, pageSize, totalPages };
}

export interface CreateSubjectInput {
  code: string;
  name: string;
  departmentId?: string;
  /** To record credits the subject must be mapped into a DRAFT curriculum for a semester. */
  curriculumId?: string;
  semesterId?: string;
  credits?: number;
  isElective?: boolean;
}

/**
 * Creates the subject master row. Credits are persisted ONLY when curriculumId + semesterId + credits are all given
 * (a separate curriculum-mapping call). If the mapping call fails after the subject was created, the error says exactly that.
 */
export async function createSubject(data: CreateSubjectInput): Promise<{ id: string; code: string; curriculumMapped: boolean }> {
  const created = await apiRequest<any>(`${BASE}/masters/subjects`, {
    method: "POST",
    body: JSON.stringify({ code: data.code, name: data.name, departmentId: data.departmentId || null }),
  });
  let mapped = false;
  if (data.curriculumId && data.semesterId && data.credits) {
    try {
      await mapSubjectToCurriculum(created.id, data.curriculumId, data.semesterId, data.credits, Boolean(data.isElective));
      mapped = true;
    } catch (e) {
      throw new Error(`Subject ${created.code} was created, but its curriculum mapping was NOT saved: ${(e as Error).message}`);
    }
  }
  return { id: created.id, code: created.code, curriculumMapped: mapped };
}

export async function updateSubject(
  id: string,
  data: { code?: string; name?: string; departmentId?: string | null; active?: boolean },
): Promise<void> {
  await apiRequest<any>(`${BASE}/masters/subjects/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(data) });
}

export async function fetchDepartments(): Promise<{ id: string; code: string; name: string }[]> {
  const r = await apiRequest<{ items: { id: string; code: string; name: string }[] }>(`${BASE}/masters/departments?pageSize=200`);
  return r.items;
}

export interface CurriculumOption {
  id: string;
  label: string;
  version: number;
  status: string;
  stream: { code: string; name: string };
}
export async function fetchCurriculumOptions(): Promise<CurriculumOption[]> {
  const r = await apiRequest<{ items: any[] }>(`${BASE}/masters/curricula`);
  return r.items.map((c) => ({ id: c.id, label: c.label, version: c.version, status: c.status, stream: c.stream }));
}

/** Places a subject in a DRAFT curriculum (the only place credits are stored). */
export async function mapSubjectToCurriculum(subjectId: string, curriculumId: string, semesterId: string, credits: number, isElective: boolean) {
  return apiRequest(`${BASE}/masters/curricula/${encodeURIComponent(curriculumId)}/subjects`, {
    method: "POST",
    body: JSON.stringify({ semesterId, subjectId, credits, isElective }),
  });
}
export async function updateMappingCredits(curriculumId: string, rowId: string, credits: number, isElective: boolean) {
  return apiRequest(`${BASE}/masters/curricula/${encodeURIComponent(curriculumId)}/subjects/${encodeURIComponent(rowId)}`, {
    method: "PATCH",
    body: JSON.stringify({ credits, isElective }),
  });
}

export async function fetchStreams(): Promise<StreamItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/masters/academic-streams?pageSize=200`);
  return res.items.map((it) => ({
    id: it.id, code: it.code, name: it.name, active: it.active !== false,
    degreeType: "", durationYears: 0, courseCount: 0, subjectCount: 0,
  }));
}

export async function fetchCourses(): Promise<CourseItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/masters/courses?pageSize=200`);
  return res.items.map((it) => ({
    id: it.id, code: it.code, name: it.name,
    stream: it.stream ? { id: it.streamId ?? "", code: it.stream.code, name: it.stream.name } : null,
    startYear: it.startYear ?? null, cadetCount: 0, active: it.active !== false,
  }));
}

export async function fetchSemesters(): Promise<SemesterItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/masters/semesters?pageSize=200`);
  return res.items.map((it) => ({
    id: it.id,
    academicYear: it.academicYear ? { id: it.academicYearId ?? "", label: it.academicYear.label } : null,
    number: it.number, label: it.label, startDate: it.startDate ?? null, endDate: it.endDate ?? null,
    subjectCount: 0, active: true,
  }));
}

export async function fetchSquadrons(): Promise<SquadronItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/masters/squadrons?pageSize=200`);
  return res.items.map((it) => ({ id: it.id, code: it.code, name: it.name, cadetCount: 0, active: it.active !== false }));
}

export async function fetchClasses(): Promise<ClassGroupItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/masters/classes?pageSize=200`);
  return res.items.map((it) => ({
    id: it.id, code: it.code, name: it.name,
    course: it.course ? { id: it.courseId ?? "", code: it.course.code } : null,
    semester: it.semester ? { id: it.semesterId ?? "", label: it.semester.label } : null,
    cadetCount: it._count?.allocations ?? 0, active: it.active !== false,
  }));
}

/** Real curriculum versions with their subject/credit rows. */
export async function fetchCurriculum(): Promise<CurriculumMappingItem[]> {
  const list = await apiRequest<{ items: any[] }>(`${BASE}/masters/curricula`);
  const details = await Promise.all(list.items.map((c) => apiRequest<any>(`${BASE}/masters/curricula/${encodeURIComponent(c.id)}`)));
  return details.map((d) => ({
    id: d.id, streamId: d.streamId, version: d.version, label: d.label, status: d.status,
    subjects: d.subjects.map((s: any) => ({
      id: s.id, semesterId: s.semesterId, semesterLabel: s.semester?.label ?? "", subjectId: s.subjectId,
      code: s.subject?.code ?? "", name: s.subject?.name ?? "", credits: Number(s.credits), isElective: Boolean(s.isElective),
    })),
  }));
}
