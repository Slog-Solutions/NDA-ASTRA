import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertOctagon,
  ArrowUpDown,
  Download,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { ReportDefinition, ExportFormat } from "../types/reports.types";
import { ReportPreviewData } from "../services/reports.service";
import { ghostBtn, inputCls } from "../../../components/NdaUi";

interface ReportViewerProps {
  reports: ReportDefinition[];
  selectedReport?: ReportDefinition;
  onSelectReport: (id: string) => void;
  onExport: (report: ReportDefinition, format: ExportFormat) => void;
  runs?: { id: string; scopeLabel: string; state: string }[];
  selectedRunId?: string;
  onSelectRunId?: (id: string) => void;
  threshold?: string;
  onThresholdChange?: (val: string) => void;
  cadets?: { id: string; academyNumber: string; fullName: string }[];
  selectedCadetId?: string;
  onSelectCadetId?: (id: string) => void;
  scopeLabels?: string[];
  previewData?: ReportPreviewData | null;
  previewLoading?: boolean;
  previewError?: string | null;
  onRetry?: () => void;
  onClearFilters?: () => void;
}

const CATEGORY_GROUPS: { id: string; label: string; match: (r: ReportDefinition) => boolean }[] = [
  { id: "ALL", label: "All Reports", match: () => true },
  {
    id: "DEMOGRAPHICS",
    label: "Registration & Demographics",
    match: (r) =>
      !r.isPolicyBlocked &&
      ["cadet-list", "demographics-state", "demographics-school", "demographics-country", "hindi-studied"].includes(r.code),
  },
  {
    id: "RESULTS",
    label: "Academic & Results",
    match: (r) =>
      !r.isPolicyBlocked &&
      ["end-of-term", "subject-wise", "cadet-wise", "academic-history", "course-wise"].includes(r.code),
  },
  {
    id: "MERIT",
    label: "Merit & Squadrons",
    match: (r) => !r.isPolicyBlocked && ["merit", "squadron-wise"].includes(r.code),
  },
  {
    id: "EXCEPTIONS",
    label: "Exceptions & Reconciliation",
    match: (r) =>
      !r.isPolicyBlocked && ["relegated", "absentees", "failures", "low-cgpa", "withheld"].includes(r.code),
  },
  {
    id: "BLOCKED",
    label: "Policy-Blocked",
    match: (r) => Boolean(r.isPolicyBlocked),
  },
];

