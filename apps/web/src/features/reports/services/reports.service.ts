import { apiRequest, apiBlob } from "../../../lib/api";
import { ReportDefinition, ReportKpiStats, ExportFormat } from "../types/reports.types";

export interface ReportPreviewData {
  title?: string;
  columns: { key: string; label: string }[];
  rows: Record<string, unknown>[];
  meta?: Record<string, string>;
  subtitle?: string;
  notice?: string;
}

export interface ReportQueryParams {
  runId?: string;
  threshold?: string;
  cadetId?: string;
  courseId?: string;
  squadronId?: string;
  classGroupId?: string;
  streamId?: string;
  academicYearId?: string;
  semesterId?: string;
  status?: string;
  subjectId?: string;
  assessmentId?: string;
  from?: string;
  to?: string;
}

function buildReportSearchParams(format: string, params: ReportQueryParams): URLSearchParams {
  const qs = new URLSearchParams({ format });
  if (params.runId) qs.set("runId", params.runId);
  if (params.threshold) qs.set("threshold", params.threshold);
  if (params.cadetId) qs.set("cadetId", params.cadetId);
  if (params.courseId) qs.set("courseId", params.courseId);
  if (params.squadronId) qs.set("squadronId", params.squadronId);
  if (params.classGroupId) qs.set("classGroupId", params.classGroupId);
  if (params.streamId) qs.set("streamId", params.streamId);
  if (params.academicYearId) qs.set("academicYearId", params.academicYearId);
  if (params.semesterId) qs.set("semesterId", params.semesterId);
  if (params.status) qs.set("status", params.status);
  if (params.subjectId) qs.set("subjectId", params.subjectId);
  if (params.assessmentId) qs.set("assessmentId", params.assessmentId);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  return qs;
}

export async function fetchReportsRegistry(): Promise<ReportDefinition[]> {
  const res = await apiRequest<{
    items?: {
      code: string;
      title: string;
      group: string;
      needsRun?: boolean;
      needs?: string[];
      blocked?: string;
    }[];
  }>("/api/v1/reports");

  return (res.items ?? []).map((item) => ({
    id: item.code,
    category: (item.group?.toUpperCase() || "ACADEMIC") as ReportDefinition["category"],
    code: item.code,
    title: item.title,
    description: item.blocked
      ? item.blocked
      : item.needsRun
        ? "Requires a compiled or published result run."
        : item.needs?.length
          ? `Requires parameter: ${item.needs.join(", ")}`
          : "Generated directly from live NDA ASTRA records.",
    supportedFormats: ["PDF", "EXCEL", "WORD", "CSV", "HTML"],
    isPolicyBlocked: Boolean(item.blocked),
    blockedReason: item.blocked,
    needsRun: Boolean(item.needsRun),
    needs: item.needs ?? [],
  }));
}

export async function fetchReportsKpiStats(reports?: ReportDefinition[]): Promise<ReportKpiStats> {
  const list = reports ?? (await fetchReportsRegistry());
  return {
    availableReports: list.filter((r) => !r.isPolicyBlocked).length,
    generatedThisTerm: 0,
    policyBlockedReports: list.filter((r) => r.isPolicyBlocked).length,
    exportFormatsSupported: 5,
  };
}

export async function fetchReportPreview(
  code: string,
  params: ReportQueryParams = {}
): Promise<ReportPreviewData> {
  const qs = buildReportSearchParams("json", params);
  return await apiRequest<ReportPreviewData>(`/api/v1/reports/${encodeURIComponent(code)}?${qs.toString()}`);
}

export async function exportReportFile(
  code: string,
  format: ExportFormat,
  params: ReportQueryParams = {}
): Promise<void> {
  const fmtMap: Record<ExportFormat, string> = {
    PDF: "pdf",
    EXCEL: "xlsx",
    WORD: "docx",
    CSV: "csv",
    HTML: "html",
  };
  const apiFmt = fmtMap[format];
  const qs = buildReportSearchParams(apiFmt, params);

  const { blob, filename } = await apiBlob(`/api/v1/reports/${encodeURIComponent(code)}?${qs.toString()}`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename ?? `${code}_${new Date().toISOString().slice(0, 10)}.${apiFmt}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
