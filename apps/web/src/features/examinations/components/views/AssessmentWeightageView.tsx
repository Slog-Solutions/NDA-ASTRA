import React, { useState } from "react";
import { Scale, CheckCircle2, AlertTriangle, ShieldCheck, Search } from "lucide-react";
import { AssessmentWeightageItem } from "../../types/examination.types";

interface AssessmentWeightageViewProps {
  weightages: AssessmentWeightageItem[];
}

export const AssessmentWeightageView: React.FC<AssessmentWeightageViewProps> = ({
  weightages,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedItem, setSelectedItem] = useState<AssessmentWeightageItem | null>(null);

  const filtered = weightages.filter(
    (w) =>
      w.subjectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.subjectCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.stream.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Scale className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Assessment & Weightage Distribution
            </h2>
            <p className="text-xs text-[#7A6451]">
              Strict examination rule enforcement: all course assessment components must sum exactly to 100%.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Filter subjects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
          />
          <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Grid of Weightage Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((w) => {
          const isValid = w.totalWeightage === 100;
          return (
            <div
              key={w.id}
              className="bg-[#FCF9F5] border border-[#E8DEC8] rounded-xl p-5 shadow-sm space-y-4"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#EFE5D4] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs px-2 py-0.5 rounded bg-[#FAF2E6] text-[#7A1526] border border-[#C5A059]/40">
                      {w.subjectCode}
                    </span>
                    <span className="text-xs text-[#6C533E]">
                      {w.stream} • Sem {w.semester}
                    </span>
                  </div>
                  <h3 className="text-sm font-serif font-bold text-[#2A1810] mt-1">
                    {w.subjectName}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5">
                  {isValid ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#DEF7EC] text-[#03543F]">
                      <CheckCircle2 className="w-3 h-3" /> 100% Balanced
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FDE8E8] text-[#9B1C1C]">
                      <AlertTriangle className="w-3 h-3" /> Sum: {w.totalWeightage}%
                    </span>
                  )}
                </div>
              </div>

              {/* Assessment Breakdown Bars */}
              <div className="space-y-2.5">
                {w.assessments.map((a, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs text-[#2A1810]">
                      <span className="font-medium text-[#4A3222]">{a.type}</span>
                      <span className="font-semibold">
                        {a.weightage}% (Max: {a.maxMarks})
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#EFE5D4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#7A1526] to-[#A32439] rounded-full"
                        style={{ width: `${a.weightage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer info */}
              <div className="flex items-center justify-between pt-2 border-t border-[#EFE5D4] text-[11px] text-[#7A6451]">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" />
                  Policy Version: <strong>{w.policyVersion}</strong>
                </span>
                <span className="font-semibold text-[#03543F]">{w.status}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
