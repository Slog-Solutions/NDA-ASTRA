/**
 * Marks service — talks to the real API only.
 *
 * Rules (see docs/backend/FRONTEND_HANDOFF.md):
 *  - a failed call THROWS (ApiException). Nothing here converts a failure into success.
 *  - an empty API result is returned as empty, never replaced by sample data.
 *  - no identifier or total is invented on the client.
 */
import { apiRequest } from "../../../lib/api";
import type {
  AssessmentDetail,
  CadetMarkRow,
  MarksAuditEvent,
  MarksCorrectionItem,
  MarksKpiStats,
  MarksLockRecord,
  MarksStatusOverviewItem,
} from "../types/marks.types";

const BASE = "/api/v1";

/** An assessment the signed-in user may see (record-level scoped by the server). */
export interface AssessmentOption {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  classCode: string;
  examType: string;
  maxMarks: number;
  status: string;
  entryClosesAtIst: string | null;
}

// ── Assessments (selector) ───────────────────────────────────────────────
export async function fetchAssessmentOptions(): Promise<AssessmentOption[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/marks/assessments`);
  return res.items.map((a) => ({
    id: a.id,
    title: a.title,
    subjectCode: a.subject?.code ?? "",
    subjectName: a.subject?.name ?? "",
    classCode: a.classGroup?.code ?? "",
    examType: a.examType?.name ?? "",
    maxMarks: Number(a.maxMarks),
    status: a.status,
    entryClosesAtIst: a.entryClosesAtIst ?? null,
  }));
}

// ── Roster / entry grid ──────────────────────────────────────────────────
const rowStatus = (entry: any): CadetMarkRow["status"] => {
  if (!entry) return "Not Entered";
  if (entry.status === "LOCKED") return "Locked";
  if (entry.status === "SUBMITTED") return "Submitted";
  if (entry.isAbsent) return "Absent";
  if (entry.isAtc) return "ATC";
  return entry.marks !== null && entry.marks !== undefined ? "Entered" : "Not Entered";
};

export async function fetchAssessmentRoster(assessmentId: string): Promise<{ assessment: AssessmentDetail; rows: CadetMarkRow[] }> {
  const res = await apiRequest<{ assessment: any; lock: { locked: boolean; reason?: string }; canEnter: boolean; rows: { cadet: any; entry: any }[] }>(
    `${BASE}/marks/assessments/${encodeURIComponent(assessmentId)}/roster`,
  );
  const rows: CadetMarkRow[] = res.rows.map((r, i) => ({
    cadetId: r.cadet.id,
    entryId: r.entry?.id,
    serialNo: i + 1,
    academyNo: r.cadet.academyNumber,
    cadetName: r.cadet.fullName,
    marks: r.entry?.marks ?? null,
    displayMarks: r.entry?.isAbsent ? "AB" : r.entry?.isAtc ? "ATC" : r.entry?.marks !== null && r.entry?.marks !== undefined ? String(r.entry.marks) : "",
    isAbsent: Boolean(r.entry?.isAbsent),
    isAtc: Boolean(r.entry?.isAtc),
    status: rowStatus(r.entry),
    // undefined (not 1) when no entry exists yet: the server then treats the row as new
    version: r.entry?.version,
  }));
  const a = res.assessment;
  const anySubmitted = rows.some((r) => r.status === "Submitted" || r.status === "Locked");
  const assessment: AssessmentDetail = {
    id: a.id,
    subjectCode: a.subject?.code ?? "",
    subjectName: a.subject?.name ?? "",
    examType: a.examType ?? "",
    maxMarks: Number(a.maxMarks),
    entryWindow: a.entryClosesAtIst ? `Closes ${a.entryClosesAtIst}` : "No closing time set",
    currentStatus: res.lock.locked ? "Locked" : anySubmitted ? "Submitted" : rows.some((r) => r.status !== "Not Entered") ? "In Progress" : "Draft",
    assignedInstructor: "", // not supplied by the roster endpoint; the UI must not show an invented name
    classGroup: a.classGroup?.name ?? a.classGroup?.code ?? "",
    isLocked: Boolean(res.lock.locked),
    lockReason: res.lock.reason,
    canEnter: res.canEnter,
    totalCadets: rows.length,
    enteredCadets: rows.filter((r) => r.status === "Entered" || r.status === "Submitted" || r.status === "Locked").length,
    absentCadets: rows.filter((r) => r.isAbsent).length,
    atcCadets: rows.filter((r) => r.isAtc).length,
  };
  return { assessment, rows };
}

export interface SavedEntry {
  cadetId: string;
  id: string;
  version: number;
}

/** All-or-nothing on the server. Throws ApiException (409 ROW_ERRORS carries per-row details). */
export async function saveDraftMarks(assessmentId: string, entries: CadetMarkRow[]): Promise<{ savedCount: number; saved: SavedEntry[] }> {
  const payload = entries
    .filter((e) => !e.hasError && e.status !== "Submitted" && e.status !== "Locked")
    .map((e) => ({
      cadetId: e.cadetId,
      marks: e.isAbsent || e.isAtc ? null : e.marks,
      isAbsent: e.isAbsent,
      isAtc: e.isAtc,
      ...(e.version !== undefined ? { expectedVersion: e.version } : {}),
    }));
  if (payload.length === 0) return { savedCount: 0, saved: [] };
  const res = await apiRequest<{ saved: SavedEntry[] }>(`${BASE}/marks/assessments/${encodeURIComponent(assessmentId)}/entries`, {
    method: "PUT",
    body: JSON.stringify({ entries: payload }),
  });
  return { savedCount: res.saved.length, saved: res.saved };
}

/** Throws on failure (422 MISSING_MARKS lists the cadets still blank). Returns the server-created submission id. */
export async function submitMarks(assessmentId: string, note?: string): Promise<{ submissionId: string }> {
  const res = await apiRequest<{ submission: { id: string } }>(`${BASE}/marks/assessments/${encodeURIComponent(assessmentId)}/submit`, {
    method: "POST",
    body: JSON.stringify(note ? { note } : {}),
  });
  return { submissionId: res.submission.id };
}

// ── Status overview / KPIs (derived from real per-assessment status) ──────
export async function fetchMarksStatusOverview(options: AssessmentOption[]): Promise<MarksStatusOverviewItem[]> {
  return Promise.all(
    options.slice(0, 50).map(async (o) => {
      const s = await apiRequest<any>(`${BASE}/marks/assessments/${encodeURIComponent(o.id)}/status`);
      const submitted = s.submitted + s.locked > 0 && s.drafts === 0 && s.complete;
      const item: MarksStatusOverviewItem = {
        id: o.id,
        academicYear: "",
        stream: "",
        course: "",
        semester: "",
        subjectCode: o.subjectCode,
        subjectName: o.subjectName,
        assessmentType: o.examType,
        instructorName: "",
        eligibleCadets: s.rosterSize,
        entriesCompleted: s.entered,
        missingEntries: s.missing.length,
        submissionStatus: submitted ? "SUBMITTED" : s.drafts > 0 ? "DRAFT" : "PENDING",
        lockStatus: s.lock?.locked ? "LOCKED" : "OPEN",
        deadline: o.entryClosesAtIst ?? "",
        isOverdue: false,
      };
      return item;
    }),
  );
}

export function deriveKpis(items: MarksStatusOverviewItem[]): MarksKpiStats {
  return {
    pendingEntry: items.filter((i) => i.submissionStatus === "PENDING").length,
    inProgress: items.filter((i) => i.submissionStatus === "DRAFT").length,
    submitted: items.filter((i) => i.submissionStatus === "SUBMITTED").length,
    locked: items.filter((i) => i.lockStatus === "LOCKED").length,
  };
}

// ── Corrections ──────────────────────────────────────────────────────────
export async function fetchMarksCorrections(): Promise<MarksCorrectionItem[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/marks/corrections`);
  return res.items.map((it) => ({
    id: it.id,
    marksEntryId: it.marksEntryId,
    academyNo: it.entry?.cadet?.academyNumber ?? "",
    cadetName: it.entry?.cadet?.fullName ?? "",
    subjectCode: it.entry?.assessment?.subject?.code ?? "",
    subjectName: "",
    assessmentTitle: it.entry?.assessment?.title ?? "",
    previousMarks: it.previousMarks,
    previousAbsent: Boolean(it.previousAbsent),
    newMarks: it.newMarks,
    newAbsent: Boolean(it.newAbsent),
    reason: it.reason,
    requestedBy: it.requestedBy?.displayName ?? "",
    requestedAt: it.requestedAtIst ?? it.requestedAt,
    status: it.status,
    approvedBy: it.approvedBy?.displayName ?? null,
    decidedAt: it.decidedAtIst ?? it.decidedAt ?? null,
    decisionNote: it.decisionNote ?? null,
  }));
}

