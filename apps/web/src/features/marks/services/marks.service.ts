/**
 * Marks service: real API only. Failures throw; nothing is invented.
 * Counting unit for the dashboard cards is the ASSESSMENT (one subject, one class, one component), because that is
 * what the server tracks entry, submission and lock state for.
 */
import { apiRequest } from "../../../lib/api";
import type {
  AssessmentLite, AuditRow, CorrectionRow, EntryStatus, LockRow, MarksLookups, MarksSnapshot, Roster, StatusRow,
} from "../types/marks.types";

const BASE = "/api/v1";
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

async function all<T = any>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let p = 1; ; p++) {
    const r = await apiRequest<{ items: T[]; pages: number }>(`${BASE}${path}?page=${p}&pageSize=200`);
    out.push(...r.items);
    if (p >= r.pages || r.items.length === 0) break;
  }
  return out;
}

let cache: { at: number; value: Promise<MarksSnapshot> } | null = null;
export const invalidateMarks = () => { cache = null; };
export function loadMarksSnapshot(): Promise<MarksSnapshot> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  const value = build();
  cache = { at: Date.now(), value };
  value.catch(() => { if (cache?.value === value) cache = null; });
  return value;
}

async function build(): Promise<MarksSnapshot> {
  // assessments are the authority (server-scoped to what this user may see); masters only add context for the filters
  const list = await apiRequest<{ items: any[] }>(`${BASE}/marks/assessments`);
  let m: MarksLookups = { years: [], streams: [], courses: [], semesters: [], classes: [], subjects: [], mastersLoaded: false };
  let schedules: any[] = [];
  try {
    const [years, streams, courses, semesters, classes, subjects, schedRes] = await Promise.all([
      all("/masters/academic-years"),
      all("/masters/academic-streams"),
      all("/masters/courses"),
      all("/masters/semesters"),
      all("/masters/classes"),
      all("/masters/subjects"),
      apiRequest<{ items: any[] }>(`${BASE}/examinations/schedules`).catch(() => ({ items: [] })),
    ]);
    schedules = schedRes.items ?? [];
    m = {
      years: years.map((y) => ({ id: y.id, label: y.label, isCurrent: !!y.isCurrent })),
      streams: streams.map((s) => ({ id: s.id, name: s.name })),
      courses: courses.map((c) => ({ id: c.id, code: c.code, name: c.name, streamId: c.streamId ?? null })),
      semesters: semesters.map((s) => ({ id: s.id, label: s.label, academicYearId: s.academicYearId ?? null })),
      classes: classes.map((c) => ({ id: c.id, code: c.code, name: c.name, courseId: (c.courseId ?? null) as string | null })),
      subjects: subjects.map((s) => ({ id: s.id, code: s.code, name: s.name })),
      mastersLoaded: true,
    };
  } catch { /* the filters degrade to assessment-derived options */ }
  const classCourse = new Map(m.classes.map((c) => [c.id, c.courseId]));
  const courseById = new Map(m.courses.map((c) => [c.id, c]));
  const streamById = new Map(m.streams.map((s) => [s.id, s]));
  const semYear = new Map(m.semesters.map((s) => [s.id, s]));

  const findSchedule = (a: any) =>
    schedules.find((s) => s.assessmentId === a.id) ??
    schedules.find(
      (s) =>
        !s.assessmentId &&
        s.subjectId === a.subjectId &&
        s.classGroupId === a.classGroupId &&
        s.examTypeId === a.examTypeId &&
        (!s.semesterId || s.semesterId === a.semesterId),
    ) ??
    null;

  const assessments: AssessmentLite[] = list.items
    .filter((a) => a.status !== "CANCELLED")
    .map((a) => {
      const courseId = classCourse.get(a.classGroupId) ?? null;
      const course = courseId ? courseById.get(courseId) : undefined;
      const streamId = course?.streamId ?? null;
      const stream = streamId ? streamById.get(streamId) : undefined;
      const sem = semYear.get(a.semesterId);
      const sched = findSchedule(a);
      return {
        id: a.id, title: a.title, subjectId: a.subjectId, subjectCode: a.subject?.code ?? "", subjectName: a.subject?.name ?? "",
        classGroupId: a.classGroupId, classCode: a.classGroup?.code ?? "", className: a.classGroup?.name ?? "",
        examTypeId: a.examTypeId, examTypeName: a.examType?.name ?? "", semesterId: a.semesterId,
        maxMarks: Number(a.maxMarks), status: a.status, entryOpensAt: a.entryOpensAt ?? null, entryClosesAt: a.entryClosesAt ?? null, autoLockAt: a.autoLockAt ?? null,
        courseId, courseCode: course?.code ?? null, streamId, streamName: stream?.name ?? null,
        academicYearId: sem?.academicYearId ?? null, semesterLabel: sem?.label ?? null,
        scheduleStartsAt: sched?.startsAt ?? null, scheduleEndsAt: sched?.endsAt ?? null,
        marksCount: Number(a._count?.marks ?? 0),
      };
    });
  return { ...m, assessments };
}

