import { apiRequest, apiBlob } from "../../../lib/api";
import { DocumentItem, DocumentKind } from "../types/documents.types";

const KIND_MAP: Record<string, DocumentKind> = {
  "marks-register": "MARKS_REGISTER",
  "grades-register": "GRADE_REGISTER",
  tabulation: "TABULATION_REGISTER",
  transcript: "ACADEMIC_TRANSCRIPT",
  dossier: "CADET_DOSSIER",
  migration: "EXAM_ANNEXURE",
  adbd: "EXAM_ANNEXURE",
};

const TITLE_MAP: Record<string, string> = {
  "marks-register": "Official Marks Register",
  "grades-register": "Academic Grades Register",
  tabulation: "Official Tabulation Register",
  transcript: "Cadet Academic Transcript",
  dossier: "Comprehensive Cadet Dossier",
  migration: "Migration Certificate",
  adbd: "ADBD Papers",
};

export interface DocumentCatalogResponse {
  notice: string;
  items: (DocumentItem & { needs: string[]; blocked?: string })[];
}

export async function fetchDocumentCatalog(): Promise<DocumentCatalogResponse> {
  const res = await apiRequest<{
    notice: string;
    items: { code: string; needs?: string[]; blocked?: string }[];
  }>("/api/v1/documents");

  const NEED_LABELS: Record<string, string> = {
    assessmentId: "Select an assessment",
    runId: "Select an eligible result run",
    cadetId: "Select a cadet",
  };

  const SCOPE_LABELS: Record<string, string> = {
    assessmentId: "Assessment Marks",
    runId: "Result Compilation",
    cadetId: "Cadet Record",
  };

  return {
    notice: res.notice,
    items: (res.items ?? []).map((item) => {
      const needs = item.needs ?? [];
      const readableNeeds = needs.map((n) => NEED_LABELS[n] ?? n).join("; ");
      const readableScope = needs.map((n) => SCOPE_LABELS[n] ?? n).join(" · ") || "Awaiting NDA Policy";
      return {
        id: item.code,
        kind: KIND_MAP[item.code] ?? "EXAM_ANNEXURE",
        documentCode: item.code.toUpperCase(),
        title: TITLE_MAP[item.code] ?? item.code,
        description: item.blocked ? item.blocked : `${readableNeeds ? `${readableNeeds}. ` : ""}${res.notice}`,
        targetScope: readableScope,
        version: "Provisional",
        lastGenerated: "On Demand",
        generatedBy: "NDA ASTRA Document Engine",
        fileSize: "PDF · XLSX · DOCX · CSV · HTML",
        isProvisional: true,
        provisionalNote: item.blocked || res.notice,
        needs,
        blocked: item.blocked,
      };
    }),
  };
}

function buildDocumentUrl(
  code: string,
  params: { runId?: string; assessmentId?: string; cadetId?: string; format?: string; preview?: boolean }
): string {
  const format = params.format ?? "pdf";
  let path = `/api/v1/documents/${encodeURIComponent(code)}`;
  const qs = new URLSearchParams({ format });
  if (params.preview) qs.set("preview", "true");

  if (code === "transcript" || code === "dossier") {
    if (!params.cadetId) throw new Error("Please select a Cadet first.");
    path = `/api/v1/documents/${encodeURIComponent(code)}/${encodeURIComponent(params.cadetId)}`;
    if (params.runId) qs.set("runId", params.runId);
  } else if (code === "marks-register") {
    if (!params.assessmentId) throw new Error("Please select an Assessment first.");
    qs.set("assessmentId", params.assessmentId);
  } else if (code === "grades-register" || code === "tabulation") {
    if (!params.runId) throw new Error("Please select a Result Run first.");
    qs.set("runId", params.runId);
  }

  return `${path}?${qs.toString()}`;
}

export async function fetchDocumentPreviewHtml(
  code: string,
  params: { runId?: string; assessmentId?: string; cadetId?: string }
): Promise<string> {
  const url = buildDocumentUrl(code, { ...params, format: "html", preview: true });
  const { blob } = await apiBlob(url);
  return await blob.text();
}

export async function downloadOfficialDocument(
  code: string,
  params: { runId?: string; assessmentId?: string; cadetId?: string; format?: "pdf" | "html" | "xlsx" | "docx" | "csv" }
): Promise<void> {
  const format = params.format ?? "pdf";
  const url = buildDocumentUrl(code, { ...params, format });
  const { blob, filename } = await apiBlob(url);
  const objUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objUrl;
  link.download = filename ?? `${code}_${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objUrl);
}

export async function downloadHistoricalDocument(historyId: string, fallbackName: string): Promise<void> {
  const { blob, filename } = await apiBlob(`/api/v1/documents/history/${encodeURIComponent(historyId)}/download`);
  const objUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objUrl;
  link.download = filename ?? fallbackName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objUrl);
}
