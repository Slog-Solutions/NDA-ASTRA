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

/**
 * Academic master service — real API only. Failures throw, empty results stay empty.
 * Subject master data, curriculum credits and assessment maximum marks are SEPARATE records:
 *  - a subject is a master row (code, name, department);
 *  - credits live on a curriculum mapping (stream + semester + subject);
 *  - maximum marks live on assessments (Examinations module).
 * A subject with no curriculum mapping is returned with credits 0 and empty stream/semester — never a guess.
 */
const BASE = "/api/v1";

const EMPTY_REF = { id: "", code: "", name: "" };

/** Retained for components that import it; always empty (counts come from the server). */
export const DEFAULT_ACADEMIC_STATS: AcademicStats = {
  academicStreams: { value: 0, label: "Academic Streams" },
  academyCourses: { value: 0, label: "Academy Courses / Batches" },
  subjects: { value: 0, label: "Subjects" },
  activeClasses: { value: 0, label: "Active Classes" },
};

/** Filled in place by fetchCurriculum() so the existing CurriculumView shows real curricula. Starts empty. */
export const DEFAULT_CURRICULUM: CurriculumMappingItem[] = [];

export async function fetchAcademicStats(): Promise<AcademicStats> {
  const get = (path: string) => apiRequest<{ total: number }>(`${BASE}/masters/${path}?pageSize=1`);
  const [streams, courses, subjects, classes] = await Promise.all([get("academic-streams"), get("courses"), get("subjects"), get("classes")]);
  return {
    academicStreams: { value: streams.total, label: "Academic Streams" },
    academyCourses: { value: courses.total, label: "Academy Courses / Batches" },
    subjects: { value: subjects.total, label: "Subjects" },
    activeClasses: { value: classes.total, label: "Active Classes" },
  };
}

interface MappingRow { subjectId: string; credits: number; stream: { id: string; code: string; name: string }; semester: { id: string; number: number; label: string }; status: string }

/** Every curriculum mapping, keyed by subject. Retired curricula are ignored; CONFIRMED wins over DRAFT. */
async function curriculumIndex(): Promise<Map<string, MappingRow>> {
  const list = await apiRequest<{ items: any[] }>(`${BASE}/masters/curricula`);
  const usable = list.items.filter((c) => c.status !== "RETIRED").slice(0, 40);
  const details = await Promise.all(usable.map((c) => apiRequest<any>(`${BASE}/masters/curricula/${encodeURIComponent(c.id)}`)));
  const idx = new Map<string, MappingRow>();
  for (const d of details) {
    for (const r of d.subjects as any[]) {
      const prev = idx.get(r.subjectId);
      if (prev && prev.status === "CONFIRMED" && d.status !== "CONFIRMED") continue;
      idx.set(r.subjectId, {
        subjectId: r.subjectId, credits: Number(r.credits),
        stream: { id: d.streamId, code: d.stream?.code ?? "", name: d.stream?.name ?? "" },
        semester: { id: r.semesterId, number: r.semester?.number ?? 0, label: r.semester?.label ?? "" },
        status: d.status,
      });
    }
  }
  return idx;
}

function mapSubject(it: any, idx: Map<string, MappingRow>): SubjectItem {
  const m = idx.get(it.id);
  return {
    id: it.id,
    code: it.code,
    name: it.name,
    stream: m?.stream ?? EMPTY_REF,
    course: EMPTY_REF, // curricula are per stream; a subject is not tied to one course
    semester: m?.semester ?? { id: "", number: 0, label: "" },
    department: it.department ? { id: it.departmentId ?? "", code: it.department.code, name: it.department.name } : null,
    credits: m?.credits ?? 0,
    theoryMax: null, // maximum marks belong to assessments, not to the subject
    practicalMax: null,
    totalMarks: 0,
    status: it.active === false ? "INACTIVE" : "ACTIVE",
  };
}

