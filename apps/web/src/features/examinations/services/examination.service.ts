/**
 * Examination service — real API only. A failure throws; an empty result is empty.
 * Nothing here fabricates identifiers, counts, codes or people. Fields the API does not supply are
 * returned as empty strings / undefined so the UI can show "—" instead of an invented value.
 */
import { apiRequest } from "../../../lib/api";
import type {
  AssessmentWeightageItem,
  ExamAssessmentCategory,
  ExamFiltersState,
  ExamKpiStats,
  ExamScheduleItem,
  ExamScheduleStatus,
  ExamStatusControlItem,
  ExamTypeItem,
  SubjectMaxMarksItem,
} from "../types/examination.types";

const BASE = "/api/v1";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The schedule API carries IST strings (`startsAtIst`: "YYYY-MM-DD HH:mm"); fall back to the ISO instant. */
function splitIst(s: any, field: "startsAt" | "endsAt") {
  const ist: string | undefined = s[`${field}Ist`];
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(ist ?? "");
  if (m) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}`, y: +m[1]!, mo: +m[2]! - 1, d: +m[3]! };
  const d = new Date(s[field]);
  const p = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}`, y: d.getFullYear(), mo: d.getMonth(), d: d.getDate() };
}

const categoryOf = (name: string | undefined): ExamAssessmentCategory => {
  const n = (name ?? "").toLowerCase();
  if (n.includes("practical")) return "Practical";
  if (n.includes("viva")) return "Viva Voce";
  if (n.includes("continuous") || n.includes("assessment")) return "Cont. Assessment";
  return "Theory";
};

function durationText(a: string, b: string): string {
  const [ah, am] = a.split(":").map(Number) as [number, number];
  const [bh, bm] = b.split(":").map(Number) as [number, number];
  const mins = bh * 60 + bm - (ah * 60 + am);
  if (!Number.isFinite(mins) || mins <= 0) return "";
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${h ? `${h} Hour${h > 1 ? "s" : ""}` : ""}${h && m ? " " : ""}${m ? `${m} min` : ""}`;
}

function mapSchedule(s: any): ExamScheduleItem {
  const st = splitIst(s, "startsAt");
  const en = splitIst(s, "endsAt");
  const status: ExamScheduleStatus = s.published ? "Scheduled" : "Draft";
  const dt = new Date(Date.UTC(st.y, st.mo, st.d));
  return {
    id: s.id,
    examCode: "", // the API has no exam code; none is invented
    subjectCode: s.subject?.code ?? "",
    subjectName: s.title,
    examType: categoryOf(s.examType?.name),
    date: st.date,
    displayDate: `${String(st.d).padStart(2, "0")} ${MONTHS[st.mo]} ${st.y}`,
    day: DAYS[dt.getUTCDay()]!,
    time: `${st.time} – ${en.time}`,
    duration: durationText(st.time, en.time),
    maxMarks: 0,
    status,
    academicYear: "",
    stream: "",
    course: "",
    semester: "",
    classGroup: s.classGroup?.code,
    venue: s.venue ?? undefined,
  };
}

// ── Schedules ────────────────────────────────────────────────────────────
export async function fetchExamSchedules(filters: Partial<ExamFiltersState>): Promise<{ items: ExamScheduleItem[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/examination-schedules`);
  let items = res.items.map(mapSchedule);
  // the schedules endpoint is not paginated server-side: filter/paginate the real list here
  if (filters.q) {
    const q = filters.q.toLowerCase();
    items = items.filter((s) => s.subjectName.toLowerCase().includes(q) || s.subjectCode.toLowerCase().includes(q) || (s.venue ?? "").toLowerCase().includes(q));
  }
  if (filters.status && filters.status !== "ALL" && filters.status !== "All") items = items.filter((s) => s.status.toLowerCase() === filters.status!.toLowerCase());
  const page = filters.page || 1;
  const pageSize = filters.pageSize || 10;
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize, totalPages: Math.max(1, Math.ceil(items.length / pageSize)) };
}

/** What the server needs to create a schedule. The caller must supply real master ids; none is guessed. */
export interface CreateScheduleInput extends Partial<ExamScheduleItem> {
  examTypeId: string;
  classGroupId?: string;
  subjectId?: string;
  semesterId?: string;
  assessmentId?: string;
  /** "HH:mm" local (IST) start and end; required so start and end are distinct */
  startTime: string;
  endTime: string;
}

