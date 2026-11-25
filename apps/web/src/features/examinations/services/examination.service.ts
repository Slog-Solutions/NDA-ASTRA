/**
 * Examination service: real API only. Failures throw; empty stays empty.
 * Facts about the backend model that the screens rely on:
 *  - a schedule has NO status other than published / draft, and no code; its maximum marks come from a linked assessment;
 *  - an assessment carries the maximum marks, weightage and the lifecycle PLANNED > OPEN > CLOSED > LOCKED (or CANCELLED);
 *  - theory/practical maxima are not modelled anywhere, so they are never shown.
 */
import { apiRequest } from "../../../lib/api";
import type { AssessmentRow, AssessmentStatus, ExamSnapshot, ExamTypeRow, ScheduleRow } from "../types/examination.types";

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

let cache: { at: number; value: Promise<ExamSnapshot> } | null = null;
export const invalidateExams = () => { cache = null; };

export function loadExamSnapshot(): Promise<ExamSnapshot> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  const value = build();
  cache = { at: Date.now(), value };
  value.catch(() => { if (cache?.value === value) cache = null; });
  return value;
}

async function build(): Promise<ExamSnapshot> {
  const [types, sched, assess, classes, courses, streams, years, semesters, subjects] = await Promise.all([
    all(`/masters/examination-types`),
    apiRequest<{ items: any[] }>(`${BASE}/examination-schedules`),
    all(`/assessments`),
    all(`/masters/classes`),
    all(`/masters/courses`),
    all(`/masters/academic-streams`),
    all(`/masters/academic-years`),
    all(`/masters/semesters`),
    all(`/masters/subjects`),
  ]);
  const streamName = new Map(streams.map((s) => [s.id as string, s.name as string]));
  const courseById = new Map(courses.map((c) => [c.id as string, c]));
  const classById = new Map(classes.map((c) => [c.id as string, c]));
  const semById = new Map(semesters.map((s) => [s.id as string, s]));
  const yearLabel = new Map(years.map((y) => [y.id as string, y.label as string]));
  const subjById = new Map(subjects.map((s) => [s.id as string, s]));
  const assessById = new Map(assess.map((a) => [a.id as string, a]));

  const ctx = (classId: string | null, semesterId: string | null) => {
    const cls = classId ? classById.get(classId) : undefined;
    const course = cls?.courseId ? courseById.get(cls.courseId) : undefined;
    const semId = semesterId ?? cls?.semesterId ?? null;
    const sem = semId ? semById.get(semId) : undefined;
    return {
      courseId: course?.id ?? null, courseCode: course?.code ?? null,
      streamId: course?.streamId ?? null, streamName: course?.streamId ? streamName.get(course.streamId) ?? null : null,
      semesterId: semId, semesterLabel: sem?.label ?? null,
      academicYearId: sem?.academicYearId ?? null, academicYearLabel: sem?.academicYearId ? yearLabel.get(sem.academicYearId) ?? null : null,
    };
  };

  const schedules: ScheduleRow[] = sched.items.map((s) => {
    const subj = s.subjectId ? subjById.get(s.subjectId) : undefined;
    const a = s.assessmentId ? assessById.get(s.assessmentId) : undefined;
    return {
      id: s.id, title: s.title, examTypeId: s.examTypeId, examTypeName: s.examType?.name ?? "",
      subjectId: s.subjectId ?? null, subjectCode: s.subject?.code ?? subj?.code ?? null, subjectName: subj?.name ?? null,
      classGroupId: s.classGroupId ?? null, classCode: s.classGroup?.code ?? null,
      ...ctx(s.classGroupId ?? null, s.semesterId ?? null),
      assessmentId: s.assessmentId ?? null, maxMarks: a ? Number(a.maxMarks) : null,
      startsAt: s.startsAt, endsAt: s.endsAt, venue: s.venue ?? null, notes: s.notes ?? null,
      published: !!s.published, publishedAt: s.publishedAt ?? null,
    };
  });

  const assessments: AssessmentRow[] = assess.map((a) => {
    const c = a.classGroup;
    const stream = c?.course?.stream;
    return {
      id: a.id, title: a.title, category: a.category ?? null,
      subjectId: a.subjectId, subjectCode: a.subject?.code ?? "", subjectName: a.subject?.name ?? "",
      classGroupId: a.classGroupId, classCode: c?.code ?? "",
      courseId: c?.course?.id ?? null, courseCode: c?.course?.code ?? null,
      streamId: stream?.id ?? null, streamName: stream?.name ?? null,
      semesterId: a.semesterId, semesterLabel: a.semester?.label ?? "",
      academicYearId: a.semester?.academicYear?.id ?? null, academicYearLabel: a.semester?.academicYear?.label ?? null,
      examTypeId: a.examTypeId, examTypeName: a.examType?.name ?? "",
      maxMarks: Number(a.maxMarks), weightage: Number(a.weightage), status: a.status as AssessmentStatus, version: a.version ?? 1,
      entryOpensAt: a.entryOpensAt ?? null, entryClosesAt: a.entryClosesAt ?? null, autoLockAt: a.autoLockAt ?? null,
    };
  });

  return {
    examTypes: types.map((t): ExamTypeRow => ({ id: t.id, code: t.code, name: t.name, active: t.active !== false })),
    streams: streams.map((s) => ({ id: s.id, name: s.name })),
    courses: courses.map((c) => ({ id: c.id, code: c.code, name: c.name, streamId: c.streamId ?? null })),
    years: years.map((y) => ({ id: y.id, label: y.label })),
    semesters: semesters.map((s) => ({ id: s.id, label: s.label, academicYearId: s.academicYearId ?? null })),
    classes: classes.map((c) => ({ id: c.id, code: c.code, name: c.name, active: c.active !== false, courseId: c.courseId ?? null, semesterId: c.semesterId ?? null })),
    subjects: subjects.map((s) => ({ id: s.id, code: s.code, name: s.name, active: s.active !== false })),
    schedules, assessments,
    schedulesTruncated: sched.items.length >= 500,
  };
}

