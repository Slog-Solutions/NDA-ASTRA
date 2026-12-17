import { apiRequest, apiBlob } from "../../../lib/api";
import { ReportDefinition, ReportKpiStats, ExportFormat } from "../types/reports.types";

export interface ReportPreviewData {
  columns: { key: string; label: string }[];
  rows: Record<string, unknown>[];
  meta?: Record<string, string>;
  subtitle?: string;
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
    category: (item.group?.toUpperCase() || "ACADEMIC") as any,
    code: item.code,
    title: item.title,
    description: item.needsRun
      ? "Requires a compiled/published result run."
      : item.needs?.length
        ? `Requires filter parameter: ${item.needs.join(", ")}`
        : "Generated directly from live NDA ASTRA records.",
    supportedFormats: ["PDF", "EXCEL", "WORD", "CSV", "HTML"],
    isPolicyBlocked: Boolean(item.blocked),
    blockedReason: item.blocked,
    needsRun: item.needsRun,
    needs: item.needs,
  } as ReportDefinition & { needsRun?: boolean; needs?: string[] }));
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
  params: { runId?: string; threshold?: string; cadetId?: string } = {}
): Promise<ReportPreviewData> {
  const qs = new URLSearchParams({ format: "json" });
  if (params.runId) qs.set("runId", params.runId);
  if (params.threshold) qs.set("threshold", params.threshold);
  if (params.cadetId) qs.set("cadetId", params.cadetId);
  return await apiRequest<ReportPreviewData>(`/api/v1/reports/${encodeURIComponent(code)}?${qs.toString()}`);
}

export async function exportReportFile(
  code: string,
  format: ExportFormat,
  params: { runId?: string; threshold?: string; cadetId?: string } = {}
): Promise<void> {
  const fmtMap: Record<ExportFormat, string> = {
    PDF: "pdf",
    EXCEL: "xlsx",
    WORD: "docx",
    CSV: "csv",
    HTML: "html",
  };
  const apiFmt = fmtMap[format];
  const qs = new URLSearchParams({ format: apiFmt });
  if (params.runId) qs.set("runId", params.runId);
  if (params.threshold) qs.set("threshold", params.threshold);
  if (params.cadetId) qs.set("cadetId", params.cadetId);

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
