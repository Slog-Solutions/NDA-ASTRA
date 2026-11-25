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

  return {
    notice: res.notice,
    items: (res.items ?? []).map((item) => ({
      id: item.code,
      kind: KIND_MAP[item.code] ?? "EXAM_ANNEXURE",
      documentCode: item.code.toUpperCase(),
      title: TITLE_MAP[item.code] ?? item.code,
      description: item.blocked
        ? item.blocked
        : `Requires: ${(item.needs ?? []).join(", ") || "No parameters"}. ${res.notice}`,
      targetScope: (item.needs ?? []).join(", ") || "Policy Blocked",
      version: "Server-Generated",
      lastGenerated: "On Demand",
      generatedBy: "NDA ASTRA Document Engine",
      fileSize: "Dynamic",
      isProvisional: true,
      provisionalNote: item.blocked || res.notice,
      needs: item.needs ?? [],
      blocked: item.blocked,
    })),
  };
}

export async function downloadOfficialDocument(
  code: string,
  params: { runId?: string; assessmentId?: string; cadetId?: string; format?: "pdf" | "html" | "xlsx" | "docx" | "csv" }
): Promise<void> {
  const format = params.format ?? "pdf";
  let path = `/api/v1/documents/${encodeURIComponent(code)}`;
  const qs = new URLSearchParams({ format });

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

  const { blob, filename } = await apiBlob(`${path}?${qs.toString()}`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename ?? `${code}_${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