export const ReportViewer: React.FC<ReportViewerProps> = ({
  reports,
  selectedReport,
  onSelectReport,
  onExport,
  runs = [],
  selectedRunId = "",
  onSelectRunId,
  threshold = "",
  onThresholdChange,
  cadets = [],
  selectedCadetId = "",
  onSelectCadetId,
  scopeLabels = [],
  previewData,
  previewLoading = false,
  previewError = null,
  onRetry,
  onClearFilters,
}) => {
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("ALL");
  const [rowSearch, setRowSearch] = useState("");
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  useEffect(() => {
    setRowSearch("");
    setSortCol(null);
    setPage(1);
  }, [selectedReport?.id, previewData]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const cat = CATEGORY_GROUPS.find((c) => c.id === catalogCategory) ?? CATEGORY_GROUPS[0]!;
    return reports.filter(
      (r) =>
        cat.match(r) &&
        (!q || r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q))
    );
  }, [reports, catalogSearch, catalogCategory]);

  const rawRows = previewData?.rows ?? [];
  const filteredRows = useMemo(() => {
    const q = rowSearch.trim().toLowerCase();
    const base = !q
      ? rawRows
      : rawRows.filter((row) =>
          Object.values(row).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q))
        );
    if (!sortCol) return base;
    return [...base].sort((a, b) => {
      const av = a[sortCol];
      const bv = b[sortCol];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === "number" && typeof bv === "number") return sortAsc ? av - bv : bv - av;
      return sortAsc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [rawRows, rowSearch, sortCol, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const needsRun = Boolean(selectedReport?.needsRun);
  const needsThreshold = Boolean(selectedReport?.needs?.includes("threshold"));
  const needsCadet = Boolean(selectedReport?.needs?.includes("cadetId"));

  const exportBlocked =
    !selectedReport ||
    selectedReport.isPolicyBlocked ||
    previewLoading ||
    Boolean(previewError) ||
    (needsRun && !selectedRunId) ||
    (needsThreshold && !threshold.trim()) ||
    (needsCadet && !selectedCadetId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Compact Categorized Report Catalog (~33%) */}
      <aside className="lg:col-span-4 bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#5C4533] uppercase tracking-wider">
            Statutory Report Catalog ({filteredCatalog.length}/{reports.length})
          </h3>
        </div>

        <div className="space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8C7A6B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Search report title or code…"
              aria-label="Search report catalog"
              className={`${inputCls} !h-8 pl-8`}
            />
          </div>
          <select
            aria-label="Filter report category"
            value={catalogCategory}
            onChange={(e) => setCatalogCategory(e.target.value)}
            className={`${inputCls} !h-8`}
          >
            {CATEGORY_GROUPS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-[540px] overflow-y-auto pr-1 space-y-1.5">
          {filteredCatalog.length === 0 ? (
            <p className="text-xs text-[#7A6451] py-6 text-center">No matching reports.</p>
          ) : (
            filteredCatalog.map((rep) => {
              const isSelected = rep.id === selectedReport?.id;
              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => onSelectReport(rep.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    isSelected
                      ? "bg-[#FAF5EC] border-[#7A1526] ring-1 ring-[#7A1526] shadow-sm"
                      : "bg-white border-[#E8DEC8] hover:border-[#7A1526]/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="font-mono text-[10px] font-bold text-[#7A1526]">{rep.code}</span>
                    {rep.isPolicyBlocked ? (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                        POLICY BLOCKED
                      </span>
                    ) : rep.needsRun ? (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-[#F4ECE1] text-[#50131E]">
                        RESULT RUN
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800">
                        LIVE COHORT
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-[#2A1810]">{rep.title}</div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right: Report Preview & Export Workspace (~67%) */}
      <div className="lg:col-span-8 bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        {!selectedReport ? (
          <div className="p-10 text-center text-xs text-[#7A6451]">
            Select a report from the catalog to preview or export.
          </div>
        ) : (
          <>
            <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-serif font-bold text-[#2A1810]">
                    {selectedReport.title}
                  </h2>
                  <span className="font-mono text-xs text-[#7A1526] font-semibold">
                    ({selectedReport.code})
                  </span>
                </div>
                <p className="text-xs text-[#7A6451] mt-0.5">{selectedReport.description}</p>
                {scopeLabels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {scopeLabels.map((lbl, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-white border border-[#E8DEC8] text-[11px] font-medium text-[#5C4533]"
                      >
                        {lbl}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {!selectedReport.isPolicyBlocked && (
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  {selectedReport.supportedFormats.map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      disabled={exportBlocked}
                      onClick={() => onExport(selectedReport, fmt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#D5C6AF] hover:border-[#7A1526] text-[11px] font-semibold text-[#50131E] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Download className="w-3 h-3" />
                      <span>{fmt}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedReport.isPolicyBlocked ? (
              <div className="p-8 text-center space-y-2">
                <AlertOctagon className="w-10 h-10 text-amber-700 mx-auto" />
                <h4 className="text-sm font-serif font-bold text-[#2A1810]">
                  Policy Configuration Required
                </h4>
                <p className="text-xs text-[#7A6451] max-w-md mx-auto">
                  {selectedReport.blockedReason ||
                    "This report is restricted pending official NDA Academic Council policy directives."}
                </p>
              </div>
            ) : (
              <div className="p-4 sm:p-5 space-y-4">
                {/* Report-Specific Parameter Controls (ONLY shown when required by the report!) */}
                {(needsRun || needsThreshold || needsCadet) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-white p-3.5 rounded-xl border border-[#E8DEC8]">
                    {needsRun && onSelectRunId && (
                      <div>
                        <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">
                          Result Run *
                        </label>
                        <select
                          aria-label="Result Run"
                          value={selectedRunId}
                          onChange={(e) => onSelectRunId(e.target.value)}
                          className={inputCls}
                        >
                          <option value="">
                            {runs.length === 0 ? "No compatible result run" : "Select Result Run..."}
                          </option>
                          {runs.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.scopeLabel} ({r.state})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {needsThreshold && onThresholdChange && (
                      <div>
                        <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">
                          SGPA / CGPA Threshold *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="10"
                          placeholder="e.g. 5.5"
                          value={threshold}
                          onChange={(e) => onThresholdChange(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                    )}

                    {needsCadet && onSelectCadetId && (
                      <div>
                        <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">
                          Target Cadet *
                        </label>
                        <select
                          aria-label="Target Cadet"
                          value={selectedCadetId}
                          onChange={(e) => onSelectCadetId(e.target.value)}
                          className={inputCls}
                        >
                          <option value="">Select Cadet...</option>
                          {cadets.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.academyNumber} — {c.fullName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {previewLoading ? (
                  <div className="p-10 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#7A1526] mx-auto" />
                    <p className="text-xs text-[#7A6451] mt-2">Generating filtered report preview...</p>
                  </div>
                ) : previewError ? (
                  <div
                    role="alert"
                    className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{previewError}</span>
                    </div>
                    {onRetry && (
                      <button type="button" onClick={onRetry} className={`${ghostBtn} !h-7 !text-xs shrink-0`}>
                        <RefreshCw className="w-3 h-3" /> Retry
                      </button>
                    )}
                  </div>
                ) : needsThreshold && !threshold.trim() ? (
                  <div className="p-8 text-center text-xs text-[#7A6451] bg-white rounded-xl border border-[#E8DEC8]">
                    Enter a cut-off threshold above (no default threshold is assumed by NDA ASTRA).
                  </div>
                ) : needsCadet && !selectedCadetId ? (
                  <div className="p-8 text-center text-xs text-[#7A6451] bg-white rounded-xl border border-[#E8DEC8]">
                    Select a cadet above to inspect their authorized report.
                  </div>
                ) : previewData ? (
                  <>
                    {/* Metadata + Search + Total Count Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-3.5 py-2.5 rounded-xl border border-[#E8DEC8]">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C4533]">
                        <span>
                          Total matching records: <strong className="text-[#7A1526]">{rawRows.length}</strong>
                        </span>
                        {rowSearch && filteredRows.length !== rawRows.length && (
                          <span>
                            (Filtered view: <strong>{filteredRows.length}</strong>)
                          </span>
                        )}
                        {previewData.meta &&
                          Object.entries(previewData.meta)
                            .filter(([k]) => k !== "Generated by")
                            .map(([k, v]) => (
                              <span key={k} className="text-[11px] text-[#7A6451]">
                                <strong>{k}:</strong> {v}
                              </span>
                            ))}
                      </div>

                      {rawRows.length > 0 && (
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#8C7A6B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={rowSearch}
                            onChange={(e) => {
                              setRowSearch(e.target.value);
                              setPage(1);
                            }}
                            placeholder="Filter preview rows…"
                            aria-label="Filter preview rows"
                            className={`${inputCls} !h-8 pl-8 w-48`}
                          />
                        </div>
                      )}
                    </div>

                    {filteredRows.length === 0 ? (
                      <div className="p-10 text-center text-xs text-[#7A6451] bg-white rounded-xl border border-[#E8DEC8] space-y-2">
                        <p className="font-semibold text-[#2A1810]">
                          No records match the current report scope and filters.
                        </p>
                        {onClearFilters && (
                          <button type="button" onClick={onClearFilters} className={`${ghostBtn} !h-7 !text-xs`}>
                            Clear Cohort Filters
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="bg-white rounded-xl border border-[#E8DEC8] overflow-hidden">
                        <div className="overflow-x-auto max-h-[460px]">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead className="sticky top-0 z-10">
                              <tr className="bg-[#50131E] text-[#FAF6EE] uppercase tracking-wider text-[11px]">
                                <th className="py-2.5 px-3 w-10">#</th>
                                {previewData.columns.map((c) => (
                                  <th key={c.key} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (sortCol === c.key) setSortAsc((s) => !s);
                                        else {
                                          setSortCol(c.key);
                                          setSortAsc(true);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 hover:text-[#F0BE48]"
                                    >
                                      <span>{c.label}</span>
                                      <ArrowUpDown className="w-3 h-3 opacity-70" />
                                    </button>
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
                              {pagedRows.map((row, idx) => (
                                <tr key={idx} className="hover:bg-[#FAF6EE]">
                                  <td className="py-2 px-3 font-mono text-[#7A6451]">
                                    {(safePage - 1) * pageSize + idx + 1}
                                  </td>
                                  {previewData.columns.map((c) => {
                                    const val = row[c.key];
                                    return (
                                      <td
                                        key={c.key}
                                        lang={c.key === "nameHindi" ? "hi" : undefined}
                                        className="py-2 px-3 whitespace-nowrap"
                                      >
                                        {val === null || val === undefined || val === "" ? (
                                          <span className="text-[#8C7A6B]">—</span>
                                        ) : typeof val === "boolean" ? (
                                          val ? "Yes" : "No"
                                        ) : (
                                          String(val)
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {totalPages > 1 && (
                          <div className="px-4 py-2.5 bg-[#FAF6EE] border-t border-[#E8DEC8] flex items-center justify-between text-xs text-[#5C4533]">
                            <span>
                              Showing{" "}
                              <strong>
                                {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredRows.length)}
                              </strong>{" "}
                              of <strong>{filteredRows.length}</strong> (Exports include all{" "}
                              <strong>{rawRows.length}</strong> matching records)
                            </span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={safePage <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className={`${ghostBtn} !h-7 !px-2.5 !text-xs`}
                              >
                                Previous
                              </button>
                              <button
                                type="button"
                                disabled={safePage >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className={`${ghostBtn} !h-7 !px-2.5 !text-xs`}
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
