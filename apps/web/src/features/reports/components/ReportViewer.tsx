import React from "react";
import { Download, AlertOctagon, Loader2, AlertCircle } from "lucide-react";
import { ReportDefinition, ExportFormat } from "../types/reports.types";
import { ReportPreviewData } from "../services/reports.service";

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
  previewData?: ReportPreviewData | null;
  previewLoading?: boolean;
  previewError?: string | null;
}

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
  previewData,
  previewLoading = false,
  previewError = null,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Report Catalog (~35% width) */}
      <div className="lg:col-span-4 bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm space-y-2.5">
        <h3 className="text-xs font-semibold text-[#5C4533] uppercase tracking-wider mb-2">
          Statutory Report Catalog
        </h3>
        {reports.length === 0 ? (
          <p className="text-xs text-[#7A6451] py-4 text-center">No reports loaded from backend.</p>
        ) : (
          reports.map((rep) => {
            const isSelected = rep.id === selectedReport?.id;
            return (
              <div
                key={rep.id}
                onClick={() => onSelectReport(rep.id)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? "bg-[#FAF5EC] border-[#7A1526] ring-1 ring-[#7A1526] shadow-sm"
                    : "bg-white border-[#E8DEC8] hover:border-[#7A1526]/40"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] font-bold text-[#7A1526]">{rep.code}</span>
                  {rep.isPolicyBlocked ? (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      POLICY BLOCKED
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800">
                      AVAILABLE
                    </span>
                  )}
                </div>
                <h4 className="text-xs font-bold text-[#2A1810]">{rep.title}</h4>
                <p className="text-[11px] text-[#7A6451] mt-1 line-clamp-2">{rep.description}</p>
              </div>
            );
          })
        )}
      </div>

      {/* Right: Selected Report View & Export Controls (~65% width) */}
      <div className="lg:col-span-8 bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        {!selectedReport ? (
          <div className="p-10 text-center text-xs text-[#7A6451]">
            Select a report from the catalog to preview or export.
          </div>
        ) : (
          <>
            <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-serif font-bold text-[#2A1810]">
                    {selectedReport.title}
                  </h2>
                  <span className="font-mono text-xs text-[#7A1526] font-semibold">
                    ({selectedReport.code})
                  </span>
                </div>
                <p className="text-xs text-[#7A6451] mt-0.5">{selectedReport.description}</p>
              </div>

              {!selectedReport.isPolicyBlocked && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {selectedReport.supportedFormats.map((fmt) => (
                    <button
                      key={fmt}
                      onClick={() => onExport(selectedReport, fmt)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-[#D5C6AF] text-[#2A1810] hover:bg-[#FAF6EE] hover:border-[#7A1526] flex items-center gap-1 shadow-xs transition-all"
                    >
                      <Download className="w-3 h-3 text-[#7A1526]" />
                      <span>{fmt}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Parameter Bar for Run / Threshold if applicable */}
            {!selectedReport.isPolicyBlocked && (
              <div className="px-5 py-3 bg-[#FAF6EE] border-b border-[#E8DEC8] flex flex-wrap items-center gap-4 text-xs">
                {runs.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#5C4533]">Result Run:</span>
                    <select
                      value={selectedRunId}
                      onChange={(e) => onSelectRunId?.(e.target.value)}
                      className="bg-white border border-[#D5C6AF] rounded px-2 py-1 text-xs text-[#2A1810]"
                    >
                      {runs.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.scopeLabel} ({r.state})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#5C4533]">Threshold (if required):</span>
                  <input
                    type="number"
                    step="0.1"
                    value={threshold}
                    onChange={(e) => onThresholdChange?.(e.target.value)}
                    placeholder="e.g. 5.0"
                    className="w-24 bg-white border border-[#D5C6AF] rounded px-2 py-1 text-xs text-[#2A1810]"
                  />
                </div>
              </div>
            )}

            {/* Report Body */}
            <div className="p-5">
              {selectedReport.isPolicyBlocked ? (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-5 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center mx-auto text-amber-700">
                    <AlertOctagon className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-serif font-bold text-amber-900">
                    Official Report Generation Suspended
                  </h3>
                  <p className="text-xs text-amber-800 max-w-lg mx-auto leading-relaxed">
                    {selectedReport.blockedReason}
                  </p>
                  <div className="text-[11px] text-amber-700 bg-white/60 border border-amber-200 rounded-lg p-2.5 max-w-md mx-auto">
                    In strict compliance with NDA ASTRA accuracy standards, unratified policies or experimental rankings are never fabricated or computed with placeholder algorithms.
                  </div>
                </div>
              ) : previewLoading ? (
                <div className="py-10 text-center space-y-2">
                  <Loader2 className="w-6 h-6 animate-spin text-[#7A1526] mx-auto" />
                  <p className="text-xs text-[#7A6451]">Loading live report preview...</p>
                </div>
              ) : previewError ? (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{previewError}</span>
                </div>
              ) : previewData ? (
                <div className="space-y-4">
                  <div className="bg-[#FAF6EE] rounded-lg p-3 border border-[#E0D5C1] text-xs flex items-center justify-between text-[#5C4533]">
                    <span className="font-semibold">
                      {previewData.subtitle || selectedReport.title}
                    </span>
                    <span className="text-[11px] text-[#7A6451]">
                      Records: {previewData.rows.length}
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-[#E8DEC8]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                          {previewData.columns.map((col) => (
                            <th key={col.key} className="py-2 px-3">
                              {col.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
                        {previewData.rows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={Math.max(1, previewData.columns.length)}
                              className="py-6 text-center text-[#7A6451]"
                            >
                              No records matched the current criteria.
                            </td>
                          </tr>
                        ) : (
                          previewData.rows.slice(0, 50).map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-[#F6EFE5] transition-colors">
                              {previewData.columns.map((col) => (
                                <td key={col.key} className="py-2.5 px-3">
                                  {row[col.key] !== null && row[col.key] !== undefined
                                    ? String(row[col.key])
                                    : "—"}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
