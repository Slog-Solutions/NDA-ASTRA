import React, { useState } from "react";
import { ShieldAlert, AlertTriangle, CheckCircle2, Search, Filter } from "lucide-react";
import { ReconciliationDiscrepancy } from "../../types/results.types";

interface VerificationReconciliationViewProps {
  discrepancies: ReconciliationDiscrepancy[];
}

export const VerificationReconciliationView: React.FC<VerificationReconciliationViewProps> = ({
  discrepancies,
}) => {
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = discrepancies.filter(
    (d) =>
      d.subjectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.subjectCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.cadetRef && d.cadetRef.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#C05621]/10 border border-[#C05621]/20 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-[#C05621]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Result Verification & Pre-Compilation Reconciliation Center
            </h2>
            <p className="text-xs text-[#7A6451]">
              Audit missing marks, unsubmitted assessments, unresolved amendments, and curriculum gaps before official tabulation.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Search discrepancies..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
          />
          <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4 w-28">Severity</th>
                <th className="py-2.5 px-4 w-44">Discrepancy Type</th>
                <th className="py-2.5 px-4">Subject & Assessment</th>
                <th className="py-2.5 px-4">Cadet Reference</th>
                <th className="py-2.5 px-4">Issue Description</th>
                <th className="py-2.5 px-4">Action Required</th>
                <th className="py-2.5 px-4 text-center w-24">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {filtered.map((d) => (
                <tr key={d.id} className="hover:bg-[#F6EFE5] transition-colors">
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        d.severity === "CRITICAL"
                          ? "bg-red-100 text-red-800"
                          : d.severity === "HIGH"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {d.severity}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#7A1526]">
                    {d.category}
                  </td>
                  <td className="py-3 px-4 font-semibold">
                    {d.subjectCode} • {d.subjectName}
                  </td>
                  <td className="py-3 px-4 text-[#5C4533]">
                    {d.cadetRef || "Cohort-Wide"}
                  </td>
                  <td className="py-3 px-4 text-[#5C4533]">{d.description}</td>
                  <td className="py-3 px-4 font-medium text-[#7A1526]">
                    {d.actionRequired}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                      Open
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