/* ───────────── roster / status / writes ───────────── */
export async function fetchRoster(assessmentId: string): Promise<Roster> {
  const r = await apiRequest<any>(`${BASE}/marks/assessments/${encodeURIComponent(assessmentId)}/roster`);
  return {
    assessment: { ...r.assessment, maxMarks: Number(r.assessment.maxMarks) },
    lock: { locked: !!r.lock?.locked, reason: r.lock?.reason ?? null, source: r.lock?.source },
    canEnter: !!r.canEnter,
    rows: r.rows.map((x: any) => ({
      cadetId: x.cadet.id, academyNumber: x.cadet.academyNumber, fullName: x.cadet.fullName,
      entry: x.entry ? { id: x.entry.id, marks: num(x.entry.marks), isAbsent: !!x.entry.isAbsent, isAtc: !!x.entry.isAtc, status: x.entry.status, version: x.entry.version } : null,
    })),
  };
}

export async function fetchEntryStatus(assessmentId: string): Promise<EntryStatus> {
  const s = await apiRequest<any>(`${BASE}/marks/assessments/${encodeURIComponent(assessmentId)}/status`);
  return { ...s, lock: { locked: !!s.lock?.locked, reason: s.lock?.reason ?? null } };
}

export interface DraftEntry { cadetId: string; marks: number | null; isAbsent: boolean; isAtc: boolean; expectedVersion?: number }
export const saveDraft = (assessmentId: string, entries: DraftEntry[]) =>
  apiRequest<{ saved: unknown[] }>(`${BASE}/marks/assessments/${encodeURIComponent(assessmentId)}/entries`, { method: "PUT", body: JSON.stringify({ entries }) });
export const submitMarks = (assessmentId: string, note?: string) =>
  apiRequest<{ submission: { id: string; entryCount: number } }>(`${BASE}/marks/assessments/${encodeURIComponent(assessmentId)}/submit`, { method: "POST", body: JSON.stringify(note ? { note } : {}) });