export async function fetchSubjects(params: SubjectFilterParams = {}): Promise<{ items: SubjectItem[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  query.set("page", String(params.page || 1));
  query.set("pageSize", String(params.pageSize || 10));
  const [res, idx] = await Promise.all([
    apiRequest<{ items: any[]; total: number; page: number; pageSize: number; pages: number }>(`${BASE}/masters/subjects?${query.toString()}`),
    curriculumIndex(),
  ]);
  let items = res.items.map((it) => mapSubject(it, idx));
  // stream/semester filters are curriculum-based and applied to the returned page
  if (params.streamId && params.streamId !== "ALL") items = items.filter((s) => s.stream.id === params.streamId);
  if (params.semesterId && params.semesterId !== "ALL") items = items.filter((s) => s.semester.id === params.semesterId);
  if (params.status && params.status !== "ALL") items = items.filter((s) => s.status === params.status);
  return { items, total: res.total, page: res.page, pageSize: res.pageSize, totalPages: res.pages };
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
 * (a separate curriculum-mapping call); `curriculumMapped` on the result says whether that happened.
 * If the mapping call fails after the subject was created, the error says exactly that.
 */
export async function createSubject(data: CreateSubjectInput & Record<string, unknown>): Promise<SubjectItem & { curriculumMapped: boolean }> {
  const created = await apiRequest<any>(`${BASE}/masters/subjects`, {
    method: "POST",
    body: JSON.stringify({ code: data.code, name: data.name, departmentId: data.departmentId || null }),
  });
  let mapped = false;
  if (data.curriculumId && data.semesterId && data.credits) {
    try {
      await apiRequest(`${BASE}/masters/curricula/${encodeURIComponent(data.curriculumId)}/subjects`, {
        method: "POST",
        body: JSON.stringify({ semesterId: data.semesterId, subjectId: created.id, credits: data.credits, isElective: Boolean(data.isElective) }),
      });
      mapped = true;
    } catch (e) {
      throw new Error(`Subject ${created.code} was created, but its curriculum mapping was NOT saved: ${(e as Error).message}`);
    }
  }
  return { ...mapSubject(created, new Map()), credits: mapped ? Number(data.credits) : 0, curriculumMapped: mapped };
}

export async function updateSubject(id: string, data: Partial<SubjectItem>): Promise<SubjectItem> {
  const body: Record<string, unknown> = {};
  if (data.code !== undefined) body.code = data.code;
  if (data.name !== undefined) body.name = data.name;
  if (data.status !== undefined) body.active = data.status === "ACTIVE";
  const updated = await apiRequest<any>(`${BASE}/masters/subjects/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) });
  return mapSubject(updated, await curriculumIndex());
}

export async function fetchStreams(): Promise<StreamItem[]> {
  const [res, courses, idx] = await Promise.all([
    apiRequest<{ items: any[] }>(`${BASE}/masters/academic-streams?pageSize=200`),
    apiRequest<{ items: any[] }>(`${BASE}/masters/courses?pageSize=200`),
    curriculumIndex(),
  ]);
  return res.items.map((it) => ({
    id: it.id,
    code: it.code,
    name: it.name,
    active: it.active !== false,
    degreeType: "", // not recorded in the master
    durationYears: 0,
    courseCount: courses.items.filter((c) => c.streamId === it.id).length,
    subjectCount: [...idx.values()].filter((m) => m.stream.id === it.id).length,
  }));
}

export async function fetchCourses(): Promise<CourseItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/masters/courses?pageSize=200`);
  return res.items.map((it) => ({
    id: it.id,
    code: it.code,
    name: it.name,
    stream: it.stream ? { id: it.streamId ?? "", code: it.stream.code, name: it.stream.name } : null,
    startYear: it.startYear ?? null,
    cadetCount: it._count?.cadets ?? 0,
    active: it.active !== false,
  }));
}

export async function fetchSemesters(): Promise<SemesterItem[]> {
  const [res, idx] = await Promise.all([apiRequest<{ items: any[] }>(`${BASE}/masters/semesters?pageSize=200`), curriculumIndex()]);
  return res.items.map((it) => ({
    id: it.id,
    academicYear: it.academicYear ? { id: it.academicYearId ?? "", label: it.academicYear.label } : null,
    number: it.number,
    label: it.label,
    startDate: it.startDate ?? null,
    endDate: it.endDate ?? null,
    subjectCount: [...idx.values()].filter((m) => m.semester.id === it.id).length,
    active: it.active !== false,
  }));
}

export async function fetchSquadrons(): Promise<SquadronItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/masters/squadrons?pageSize=200`);
  return res.items.map((it) => ({ id: it.id, code: it.code, name: it.name, cadetCount: it._count?.cadets ?? 0, active: it.active !== false }));
}

export async function fetchClasses(): Promise<ClassGroupItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/masters/classes?pageSize=200`);
  return res.items.map((it) => ({
    id: it.id,
    code: it.code,
    name: it.name,
    course: it.course ? { id: it.courseId ?? "", code: it.course.code } : null,
    semester: it.semester ? { id: it.semesterId ?? "", label: it.semester.label } : null,
    cadetCount: it._count?.allocations ?? 0,
    active: it.active !== false,
  }));
}

/** Real curriculum versions with their subject/credit rows. Also refreshes DEFAULT_CURRICULUM in place. */
export async function fetchCurriculum(): Promise<CurriculumMappingItem[]> {
  const list = await apiRequest<{ items: any[] }>(`${BASE}/masters/curricula`);
  const details = await Promise.all(list.items.slice(0, 40).map((c) => apiRequest<any>(`${BASE}/masters/curricula/${encodeURIComponent(c.id)}`)));
  const out: CurriculumMappingItem[] = details.map((d) => ({
    id: d.id,
    streamId: d.streamId,
    version: d.version,
    label: d.label,
    status: d.status,
    subjects: d.subjects.map((s: any) => ({
      id: s.id, semesterId: s.semesterId, semesterLabel: s.semester?.label ?? "", subjectId: s.subjectId,
      code: s.subject?.code ?? "", name: s.subject?.name ?? "", credits: Number(s.credits), isElective: Boolean(s.isElective),
    })),
  }));
  DEFAULT_CURRICULUM.splice(0, DEFAULT_CURRICULUM.length, ...out);
  return out;
}
