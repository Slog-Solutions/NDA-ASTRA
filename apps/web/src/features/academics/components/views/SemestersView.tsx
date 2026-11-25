import React from "react";
import { Plus, Calendar } from "lucide-react";
import type { SemesterItem } from "../../types/academic.types";

interface SemestersViewProps {
  semesters: SemesterItem[];
}

export const SemestersView: React.FC<SemestersViewProps> = ({ semesters }) => {
  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden p-6 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8]">
            Semester Master &amp; Terms
          </h3>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
            Term periods, examination schedule bounds and academic progression order
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.alert("Academic calendar is locked for Academic Year 2024-25.")}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-all self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Configure Term</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {semesters.map((sem) => (
          <div
            key={sem.id}
            className="p-4 rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] bg-[#FAF7F2] dark:bg-[#281D1A] space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-lg bg-[#761C2C] text-white font-mono font-bold flex items-center justify-center text-xs">
                S{sem.number}
              </span>
              <span className="text-[11px] font-medium text-[#1E7E34] bg-[#E6F4EA] px-2 py-0.5 rounded-full">
                Active Term
              </span>
            </div>

            <div>
              <h4 className="font-bold text-sm text-[#231A17] dark:text-[#F8F2E8]">{sem.label}</h4>
              <p className="text-xs text-[#7C6E65] dark:text-[#A8988B] mt-0.5">
                Academic Year: <strong>{sem.academicYear?.label || "2024–25"}</strong>
              </p>
            </div>

            <div className="text-[11px] text-[#5A4B42] dark:text-[#D9C4A5] pt-2 border-t border-[#E8DDCE]/50 space-y-1">
              <div className="flex justify-between">
                <span>Subject Offerings:</span>
                <span className="font-semibold">{sem.subjectCount} Subjects</span>
              </div>
              <div className="flex justify-between">
                <span>Term Duration:</span>
                <span>{sem.startDate ? `${sem.startDate} to ${sem.endDate}` : "5 Months Standard"}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
