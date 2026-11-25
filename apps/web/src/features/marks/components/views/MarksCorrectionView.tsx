import React, { useState } from "react";
import { FileEdit, ArrowRight, Search, Plus } from "lucide-react";
import { MarksCorrectionItem } from "../../types/marks.types";

interface MarksCorrectionViewProps {
  corrections: MarksCorrectionItem[];
  onRequestCorrection: () => void;
}

export const MarksCorrectionView: React.FC<MarksCorrectionViewProps> = ({
  corrections,
  onRequestCorrection,
}) => {
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = corrections.filter(
    (c) =>
      c.cadetName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.academyNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.subjectName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <FileEdit className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Marks Correction & Amendment Workflow
            </h2>
            <p className="text-xs text-[#7A6451]">
              Authorized post-submission marks amendment trail with strict HoF / Result Admin oversight.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <input
              type="text"
              placeholder="Search corrections..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
            />
            <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            onClick={onRequestCorrection}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7A1526] hover:bg-[#63101E] text-white font-sans text-xs font-semibold shadow-sm border border-[#8E1B2D] shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Request Amendment</span>
          </button>
        </div>
      </div>

      {/* Corrections Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6EFE5] text-[#5C4533] text-[11px] font-bold uppercase tracking-wider border-b border-[#E8DEC8]">
                <th className="py-3 px-4">Cadet Reference</th>
                <th className="py-3 px-4">Subject & Assessment</th>
                <th className="py-3 px-4 text-center">Marks Change (Old → New)</th>
                <th className="py-3 px-4">Reason / Justification</th>
                <th className="py-3 px-4">Requested By</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-xs font-sans text-[#2A1810]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#F7F1E6]">
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#111827]">{item.cadetName}</div>
                    <div className="text-[11px] text-[#6C533E]">{item.academyNo}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#111827]">{item.subjectName}</div>
                    <div className="text-[11px] text-[#6C533E]">{item.assessmentTitle}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-gray-100 font-semibold text-[#4B5563]">
                        {item.previousAbsent ? "AB" : item.previousMarks}
                      </span>
                      <ArrowRight className="w-3 h-3 text-[#C5A059]" />
                      <span className="px-2 py-0.5 rounded bg-[#FAF2E6] font-bold text-[#7A1526] border border-[#C5A059]/40">
                        {item.newAbsent ? "AB" : item.newMarks}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 max-w-xs text-[#4B5563] text-[11px]">
                    {item.reason}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#111827]">{item.requestedBy}</div>
                    <div className="text-[10px] text-[#7A6451]">{item.requestedAt}</div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        item.status === "APPLIED"
                          ? "bg-[#DEF7EC] text-[#03543F]"
                          : item.status === "PENDING"
                          ? "bg-[#FEF08A]/50 text-[#854D0E]"
                          : "bg-[#FDE8E8] text-[#9B1C1C]"
                      }`}
                    >
                      {item.status}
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

