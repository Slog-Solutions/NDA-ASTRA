import React from "react";
import { CheckCircle2, Clock, Globe, ShieldAlert, ArrowRight, Eye } from "lucide-react";
import { CompilationBatch } from "../../types/results.types";

interface CompilationOverviewViewProps {
  batches: CompilationBatch[];
  onSelectBatch?: (b: CompilationBatch) => void;
  onNavigateCompile?: () => void;
}

export const CompilationOverviewView: React.FC<CompilationOverviewViewProps> = ({
  batches,
  onSelectBatch,
  onNavigateCompile,
}) => {
  const getLifecycleBadge = (state: string) => {
    switch (state) {
      case "Published":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">Published</span>;
      case "Approved":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800">Approved</span>;
      case "Moderated":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800">Moderated</span>;
      case "Under Review":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">Under Review</span>;
      case "Preliminary":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-100 text-purple-800">Preliminary</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-stone-100 text-stone-700">{state}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Lifecycle Reference Pipeline */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm">
        <h3 className="text-xs font-semibold text-[#5C4533] uppercase tracking-wider mb-3">
          NDA Academic Result Lifecycle Stages
        </h3>
        <div className="flex items-center justify-between text-xs font-medium text-[#7A6451] overflow-x-auto pb-1 gap-2">
          {["Draft", "Submitted", "Validated", "Preliminary", "Under Review", "Moderated", "Approved", "Published"].map((stage, idx, arr) => (
            <React.Fragment key={stage}>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E0D5C1] shadow-2xs whitespace-nowrap">
                <span className="w-5 h-5 rounded-full bg-[#7A1526]/10 text-[#7A1526] flex items-center justify-center text-[10px] font-bold">
                  {idx + 1}
                </span>
                <span>{stage}</span>
              </div>
              {idx < arr.length - 1 && <span className="text-[#C5A059] font-bold">→</span>}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Batches Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-serif font-bold text-[#2A1810]">
              Academic Compilation Batches
            </h2>
            <p className="text-xs text-[#7A6451]">
              Recent cohort results processed under statutory grading policies
            </p>
          </div>
          {onNavigateCompile && (
            <button
              onClick={onNavigateCompile}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center gap-1.5 shadow"
            >
              <span>Run New Compilation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Batch Code</th>
                <th className="py-2.5 px-4">Academic Scope</th>
                <th className="py-2.5 px-4">Grading Policy</th>
                <th className="py-2.5 px-4 text-center">Total Cadets</th>
                <th className="py-2.5 px-4 text-center">Pass / Fail</th>
                <th className="py-2.5 px-4 text-center">Avg SGPA</th>
                <th className="py-2.5 px-4 text-center">Status</th>
                <th className="py-2.5 px-4 text-center">Compiled Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {batches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center">
                    <p className="font-serif font-bold text-base text-[#7A1526]">
                      No Compilation Batches Recorded Yet
                    </p>
                    <p className="text-xs text-[#6B5B51] mt-1 max-w-md mx-auto">
                      Complete marks entry, validation, and grading policy setup, then click &ldquo;Run New Compilation&rdquo; to compile results.
                    </p>
                  </td>
                </tr>
              ) : (
                batches.map((b) => (
                <tr key={b.id} className="hover:bg-[#F6EFE5] transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">
                    {b.batchCode}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{b.course}</div>
                  </td>
                  <td className="py-3 px-4 text-[#5C4533] font-mono text-[11px]">
                    {b.policyCode}
                  </td>
                  <td className="py-3 px-4 text-center font-bold">{b.totalCadets ?? "—"}</td>
                  <td className="py-3 px-4 text-center">
                    <span className="text-emerald-700 font-semibold">{b.passedCount ?? "—"} P</span>
                    {" / "}
                    <span className="text-red-700 font-semibold">{b.failedCount ?? "—"} F</span>
                    {(b.withheldCount ?? 0) > 0 && (
                      <span className="text-amber-700 font-semibold"> ({b.withheldCount} W)</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-[#7A1526]">
                    {b.averageSgpa == null ? "—" : b.averageSgpa.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {getLifecycleBadge(b.lifecycleState)}
                  </td>
                  <td className="py-3 px-4 text-center text-[#7A6451] text-[11px]">
                    {b.compiledAt}
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
