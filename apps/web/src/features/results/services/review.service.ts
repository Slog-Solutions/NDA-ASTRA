import { apiRequest } from "../../../lib/api";

export type ReviewStage = "VERIFICATION" | "PRINCIPAL_REVIEW" | "DCCI_REVIEW";

export interface ResultsSummary {
  totalRuns: number; superseded: number; compilationFailed: number; compilingNow: number; compiledNotSubmitted: number;
  awaitingVerification: number; awaitingPrincipal: number; awaitingDcci: number; inModeration: number;
  approvedNotPublished: number; published: number; withheldCadets: number; reconciliationExceptions: number; previewOnly: number;
}

export interface ChainStage {
  stage: ReviewStage; label: string; requiredRole: string | null; status: "APPROVED" | "PENDING";
  actor: { id: string; name: string | null } | null; roles: string[] | null; at: string | null; atIst?: string | null; remarks: string | null; resultVersion: number;
}
export interface ChainView {
  runId: string; state: string; version: number; compiledBy: string | null; position: string; complete: boolean; missing: ReviewStage[];
  stages: ChainStage[];
  history: { id: string; stage: ReviewStage | null; outcome: string; actor: string | null; roles: string[] | null; at: string; atIst?: string | null; remarks: string | null; legacy: boolean }[];
  lastReferral: { at: string; remarks: string | null; by: string | null } | null;
}
export interface TimelineEvent { at: string; atIst: string | null; kind: string; title: string; actor: string | null; roles: string[] | null; decision: string | null; reason: string | null; version: number }
export interface CadetRow {
  cadetId: string; academyNumber: string; name: string; nameHindi: string | null; squadron: string | null; subjects: number;
  creditsAttempted: number; creditsEarned: number; sgpa: number | null; cgpa: number | null; status: "PASS" | "FAIL" | "INCOMPLETE" | "WITHHELD";
  failureReasons: string[]; incompleteReasons: string[]; withheldReason: string | null;
}
export interface SubjectRow { subjectCode: string; subjectName: string; credits: number; cadets: number; passed: number; failed: number; incomplete: number; averagePercent: number | null; highestPercent: number | null; lowestPercent: number | null }
export interface GradeSheet {
  run: { id: string; version: number; state: string; scopeLabel: string; snapshotHash: string };
  cadet: { academyNumber: string; name: string; nameHindi: string | null; squadron: string | null };
  subjects: { subjectCode: string; subjectName: string; credits: number; percent: number | null; grade: string | null; gradePoint: number | null; isPass: boolean | null; incomplete: boolean; reason: string | null; policy: { name: string; version: number; status: string } | null; explanation: unknown }[];
  sgpa: number | null; sgpaIncomplete: boolean | null; cgpa: number | null; withheld: { reason: string; since: string } | null;
  policies: { id: string; name: string; version: number; status: string }[]; note: string;
}
export interface RunDetail {
  id: string; scopeLabel: string; state: string; version: number; allPoliciesConfirmed: boolean; blockingCount: number; warningCount: number; startedAtIst?: string; startedByName?: string | null;
  validation: { blocking: number; warning: number }; policies: { id: string; name: string; version: number; status: string }[];
  semesterResults: { cadetId: string; sgpa: number | null }[];
}

export const fetchResultsSummary = () => apiRequest<ResultsSummary>("/api/v1/results/summary");
export const fetchChain = (id: string) => apiRequest<ChainView>(`/api/v1/results/${id}/chain`);
export const fetchTimeline = (id: string) => apiRequest<{ events: TimelineEvent[]; note: string }>(`/api/v1/results/${id}/timeline`);
export const fetchCadets = (id: string) => apiRequest<{ items: CadetRow[]; total: number }>(`/api/v1/results/${id}/cadets`);
export const fetchSubjects = (id: string) => apiRequest<{ items: SubjectRow[] }>(`/api/v1/results/${id}/subjects`);
export const fetchGradeSheet = (id: string, cadetId: string) => apiRequest<GradeSheet>(`/api/v1/results/${id}/grade-sheet?cadetId=${encodeURIComponent(cadetId)}`);
export const fetchRunDetail = (id: string) => apiRequest<RunDetail>(`/api/v1/results/${id}`);
export const fetchRunValidation = (id: string) => apiRequest<{ state: string; report: { issues?: { code: string; severity: string; message: string; count?: number; subjectCode?: string }[] } | null }>(`/api/v1/results/${id}/validation`);
export const recordStage = (id: string, stage: ReviewStage, decision: "APPROVE" | "REFER_BACK", remarks: string) =>
  apiRequest<{ state: string }>(`/api/v1/results/${id}/stages`, { method: "POST", body: JSON.stringify({ stage, decision, remarks }) });