/* ───────────── writes ───────────── */
const w = async <T,>(p: Promise<T>) => { const r = await p; invalidateExams(); return r; };

export interface ScheduleInput {
  examTypeId: string; title: string; startsAt: string; endsAt: string;
  classGroupId?: string | null; subjectId?: string | null; semesterId?: string | null; assessmentId?: string | null;
  venue?: string | null; notes?: string | null; reason?: string;
}
/** `startsAt` / `endsAt` are "YYYY-MM-DDTHH:mm" with no zone: the server reads them as Asia/Kolkata. */
export const createSchedule = (b: ScheduleInput) => w(apiRequest<any>(`${BASE}/examination-schedules`, { method: "POST", body: JSON.stringify(b) }));
export const updateSchedule = (id: string, b: Partial<ScheduleInput>) => w(apiRequest<any>(`${BASE}/examination-schedules/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(b) }));
export const deleteSchedule = (id: string, reason: string) => w(apiRequest<any>(`${BASE}/examination-schedules/${encodeURIComponent(id)}`, { method: "DELETE", body: JSON.stringify({ reason }) }));
export const setSchedulePublished = (id: string, publish: boolean, reason?: string) =>
  w(apiRequest<any>(`${BASE}/examination-schedules/${encodeURIComponent(id)}/${publish ? "publish" : "unpublish"}`, { method: "POST", body: JSON.stringify(reason ? { reason } : {}) }));

export interface AssessmentInput {
  subjectId: string; classGroupId: string; semesterId: string; examTypeId: string; title: string;
  category?: string; maxMarks: number; weightage: number;
}
export const createAssessment = (b: AssessmentInput) => w(apiRequest<any>(`${BASE}/assessments`, { method: "POST", body: JSON.stringify(b) }));
export const amendAssessment = (id: string, b: { maxMarks?: number; weightage?: number; reason: string }) =>
  w(apiRequest<any>(`${BASE}/assessments/${encodeURIComponent(id)}/amendments`, { method: "POST", body: JSON.stringify(b) }));
export const setAssessmentStatus = (id: string, status: AssessmentStatus, reason?: string) =>
  w(apiRequest<any>(`${BASE}/assessments/${encodeURIComponent(id)}/status`, { method: "POST", body: JSON.stringify({ status, ...(reason ? { reason } : {}) }) }));

/* ───────────── IST helpers ───────────── */
const TZ = "Asia/Kolkata";
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...o });
export const istDate = (iso: string) => fmt({ day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso));
export const istDay = (iso: string) => fmt({ weekday: "short" }).format(new Date(iso));
export const istTime = (iso: string) => fmt({ hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
export const istDateTime = (iso: string) => `${istDate(iso)}, ${istTime(iso)}`;
/** "YYYY-MM-DDTHH:mm" in IST for a datetime-local input. */
export const istInput = (iso: string) => {
  const p = Object.fromEntries(fmt({ year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
};
export const duration = (a: string, b: string) => {
  const m = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000);
  const h = Math.floor(m / 60), r = m % 60;
  return h && r ? `${h} h ${r} min` : h ? `${h} h` : `${r} min`;
};