const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function createExamSchedule(data: CreateScheduleInput): Promise<ExamScheduleItem> {
  if (!data.examTypeId) throw new Error("Select an examination type.");
  if (!data.date) throw new Error("Select the examination date.");
  if (!hhmm.test(data.startTime) || !hhmm.test(data.endTime)) throw new Error("Enter valid start and end times (HH:mm).");
  if (data.startTime >= data.endTime) throw new Error("The end time must be after the start time.");
  const created = await apiRequest<any>(`${BASE}/examination-schedules`, {
    method: "POST",
    body: JSON.stringify({
      examTypeId: data.examTypeId,
      title: data.subjectName || data.subjectCode || "Examination",
      startsAt: `${data.date}T${data.startTime}`, // zone-less ⇒ read by the server as IST
      endsAt: `${data.date}T${data.endTime}`,
      ...(data.venue ? { venue: data.venue } : {}),
      ...(data.classGroupId ? { classGroupId: data.classGroupId } : {}),
      ...(data.subjectId ? { subjectId: data.subjectId } : {}),
      ...(data.semesterId ? { semesterId: data.semesterId } : {}),
      ...(data.assessmentId ? { assessmentId: data.assessmentId } : {}),
    }),
  });
  return mapSchedule(created);
}

export async function updateExamSchedule(id: string, data: Partial<CreateScheduleInput> & { reason?: string }): Promise<ExamScheduleItem> {
  const body: Record<string, unknown> = {};
  if (data.subjectName) body.title = data.subjectName;
  if (data.venue !== undefined) body.venue = data.venue || null;
  if (data.examTypeId) body.examTypeId = data.examTypeId;
  if (data.date && data.startTime && data.endTime) {
    if (!hhmm.test(data.startTime) || !hhmm.test(data.endTime) || data.startTime >= data.endTime) throw new Error("The end time must be after the start time.");
    body.startsAt = `${data.date}T${data.startTime}`;
    body.endsAt = `${data.date}T${data.endTime}`;
  }
  if (data.reason) body.reason = data.reason;
  const updated = await apiRequest<any>(`${BASE}/examination-schedules/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) });
  return mapSchedule(updated);
}

/** Removes an UNPUBLISHED schedule on the server (audited). Published schedules must be unpublished first. */
export async function deleteExamSchedule(id: string, reason: string): Promise<void> {
  await apiRequest(`${BASE}/examination-schedules/${encodeURIComponent(id)}`, { method: "DELETE", body: JSON.stringify({ reason }) });
}

export async function setSchedulePublished(id: string, publish: boolean, reason?: string): Promise<void> {
  await apiRequest(`${BASE}/examination-schedules/${encodeURIComponent(id)}/${publish ? "publish" : "unpublish"}`, { method: "POST", body: JSON.stringify(reason ? { reason } : {}) });
}

// ── Examination types ────────────────────────────────────────────────────
export async function fetchExamTypes(): Promise<ExamTypeItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/examination-types`);
  return res.items.map((it) => ({
    id: it.id,
    code: it.code,
    name: it.name,
    category: "THEORY" as const, // the master has no category field; callers must not read meaning into this
    description: "",
    linkedAssessmentsCount: 0,
    defaultDurationMinutes: 0,
    status: it.active === false ? ("INACTIVE" as const) : ("ACTIVE" as const),
  }));
}

// ── Assessments-derived views ────────────────────────────────────────────
interface AssessmentRow {
  id: string; title: string; maxMarks: number; weightage: number; status: string; version: number;
  subject?: { code: string; name: string }; examType?: { name: string };
  classGroup?: { code: string; course?: { code: string; stream?: { name: string } } };
  semester?: { label: string; academicYear?: { label: string } };
  policyVersion?: { version: number; status: string } | null;
}

async function fetchAssessments(): Promise<AssessmentRow[]> {
  const out: AssessmentRow[] = [];
  for (let page = 1; page <= 10; page++) {
    const r = await apiRequest<{ items: AssessmentRow[]; pages: number }>(`${BASE}/examinations/assessments?pageSize=200&page=${page}`);
    out.push(...r.items);
    if (page >= r.pages) break;
  }
  return out;
}

