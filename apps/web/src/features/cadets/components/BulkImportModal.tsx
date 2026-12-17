import React, { useRef, useState } from "react";
import {
  Upload,
  X,
  FileSpreadsheet,
  CheckCircle,
  AlertTriangle,
  Download,
  FolderOpen,
  RotateCcw,
} from "lucide-react";
import { previewBulkImport, commitBulkImport } from "../services/cadet.service";

interface MasterOption {
  id: string;
  code: string;
  name: string;
}

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  masterData?: {
    courses?: MasterOption[];
    squadrons?: MasterOption[];
  };
}

interface PreviewRow {
  line: number;
  data: Record<string, string>;
  errors: string[];
}

// Exact column names expected by POST /api/v1/cadets/import/preview and /commit
const TEMPLATE_HEADERS = [
  "academyNumber",
  "fullName",
  "fullNameHindi",
  "fatherName",
  "dateOfBirth",
  "dateOfReporting",
  "squadronCode",
  "courseCode",
  "state",
  "country",
  "hindiStudied",
  "schoolName",
] as const;

function csvEscape(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  masterData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [csvText, setCsvText] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [importSummary, setImportSummary] = useState<{
    total: number;
    validCount: number;
    errorCount: number;
    canCommit: boolean;
  } | null>(null);

  if (!isOpen) return null;

  const courses = masterData?.courses ?? [];
  const squadrons = masterData?.squadrons ?? [];

  const resetState = () => {
    setSelectedFileName("");
    setCsvText("");
    setPreviewRows([]);
    setImportSummary(null);
    setErrorMsg("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const runPreview = async (rawCsv: string, fileName: string) => {
    const cleaned = rawCsv.replace(/^\uFEFF/, "").trim();
    if (!cleaned) {
      setErrorMsg("The selected file is empty.");
      return;
    }

    setErrorMsg("");
    setSelectedFileName(fileName);
    setCsvText(cleaned);
    setIsUploading(true);
    try {
      const res = await previewBulkImport(cleaned);
      setPreviewRows(res.rows);
      setImportSummary({
        total: res.total,
        validCount: res.validCount,
        errorCount: res.errorCount,
        canCommit: res.canCommit,
      });
    } catch (err: any) {
      setPreviewRows([]);
      setImportSummary(null);
      setErrorMsg(err?.message || "Failed to validate CSV file.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
      setErrorMsg(
        "Excel binary (.xlsx / .xls) cannot be parsed directly here. In Excel, use 'Save As -> CSV UTF-8 (Comma delimited) (.csv)' on the downloaded template and upload the .csv file."
      );
      return;
    }

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    // Guard against misnamed ZIP/XLSX binary files (PK header)
    if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
      setErrorMsg(
        "This file appears to be an Excel (.xlsx) workbook. Please save it as CSV UTF-8 (.csv) in Excel before uploading."
      );
      return;
    }

    const text = new TextDecoder("utf-8").decode(bytes);
    await runPreview(text, file.name);
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await handleFile(file);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFile(file);
    }
  };

  const handleDownloadTemplate = () => {
    const sampleCourse = courses[0]?.code ?? "";
    const sampleSquadron = squadrons[0]?.code ?? "";
    const exampleRow = [
      "NDA/15001",
      "Cdt. Aarav Verma",
      "आरव वर्मा",
      "Col. Rajesh Verma",
      "2006-05-14",
      "2025-07-01",
      sampleSquadron,
      sampleCourse,
      "Maharashtra",
      "India",
      "yes",
      "Sainik School Satara",
    ];
    const csvContent =
      "\uFEFF" +
      TEMPLATE_HEADERS.join(",") +
      "\n" +
      exampleRow.map(csvEscape).join(",") +
      "\n";

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NDA_Cadet_Bulk_Import_Template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleLoadSample = async () => {
    const suffix = String(Date.now()).slice(-4);
    const c1 = courses[0]?.code ?? "";
    const c2 = courses[1]?.code ?? c1;
    const s1 = squadrons[0]?.code ?? "";
    const s2 = squadrons[1]?.code ?? s1;

    const rows = [
      [
        `NDA/S${suffix}1`,
        "Cdt. Aarav Verma",
        "आरव वर्मा",
        "Col. Rajesh Verma",
        "2006-05-14",
        "2025-07-01",
        s1,
        c1,
        "Maharashtra",
        "India",
        "yes",
        "Sainik School Satara",
      ],
      [
        `NDA/S${suffix}2`,
        "Cdt. Siddharth Rao",
        "सिद्धार्थ राव",
        "Brig. Suresh Rao",
        "2006-08-22",
        "2025-07-01",
        s2,
        c2,
        "Karnataka",
        "India",
        "no",
        "Rashtriya Military School",
      ],
    ];
    const sampleCsv =
      TEMPLATE_HEADERS.join(",") +
      "\n" +
      rows.map((r) => r.map(csvEscape).join(",")).join("\n");
    await runPreview(sampleCsv, "sample_nda_cadets.csv");
  };

  const handleCommit = async () => {
    if (!csvText || !importSummary?.canCommit) return;
    setIsCommitting(true);
    setErrorMsg("");
    try {
      await commitBulkImport(csvText);
      resetState();
      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to commit import.");
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#D5C6B5] dark:border-[#4B3632] shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="bg-[#761C2C] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base sm:text-lg tracking-tight">
                Bulk Cadet Upload (CSV / Excel)
              </h3>
              <p className="text-xs text-[#E8DDD0]">
                Download exact portal template, fill cadet data in Excel, and upload CSV for validation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-lg hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 1: Download Template & Reference Strip */}
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-semibold text-[#50131E] dark:text-[#D4AF37]">
                Step 1: Download Official Portal Sheet Format
              </p>
              <p className="text-[11px] text-[#6B5B51] dark:text-[#B8A89A]">
                Opens directly in Microsoft Excel with exact column headers (UTF-8 Hindi supported).
                {courses.length > 0 && (
                  <>
                    {" "}
                    Valid courses:{" "}
                    <span className="font-mono font-semibold text-[#231A17] dark:text-[#F8F2E8]">
                      {courses.map((c) => c.code).join(", ")}
                    </span>
                    .
                  </>
                )}
                {squadrons.length > 0 && (
                  <>
                    {" "}
                    Valid squadrons:{" "}
                    <span className="font-mono font-semibold text-[#231A17] dark:text-[#F8F2E8]">
                      {squadrons.slice(0, 8).map((s) => s.code).join(", ")}
                      {squadrons.length > 8 ? ` (+${squadrons.length - 8} more)` : ""}
                    </span>
                    .
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#761C2C] text-[#761C2C] dark:border-[#D4AF37] dark:text-[#D4AF37] hover:bg-[#761C2C] hover:text-white dark:hover:bg-[#D4AF37] dark:hover:text-[#1E1614] font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Excel/CSV Format</span>
            </button>
          </div>

          {/* Step 2: Upload Area */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,.xlsx,.xls"
            onChange={handleFileInputChange}
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors cursor-pointer ${
              isDragging
                ? "border-[#761C2C] bg-[#FAF3EB] dark:bg-[#2F211E]"
                : "border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#FAF7F2] dark:hover:bg-[#281D1A]"
            }`}
          >
            <FileSpreadsheet className="w-9 h-9 mx-auto text-[#761C2C] dark:text-[#D4AF37] mb-2" />
            <p className="font-semibold text-sm text-[#231A17] dark:text-[#F8F2E8]">
              {selectedFileName
                ? `Selected: ${selectedFileName}`
                : "Drag and drop your filled CSV sheet here, or click to browse"}
            </p>
            <p className="text-[#8C7A6B] mt-1 text-[11px]">
              Columns: {TEMPLATE_HEADERS.join(", ")}
            </p>
            <div
              className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#761C2C] text-white text-xs font-medium shadow-sm hover:bg-[#8A2134] disabled:opacity-50"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{isUploading ? "Validating..." : "Browse CSV File"}</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isUploading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#D5C6B5] dark:border-[#4B3632] text-[#50131E] dark:text-[#E8DDD0] text-xs font-medium hover:bg-[#F0E6D8] dark:hover:bg-[#322421] disabled:opacity-50"
              >
                <span>Load Sample Sheet</span>
              </button>
              {previewRows.length > 0 && (
                <button
                  type="button"
                  onClick={resetState}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#8C7A6B] hover:text-[#50131E] text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Validation & Preview Table */}
          {previewRows.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-serif font-bold text-sm text-[#231A17] dark:text-[#F8F2E8]">
                  Server Validation Preview ({previewRows.length} rows)
                </h4>
                {importSummary && (
                  <div className="flex items-center gap-3 text-[11px] font-medium">
                    <span className="text-[#1E7E34] flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      {importSummary.validCount} valid
                    </span>
                    {importSummary.errorCount > 0 && (
                      <span className="text-red-600 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {importSummary.errorCount} with errors
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="border border-[#E8DDCE] dark:border-[#3D2C28] rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] font-semibold text-[#7C6E65] sticky top-0">
                    <tr>
                      <th className="p-2">Row</th>
                      <th className="p-2">Academy No</th>
                      <th className="p-2">Name</th>
                      <th className="p-2">Hindi</th>
                      <th className="p-2">Course</th>
                      <th className="p-2">Squadron</th>
                      <th className="p-2">Validation Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E6D8] dark:divide-[#322421]">
                    {previewRows.map((r) => {
                      const hasError = r.errors.length > 0;
                      return (
                        <tr
                          key={r.line}
                          className={hasError ? "bg-red-50/60 dark:bg-red-950/20" : ""}
                        >
                          <td className="p-2 font-mono">{r.line}</td>
                          <td className="p-2 font-mono font-medium">
                            {r.data.academyNumber || "—"}
                          </td>
                          <td className="p-2 font-semibold">{r.data.fullName || "—"}</td>
                          <td className="p-2 text-[#8C7A6B]">
                            {r.data.fullNameHindi || "—"}
                          </td>
                          <td className="p-2">{r.data.courseCode || "—"}</td>
                          <td className="p-2">{r.data.squadronCode || "—"}</td>
                          <td className="p-2">
                            {hasError ? (
                              <span className="text-red-600 dark:text-red-400 font-medium flex items-start gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>{r.errors.join("; ")}</span>
                              </span>
                            ) : (
                              <span className="text-[#1E7E34] font-medium flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5" /> Valid
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-between">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-lg border border-[#D5C6B5] dark:border-[#4B3632] text-xs font-medium hover:bg-[#F0E6D8]"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={
              !csvText ||
              !importSummary?.canCommit ||
              importSummary.validCount === 0 ||
              isCommitting ||
              isUploading
            }
            onClick={handleCommit}
            className="px-5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] disabled:opacity-40 text-white text-xs font-bold shadow-md transition-all"
          >
            {isCommitting
              ? "Enrolling Cadets..."
              : importSummary && importSummary.errorCount > 0
              ? `Fix ${importSummary.errorCount} Row Error(s) First`
              : `Commit ${importSummary?.validCount ?? 0} Cadets`}
          </button>
        </div>
      </div>
    </div>
  );
};
