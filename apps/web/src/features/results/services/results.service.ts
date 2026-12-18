import { apiRequest } from "../../../lib/api";
import {
  ResultsKpiStats,
  CompilationBatch,
  GradingPolicy,
  CompilationReadinessItem,
  ReconciliationDiscrepancy,
  ResultLifecycleState,
} from "../types/results.types";

const STATE_MAP: Record<string, ResultLifecycleState> = {
  PENDING: "Draft",
  VALIDATING: "Draft",
  VALIDATION_FAILED: "Draft",
  COMPILING: "Preliminary",
  COMPILED: "Validated",
  UNDER_REVIEW: "Under Review",
  MODERATION_PENDING: "Moderated",
  APPROVED: "Approved",
  PUBLISHED: "Published",
  SUPERSEDED: "Published",
  FAILED: "Draft",
};

export interface MasterOption {
  id: string;
  code?: string;
  name?: string;
  label?: string;
  /** mappings returned by the masters API (used to keep the scope selectors mutually consistent) */
  streamId?: string | null;
  courseId?: string | null;
  semesterId?: string | null;
  academicYearId?: string | null;
}

export interface ResultsMasterOptions {
  academicYears: MasterOption[];
  courses: MasterOption[];
  streams: MasterOption[];
  semesters: MasterOption[];
  classes: MasterOption[];
}

export async function fetchResultsMasterOptions(): Promise<ResultsMasterOptions> {
  const [ayRes, coRes, stRes, semRes, clsRes] = await Promise.all([
    apiRequest<{ items?: MasterOption[] }>("/api/v1/masters/academic-years?pageSize=50"),
    apiRequest<{ items?: MasterOption[] }>("/api/v1/masters/courses?pageSize=50"),
    apiRequest<{ items?: MasterOption[] }>("/api/v1/masters/academic-streams?pageSize=50"),
    apiRequest<{ items?: MasterOption[] }>("/api/v1/masters/semesters?pageSize=50"),
    apiRequest<{ items?: MasterOption[] }>("/api/v1/masters/classes?pageSize=200").catch(() => ({ items: [] as MasterOption[] })),
  ]);
  return {
    academicYears: ayRes.items ?? [],
    courses: coRes.items ?? [],
    streams: stRes.items ?? [],
    semesters: semRes.items ?? [],
    classes: clsRes.items ?? [],
  };
}

export async function fetchResultsKpiStats(): Promise<ResultsKpiStats> {
  const [statusRes, reconRes] = await Promise.all([
    apiRequest<{ byState?: Record<string, number> }>("/api/v1/results/status"),
    apiRequest<{ total?: number }>("/api/v1/results/reconciliation"),
  ]);
  const byState = statusRes.byState ?? {};
  return {
    compiledBatches: byState.COMPILED ?? 0,
    pendingModeration: byState.MODERATION_PENDING ?? 0,
    publishedBatches: byState.PUBLISHED ?? 0,
    reconciliationDiscrepancies: reconRes.total ?? 0,
  };
}

export async function fetchCompilationBatches(): Promise<CompilationBatch[]> {
  const res = await apiRequest<{ items?: any[] }>("/api/v1/results?page=1&pageSize=200");
  return (res.items ?? []).map((r) => ({
    id: r.id,
    batchCode: r.scopeLabel || r.scopeKey || r.id,
    // the run carries scopeLabel (human readable); raw ids are never shown as labels
    academicYear: r.scope?.academicYear ?? "",
    course: r.scopeLabel || "",
    stream: r.scope?.stream ?? "",
    semester: r.scope?.semester ?? "",
    lifecycleState: STATE_MAP[r.state] ?? "Draft",
    policyCode: `${r.policyLabel ?? "Policy not recorded"}${r.allPoliciesConfirmed ? "" : " — NOT CONFIRMED (preview)"}`,
    scope: r.scope, policyLabel: r.policyLabel, chainPosition: r.chainPosition, version: r.version,
    totalCadets: r.stats?.cadets ?? null,
    passedCount: r.stats?.passed ?? null,
    failedCount: r.stats?.failed ?? null,
    withheldCount: r.stats?.withheld ?? null,
    averageSgpa: r.stats?.averageSgpa ?? null,
    highestSgpa: r.stats?.highestSgpa ?? null,
    compiledAt: r.startedAtIst || "—",
    compiledBy: r.startedByName ?? "—",
    rawState: r.state,
    startedById: r.startedById ?? null,
    isPublished: r.state === "PUBLISHED",
    publishedAt: r.finishedAtIst || undefined,
  }));
}

