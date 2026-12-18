import React, { useEffect, useState } from "react";
import { Scale } from "lucide-react";
import { GradingPolicy } from "../../types/results.types";
import { EmptyState } from "../../../../components/NdaUi";

interface GradingPoliciesViewProps {
  policies: GradingPolicy[];
}

export const GradingPoliciesView: React.FC<GradingPoliciesViewProps> = ({ policies }) => {
  const [selectedPolicy, setSelectedPolicy] = useState<GradingPolicy | null>(policies[0] ?? null);

  useEffect(() => {
    if (!selectedPolicy && policies[0]) {
      setSelectedPolicy(policies[0]);
    }
  }, [policies, selectedPolicy]);

  return (
    <div className="space-y-6">
      {/* Header Info Banner */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Scale className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Institutional Grading Policy Registry
            </h2>
            <p className="text-xs text-[#7A6451]">
              Versioned grading policy definitions, grade bands, and rounding rules configured in the NDA ASTRA registry.
            </p>
          </div>
        </div>
      </div>

      {policies.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E8DDCE] shadow-sm">
          <EmptyState noun="grading policy versions" />
        </div>
      ) : (
      /* Main Layout: Policies List on Left, Detail Bands on Right */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Policy Cards (~40% width) */}
        <div className="lg:col-span-5 space-y-3">
          {policies.map((pol) => {
            const isSelected = selectedPolicy?.id === pol.id;
            return (
              <div
                key={pol.id}
                onClick={() => setSelectedPolicy(pol)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? "bg-[#FAF5EC] border-[#7A1526] ring-1 ring-[#7A1526] shadow-sm"
                    : "bg-[#FCF9F5] border-[#E8DEC8] hover:border-[#7A1526]/40"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono text-xs font-bold text-[#7A1526]">{pol.code}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      pol.status === "Confirmed"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {pol.status}
                  </span>
                </div>
                <h3 className="text-xs font-bold text-[#2A1810] mb-1">{pol.name}</h3>
                <div className="text-[11px] text-[#7A6451] space-y-0.5">
                  <p>• Version: {pol.version} | Rounding: {pol.roundingRule}</p>
                  {pol.approvedBy && <p>• Approved By: {pol.approvedBy}</p>}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Grade Bands Matrix (~60% width) */}
        {selectedPolicy && (
          <div className="lg:col-span-7 bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-serif font-bold text-[#2A1810]">
                  Grade Bands & Point Allocation Matrix
                </h3>
                <p className="text-xs text-[#7A6451]">
                  Policy: <span className="font-mono font-semibold">{selectedPolicy.code}</span> (v{selectedPolicy.version})
                </p>
              </div>
              <span className="text-xs text-[#5C4533] bg-[#EFE5D4] px-2.5 py-1 rounded-md font-semibold">
                Lowest passing grade: {selectedPolicy.passingGrade}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                    <th className="py-2.5 px-4 text-center w-16">Grade</th>
                    <th className="py-2.5 px-4 text-center w-24">Grade Points</th>
                    <th className="py-2.5 px-4 text-center w-32">Percentage Band</th>
                    <th className="py-2.5 px-4">Performance Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
                  {selectedPolicy.gradeBands.map((band) => (
                    <tr key={band.grade} className="hover:bg-[#F6EFE5] transition-colors">
                      <td className="py-2.5 px-4 text-center font-bold font-mono text-[#7A1526]">
                        {band.grade}
                      </td>
                      <td className="py-2.5 px-4 text-center font-bold">
                        {band.points.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono">
                        {band.minMarks}% – {band.maxMarks}%
                      </td>
                      <td className="py-2.5 px-4 text-[#5C4533] font-medium">
                        {band.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
};