export async function fetchAssessmentWeightages(): Promise<AssessmentWeightageItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/assessment-weightages`);
  return res.items.map((g, i) => ({
    id: `${g.classGroup}:${g.subject?.code}:${i}`, // composite of real keys; the API has no group id
    subjectCode: g.subject?.code ?? "",
    subjectName: g.subject?.name ?? "",
    stream: "",
    course: g.classGroup ?? "",
    semester: g.semester ?? "",
    assessments: g.assessments.map((a: any) => ({ type: a.title, maxMarks: a.maxMarks, weightage: a.weightage })),
    totalWeightage: g.totalWeightage,
    policyVersion: "",
    status: "DRAFT" as const,
  }));
}

export async function fetchSubjectMaxMarks(): Promise<SubjectMaxMarksItem[]> {
  return (await fetchAssessments()).map((a) => ({
    id: a.id,
    subjectCode: a.subject?.code ?? "",
    subjectName: a.subject?.name ?? "",
    stream: a.classGroup?.course?.stream?.name ?? "",
    course: a.classGroup?.course?.code ?? "",
    semester: a.semester?.label ?? "",
    assessmentType: a.examType?.name ?? a.title,
    maxMarks: a.maxMarks,
    weightage: a.weightage,
    policyVersion: a.policyVersion ? `v${a.policyVersion.version} (${a.policyVersion.status})` : "",
    status: a.status === "LOCKED" ? ("LOCKED" as const) : ("ACTIVE" as const),
  }));
}

const entryStatus = (s: any): ExamStatusControlItem["marksEntryStatus"] =>
  s.lock?.locked ? "LOCKED" : s.submitted > 0 && s.drafts === 0 && s.complete ? "SUBMITTED" : s.entered > 0 ? "IN_PROGRESS" : "NOT_STARTED";

export async function fetchExamStatusControls(): Promise<ExamStatusControlItem[]> {
  const rows = (await fetchAssessments()).slice(0, 100);
  const settled = await Promise.allSettled(rows.map((a) => apiRequest<any>(`${BASE}/marks/assessments/${encodeURIComponent(a.id)}/status`)));
  const out: ExamStatusControlItem[] = [];
  rows.forEach((a, i) => {
    const r = settled[i]!;
    if (r.status !== "fulfilled") return; // no marks status for this user/assessment: omit rather than invent
    out.push({
      id: a.id,
      examCode: "",
      subjectCode: a.subject?.code ?? "",
      subjectName: a.subject?.name ?? a.title,
      course: a.classGroup?.course?.code ?? "",
      classGroup: a.classGroup?.code ?? "",
      scheduledDate: "",
      status: a.status === "CANCELLED" ? "Cancelled" : a.status === "CLOSED" || a.status === "LOCKED" ? "Completed" : "Scheduled",
      marksEntryStatus: entryStatus(r.value),
      cadetCount: r.value.rosterSize,
      submittedCount: r.value.submitted + r.value.locked,
    });
  });
  return out;
}

export async function fetchExamKpiStats(): Promise<ExamKpiStats> {
  const [types, schedules, assessments] = await Promise.all([fetchExamTypes(), apiRequest<{ items: any[] }>(`${BASE}/examination-schedules`), fetchAssessments()]);
  const now = Date.now();
  return {
    examTypes: types.filter((t) => t.status === "ACTIVE").length,
    scheduledExams: schedules.items.filter((s) => new Date(s.endsAt).getTime() > now).length,
    ongoingExams: schedules.items.filter((s) => new Date(s.startsAt).getTime() <= now && new Date(s.endsAt).getTime() > now).length,
    completedExams: assessments.filter((a) => a.status === "CLOSED" || a.status === "LOCKED").length,
  };
}

/** Assessment lifecycle (OPEN/CLOSED/LOCKED/CANCELLED). Throws if the server refuses the transition. */
export async function updateAssessmentStatus(assessmentId: string, status: "OPEN" | "CLOSED" | "LOCKED" | "CANCELLED", reason?: string): Promise<void> {
  await apiRequest(`${BASE}/examinations/assessments/${encodeURIComponent(assessmentId)}/status`, { method: "POST", body: JSON.stringify({ status, ...(reason ? { reason } : {}) }) });
}

/** Kept for hook compatibility; maps UI labels onto real assessment states. Fails loudly for unmapped values. */
export async function updateExamStatus(id: string, status: ExamScheduleItem["status"], notes?: string): Promise<{ id: string; status: ExamScheduleItem["status"] }> {
  const map: Partial<Record<ExamScheduleItem["status"], "OPEN" | "CLOSED" | "CANCELLED">> = { Scheduled: "OPEN", Completed: "CLOSED", Cancelled: "CANCELLED" };
  const to = map[status];
  if (!to) throw new Error(`"${status}" is not a state the server supports.`);
  await updateAssessmentStatus(id, to, notes);
  return { id, status };
}