export async function fetchGradingPolicies(): Promise<GradingPolicy[]> {
  const res = await apiRequest<{ items?: any[] }>("/api/v1/grading-policies/versions");
  return (res.items ?? []).map((v) => ({
    id: v.id,
    code: v.policy?.code ?? v.id,
    name: v.policy?.name ?? "Unnamed Policy",
    version: `v${v.version}`,
    status: v.status === "CONFIRMED" ? "Confirmed" : v.status === "RETIRED" ? "Retired" : "Draft",
    approvedBy: v.confirmedById ? "Confirmed" : undefined,
    approvedDate: v.confirmedAt ?? undefined,
    passingGrade: ([...(v.bands ?? [])].filter((b: any) => b.isPass).sort((a: any, b: any) => Number(a.minPercent) - Number(b.minPercent))[0] as any)?.grade ?? "—",
    roundingRule:
      v.roundingMode === "DOWN" ? "FLOOR" : v.roundingMode === "UP" ? "CEIL" : "ROUND_HALF_UP",
    gradeBands: (v.bands ?? []).map((b: any) => ({
      grade: b.grade,
      points: Number(b.gradePoint ?? 0),
      minMarks: Number(b.minPercent ?? 0),
      maxMarks: b.maxPercent !== null && b.maxPercent !== undefined ? Number(b.maxPercent) : 100,
      description: b.isPass ? "Pass" : "Fail",
    })),
  }));
}

export async function validateCompilationScope(payload: {
  academicYearId?: string;
  courseId?: string;
  streamId?: string;
  semesterId?: string;
  classGroupId?: string;
  policyVersionId?: string;
}): Promise<CompilationReadinessItem[]> {
  const clean: Record<string, string> = {};
  if (payload.academicYearId) clean.academicYearId = payload.academicYearId;
  if (payload.courseId) clean.courseId = payload.courseId;
  if (payload.streamId) clean.streamId = payload.streamId;
  if (payload.semesterId) clean.semesterId = payload.semesterId;
  if (payload.classGroupId) clean.classGroupId = payload.classGroupId;
  if (payload.policyVersionId) clean.policyVersionId = payload.policyVersionId;

  const res = await apiRequest<{
    reports?: {
      scopeLabel?: string;
      canCompile?: boolean;
      canApprove?: boolean;
      issues?: { code: string; severity: string; message: string; blocksCompile?: boolean; count?: number }[];
    }[];
    canCompileAll?: boolean;
  }>("/api/v1/results/validate", {
    method: "POST",
    body: JSON.stringify(clean),
  });

  const items: CompilationReadinessItem[] = [];
  for (const rep of res.reports ?? []) {
    if (!rep.issues || rep.issues.length === 0) {
      items.push({
        key: `ready-${rep.scopeLabel ?? items.length}`,
        label: rep.scopeLabel || "Scope Validation",
        status: "READY",
        message: "All pre-compilation checks passed.",
      });
    } else {
      for (const iss of rep.issues) {
        items.push({
          key: `${rep.scopeLabel ?? "scope"}-${iss.code}-${items.length}`,
          label: `${rep.scopeLabel ? `${rep.scopeLabel}: ` : ""}${iss.code}`,
          status: iss.blocksCompile || iss.severity === "BLOCKING" ? "BLOCKED" : "WARNING",
          message: iss.message,
          count: iss.count,
        });
      }
    }
  }
  return items;
}

export async function executeCompilation(payload: {
  academicYearId?: string;
  courseId?: string;
  streamId?: string;
  semesterId?: string;
  classGroupId?: string;
  policyVersionId?: string;
}): Promise<any> {
  const clean: Record<string, unknown> = {
    idempotencyKey: `ui-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    async: false,
  };
  if (payload.academicYearId) clean.academicYearId = payload.academicYearId;
  if (payload.courseId) clean.courseId = payload.courseId;
  if (payload.streamId) clean.streamId = payload.streamId;
  if (payload.semesterId) clean.semesterId = payload.semesterId;
  if (payload.classGroupId) clean.classGroupId = payload.classGroupId;
  if (payload.policyVersionId) clean.policyVersionId = payload.policyVersionId;

  return await apiRequest("/api/v1/results", {
    method: "POST",
    body: JSON.stringify(clean),
  });
}

export async function fetchReconciliationDiscrepancies(): Promise<ReconciliationDiscrepancy[]> {
  const res = await apiRequest<{ items?: any[] }>("/api/v1/results/reconciliation");
  return (res.items ?? []).map((item, idx) => ({
    id: `${item.runId ?? "run"}-${item.code ?? idx}-${idx}`,
    severity: item.severity === "BLOCKING" ? "CRITICAL" : "HIGH",
    category: "MISSING_MARKS",
    subjectCode: item.subjectCode || item.code || "—",
    subjectName: item.scope || "Scope Issue",
    cadetRef: item.count ? `${item.count} record(s)` : undefined,
    description: item.message,
    actionRequired: `Run state: ${item.state ?? "—"}. Resolve underlying issue and recompile.`,
    isResolved: false,
  }));
}

export type AdvanceTarget = "UNDER_REVIEW" | "APPROVED" | "PUBLISHED" | "COMPILED";
export async function advanceResultBatch(batchId: string, to: AdvanceTarget, note?: string): Promise<any> {
  return await apiRequest(`/api/v1/results/${batchId}/advance`, { method: "POST", body: JSON.stringify({ to, ...(note ? { note } : {}) }) });
}
export const publishResultBatch = (batchId: string) => advanceResultBatch(batchId, "PUBLISHED", "Published via NDA Academic Command UI");
