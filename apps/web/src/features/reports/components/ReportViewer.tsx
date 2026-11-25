import React from "react";
import { Download, AlertOctagon, FileSpreadsheet, FileText, CheckCircle2 } from "lucide-react";
import { ReportDefinition, ExportFormat } from "../types/reports.types";

interface ReportViewerProps {
  reports: ReportDefinition[];
  selectedReport: ReportDefinition;
  onSelectReport: (id: string) => void;
  onExport: (report: ReportDefinition, format: ExportFormat) => void;
}

export const ReportViewer: React.FC<ReportViewerProps> = ({
  reports,
  selectedReport,
  onSelectReport,
  onExport,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Report Catalog (~35% width) */}
      <div className="lg:col-span-4 bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm space-y-2.5">
        <h3 className="text-xs font-semibold text-[#5C4533] uppercase tracking-wider mb-2">
          Statutory Report Catalog
        </h3>
        {reports.map((rep) => {
          const isSelected = selectedReport.id === rep.id;
          return (
            <div
              key={rep.id}
              onClick={() => onSelectReport(rep.id)}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                isSelected
                  ? "bg-[#FAF5EC] border-[#7A1526] ring-1 ring-[#7A1526] shadow-xs"
                  : "bg-white border-[#E0D5C1] hover:border-[#7A1526]/40"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[10px] font-bold text-[#7A1526]">{rep.code}</span>
                {rep.isPolicyBlocked ? (
                  <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 uppercase">
                    Policy Blocked
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                    Available
                  </span>
                )}
              </div>
              <h4 className="text-xs font-bold text-[#2A1810] mb-0.5">{rep.title}</h4>
              <p className="text-[11px] text-[#7A6451] line-clamp-2">{rep.description}</p>
            </div>
          );
        })}
      </div>

      {/* Right: Report Preview & Export Canvas (~65% width) */}
      <div className="lg:col-span-8 bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        {/* Report Top Header */}
        <div className="p-5 border-b border-[#E8DEC8] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs font-bold text-[#7A1526]">{selectedReport.code}</span>
              <span className="text-xs text-[#7A6451]">• {selectedReport.category}</span>
            </div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              {selectedReport.title}
            </h2>
            <p className="text-xs text-[#7A6451] mt-0.5">{selectedReport.description}</p>
          </div>

          {/* Export Action Buttons */}
          {!selectedReport.isPolicyBlocked && (
            <div className="flex items-center gap-1.5 self-end sm:self-auto flex-wrap">
              {selectedReport.supportedFormats.map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => onExport(selectedReport, fmt)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#FAF6EE] text-[#7A1526] border border-[#D5C6AF] flex items-center gap-1 shadow-xs transition-colors"
                >
                  <Download className="w-3 h-3 text-[#7A1526]" />
                  <span>{fmt}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Report Body */}
        <div className="p-5">
          {selectedReport.isPolicyBlocked ? (
            /* Explicit Policy-Blocked Notice (No fake statistics) */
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
          ) : (
            /* Sample Preview Table */
            <div className="space-y-4">
              <div className="bg-[#FAF6EE] rounded-lg p-3 border border-[#E0D5C1] text-xs flex items-center justify-between text-[#5C4533]">
                <span className="font-semibold">Showing Cohort Roster: Course 154 • B.Sc. (Computer Science) • Semester II</span>
                <span className="text-[11px] text-[#7A6451]">Official Records: 142 Cadets</span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#E8DEC8]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                      <th className="py-2 px-3 text-center w-14">Rank</th>
                      <th className="py-2 px-3">Academy No.</th>
                      <th className="py-2 px-3">Cadet Name</th>
                      <th className="py-2 px-3">Squadron</th>
                      <th className="py-2 px-3 text-center">Earned Credits</th>
                      <th className="py-2 px-3 text-center">SGPA</th>
                      <th className="py-2 px-3 text-center">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
                    {[
                      { rank: 1, no: "NDA/154/001", name: "Cdt. Arjun Singh", sqd: "Alpha", credits: 24, sgpa: 9.68, res: "PASS" },
                      { rank: 2, no: "NDA/154/002", name: "Cdt. Vihaan Sharma", sqd: "Bravo", credits: 24, sgpa: 9.45, res: "PASS" },
                      { rank: 3, no: "NDA/154/004", name: "Cdt. Aditya Rao", sqd: "Delta", credits: 24, sgpa: 9.12, res: "PASS" },
                      { rank: 4, no: "NDA/154/007", name: "Cdt. Siddharth Kulkarni", sqd: "Golf", credits: 24, sgpa: 8.95, res: "PASS" },
                      { rank: 5, no: "NDA/154/003", name: "Cdt. Karan Mehta", sqd: "Charlie", credits: 24, sgpa: 8.85, res: "PASS" },
                    ].map((row) => (
                      <tr key={row.no} className="hover:bg-[#F6EFE5] transition-colors">
                        <td className="py-2.5 px-3 text-center font-bold font-mono text-[#7A1526]">
                          {row.rank}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">{row.no}</td>
                        <td className="py-2.5 px-3">{row.name}</td>
                        <td className="py-2.5 px-3 text-[#5C4533]">{row.sqd}</td>
                        <td className="py-2.5 px-3 text-center font-mono">{row.credits}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-[#7A1526]">
                          {row.sgpa.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-emerald-700">
                          {row.res}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