/** Status of every visible assessment, fetched with bounded concurrency. A failed row is reported, not hidden or zeroed. */
export async function fetchStatusRows(assessments: AssessmentLite[]): Promise<StatusRow[]> {
  const out: StatusRow[] = new Array(assessments.length);
  let i = 0;
  const worker = async () => {
    for (;;) {
      const k = i++;
      if (k >= assessments.length) return;
      const a = assessments[k]!;
      try { out[k] = { assessment: a, status: await fetchEntryStatus(a.id), error: null }; }
      catch (e) { out[k] = { assessment: a, status: null, error: e instanceof Error ? e.message : "Failed" }; }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}

/* ───────────── corrections ───────────── */
export async function fetchCorrections(): Promise<CorrectionRow[]> {
  const r = await apiRequest<{ items: any[] }>(`${BASE}/marks/corrections`);
  return r.items.map((c) => ({
    id: c.id, status: c.status, reason: c.reason, decisionNote: c.decisionNote ?? null,
    previousMarks: num(c.previousMarks), previousAbsent: !!c.previousAbsent, newMarks: num(c.newMarks), newAbsent: !!c.newAbsent,
    requestedAt: c.requestedAt, decidedAt: c.decidedAt ?? null, requestedById: c.requestedById, approvedById: c.approvedById ?? null,
    cadetName: c.entry?.cadet?.fullName ?? "", academyNumber: c.entry?.cadet?.academyNumber ?? "",
    subjectCode: c.entry?.assessment?.subject?.code ?? "", assessmentTitle: c.entry?.assessment?.title ?? "",
    requestedBy: c.requestedBy?.displayName ?? "", approvedBy: c.approvedBy?.displayName ?? null,
  }));
}
export const requestCorrection = (b: { marksEntryId: string; newMarks: number | null; newAbsent: boolean; reason: string }) =>
  apiRequest<{ correction: { status: string } }>(`${BASE}/marks/corrections`, { method: "POST", body: JSON.stringify(b) });
export const decideCorrection = (id: string, approve: boolean, note?: string) =>
  apiRequest(`${BASE}/marks/corrections/${encodeURIComponent(id)}/decide`, { method: "POST", body: JSON.stringify({ approve, ...(note ? { note } : {}) }) });

/* ───────────── locks ───────────── */
export async function fetchLocks(): Promise<LockRow[]> {
  const r = await apiRequest<{ items: any[] }>(`${BASE}/locks`);
  return r.items.map((l) => ({
    id: l.id, scope: l.scope, active: !!l.active, reason: l.reason ?? null, approvalRef: l.approvalRef ?? null,
    lockedAt: l.lockedAt, effectiveFrom: l.effectiveFrom ?? null, unlockedAt: l.unlockedAt ?? null, unlockReason: l.unlockReason ?? null, unlockApprovalRef: l.unlockApprovalRef ?? null,
    lockedBy: l.lockedBy?.displayName ?? "",
    target: l.assessment ? `${l.assessment.subject?.code ?? ""} · ${l.assessment.title} · ${l.assessment.classGroup?.code ?? ""}` : l.targetUser?.displayName ?? l.scope.replace(/_/g, " ").toLowerCase(),
  }));
}
export interface LockInput {
  scope: string; reason: string; assessmentId?: string; classGroupId?: string; subjectId?: string; academicYearId?: string; courseId?: string; semesterId?: string;
  effectiveFrom?: string; approvalRef?: string;
}
export const createLock = (b: LockInput) => apiRequest<{ lock: { id: string } }>(`${BASE}/locks`, { method: "POST", body: JSON.stringify(b) });
export const unlock = (id: string, reason: string, approvalRef?: string) =>
  apiRequest(`${BASE}/locks/${encodeURIComponent(id)}/unlock`, { method: "POST", body: JSON.stringify({ reason, ...(approvalRef ? { approvalRef } : {}) }) });

/* ───────────── audit ───────────── */
export async function fetchAudit(assessmentId: string, page: number, pageSize: number, action?: string): Promise<{ items: AuditRow[]; total: number }> {
  const qs = new URLSearchParams({ assessmentId, page: String(page), pageSize: String(pageSize) });
  if (action) qs.set("action", action);
  const r = await apiRequest<{ items: any[]; total: number }>(`${BASE}/marks/audit?${qs.toString()}`);
  return {
    total: r.total,
    items: r.items.map((a) => ({
      id: a.id, at: a.at, seq: a.seq, action: a.action, cadetId: a.cadetId ?? null, previousMarks: num(a.previousMarks), newMarks: num(a.newMarks),
      previousFlags: a.previousFlags ?? null, newFlags: a.newFlags ?? null, actorUsername: a.actorUsername ?? null, actorRoles: a.actorRoles ?? null,
      authContext: a.authContext ?? null, lockContext: a.lockContext ?? null, reason: a.reason ?? null, approvalRef: a.approvalRef ?? null,
    })),
  };
}
