import React, { useState } from "react";
import { Award, BookOpen, Plus, ShieldCheck } from "lucide-react";
import { DEFAULT_CURRICULUM } from "../../services/academic.service";

export const CurriculumView: React.FC = () => {
  const [selectedCurriculumId, setSelectedCurriculumId] = useState(DEFAULT_CURRICULUM[0]?.id || "");
  const current = DEFAULT_CURRICULUM.find((c) => c.id === selectedCurriculumId) || DEFAULT_CURRICULUM[0];

  const totalCredits = current?.subjects.reduce((sum, s) => sum + s.credits, 0) || 0;

  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden p-6 select-none space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8]">
            Curriculum Mapping &amp; Credit Allocation
          </h3>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
            Stream-semester credit structure and official syllabus version matrix
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedCurriculumId}
            onChange={(e) => setSelectedCurriculumId(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs font-semibold text-[#231A17] dark:text-[#F8F2E8]"
          >
            {DEFAULT_CURRICULUM.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Curriculum Summary Metric Banner */}
      <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div>
          <span className="text-[#8C7A6B]">Curriculum Specification:</span>
          <h4 className="font-bold text-sm text-[#761C2C] dark:text-[#D4AF37] mt-0.5">{current?.label}</h4>
        </div>
        <div className="flex items-center gap-6">
          <div>
            <span className="text-[#8C7A6B] block">Status:</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">● {current?.status}</span>
          </div>
          <div>
            <span className="text-[#8C7A6B] block">Total Mapped Credits:</span>
            <span className="font-bold text-sm text-[#231A17] dark:text-[#F8F2E8] font-mono">{totalCredits} Credits</span>
          </div>
        </div>
      </div>

      {/* Subjects In Curriculum Table */}
      <div className="overflow-x-auto border border-[#E8DDCE] dark:border-[#3D2C28] rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] font-semibold text-[#7C6E65] uppercase text-[11px]">
            <tr>
              <th className="p-3">Semester</th>
              <th className="p-3">Subject Code</th>
              <th className="p-3">Subject Name</th>
              <th className="p-3 text-center">Credits</th>
              <th className="p-3 text-center">Type</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0E6D8] dark:divide-[#322421]">
            {current?.subjects.map((s) => (
              <tr key={s.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#251A18] transition-colors">
                <td className="p-3 font-semibold">{s.semesterLabel}</td>
                <td className="p-3 font-mono font-bold text-[#761C2C] dark:text-[#D4AF37]">{s.code}</td>
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3 text-center font-mono font-bold">{s.credits}</td>
                <td className="p-3 text-center">
                  <span className="inline-block px-2 py-0.5 rounded bg-[#F3ECE0] dark:bg-[#281D1A] text-[10px] font-semibold">
                    {s.isElective ? "Elective" : "Mandatory Core"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
