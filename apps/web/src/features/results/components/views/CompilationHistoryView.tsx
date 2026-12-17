import React from "react";
import { History, FileText, Download } from "lucide-react";
import { CompilationBatch } from "../../types/results.types";

interface CompilationHistoryViewProps {
  batches: CompilationBatch[];
}

export const CompilationHistoryView: React.FC<CompilationHistoryViewProps> = ({ batches }) => {
  return (
    <div className="space-y-6">
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
          <History className="w-5 h-5 text-[#7A1526]" />
        </div>
        <div>
          <h2 className="text-base font-serif font-bold text-[#2A1810]">
            Compilation History & Versioned Snapshots
          </h2>
          <p className="text-xs text-[#7A6451]">
            Archival record of all previous compilation runs, snapshot identifiers, and operator audit entries.
          </p>
        </div>
      </div>

      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Run Code</th>
                <th className="py-2.5 px-4">Scope</th>
                <th className="py-2.5 px-4">Compiled Date</th>
                <th className="py-2.5 px-4">Officer In-Charge</th>
                <th className="py-2.5 px-4 text-center">Batch Size</th>
                <th className="py-2.5 px-4 text-center">Highest SGPA</th>
                <th className="py-2.5 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {batches.map((b) => (
                <tr key={b.id} className="hover:bg-[#F6EFE5] transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">
                    {b.batchCode}
                  </td>
                  <td className="py-3 px-4">
                    {b.course} • {b.stream} (Sem {b.semester})
                  </td>
                  <td className="py-3 px-4 text-[#7A6451]">{b.compiledAt}</td>
                  <td className="py-3 px-4 text-[#5C4533]">{b.compiledBy}</td>
                  <td className="py-3 px-4 text-center font-bold">{b.totalCadets ?? "—"}</td>
                  <td className="py-3 px-4 text-center font-bold text-[#7A1526]">
                    {b.highestSgpa == null ? "—" : b.highestSgpa.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-center font-semibold text-emerald-800">
                    Archived Snapshot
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