export async function requestMarksCorrection(data: { marksEntryId: string; newMarks: number | null; newAbsent: boolean; reason: string }): Promise<void> {
  await apiRequest(`${BASE}/marks/corrections`, { method: "POST", body: JSON.stringify(data) });
}

export async function decideMarksCorrection(id: string, approve: boolean, note?: string): Promise<void> {
  await apiRequest(`${BASE}/marks/corrections/${encodeURIComponent(id)}/decide`, { method: "POST", body: JSON.stringify({ approve, ...(note ? { note } : {}) }) });
}

// ── Locks ────────────────────────────────────────────────────────────────
export async function fetchMarksLocks(): Promise<MarksLockRecord[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/locks`);
  return res.items.map((l) => ({
    id: l.id,
    scope: l.scope,
    title: l.assessment?.title ?? l.scope,
    subjectCode: l.assessment?.subject?.code,
    classCode: l.assessment?.classGroup?.code,
    lockedBy: l.lockedBy?.displayName ?? "",
    lockedAt: l.lockedAtIst ?? l.lockedAt,
    reason: l.reason,
    active: l.active,
    unlockedAt: l.unlockedAtIst ?? l.unlockedAt ?? null,
    unlockedBy: l.unlockedBy?.displayName,
    unlockReason: l.unlockReason,
  }));
}

export interface CreateLockInput {
  scope: "GLOBAL" | "ACADEMIC_YEAR" | "COURSE" | "SEMESTER" | "SUBJECT" | "CLASS" | "CLASS_SUBJECT" | "ASSESSMENT" | "USER";
  assessmentId?: string;
  classGroupId?: string;
  subjectId?: string;
  targetUserId?: string;
  reason: string;
  approvalRef?: string;
}

export async function createMarksLock(data: CreateLockInput): Promise<{ id: string }> {
  const res = await apiRequest<{ lock: { id: string } }>(`${BASE}/locks`, { method: "POST", body: JSON.stringify(data) });
  return { id: res.lock.id };
}

export async function unlockMarks(id: string, reason: string, approvalRef?: string): Promise<void> {
  await apiRequest(`${BASE}/locks/${encodeURIComponent(id)}/unlock`, { method: "POST", body: JSON.stringify({ reason, ...(approvalRef ? { approvalRef } : {}) }) });
}

// ── Audit history (real, per assessment) ─────────────────────────────────
export async function fetchAuditHistory(assessmentId: string): Promise<MarksAuditEvent[]> {
  const res = await apiRequest<{ items: any[] }>(`${BASE}/marks/audit?assessmentId=${encodeURIComponent(assessmentId)}&pageSize=100`);
  return res.items.map((a) => ({
    id: a.id,
    timestamp: a.atIst ?? a.at,
    actorName: a.actorName ?? a.actorId ?? "",
    actorRole: a.actorRole ?? "",
    action: a.action,
    assessmentTitle: "",
    subjectCode: "",
    cadetRef: a.cadetId,
    previousValue: a.previousMarks === null || a.previousMarks === undefined ? undefined : String(a.previousMarks),
    newValue: a.newMarks === null || a.newMarks === undefined ? undefined : String(a.newMarks),
    reason: a.reason ?? undefined,
    ipAddress: a.ip ?? undefined,
  }));
}
