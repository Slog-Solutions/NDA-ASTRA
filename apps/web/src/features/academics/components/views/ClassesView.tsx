import React from "react";
import { Plus, Layers } from "lucide-react";
import type { ClassGroupItem } from "../../types/academic.types";

interface ClassesViewProps {
  classes: ClassGroupItem[];
}

export const ClassesView: React.FC<ClassesViewProps> = ({ classes }) => {
  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden p-6 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8]">
            Academic Classes &amp; Sections
          </h3>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
            Section groupings for instruction delivery, attendance and continuous assessment
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.alert("New section creation requires Exam Cell authorization.")}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-all self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Class Section</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {classes.map((cl) => (
          <div
            key={cl.id}
            className="p-4 rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] bg-[#FAF7F2] dark:bg-[#281D1A] space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-sm text-[#761C2C] dark:text-[#D4AF37]">
                {cl.code}
              </span>
              <span className="text-[11px] font-semibold text-[#1E7E34] bg-[#E6F4EA] px-2 py-0.5 rounded-full">
                {cl.cadetCount} Cadets Allotted
              </span>
            </div>
            <h4 className="font-semibold text-xs text-[#231A17] dark:text-[#F8F2E8]">{cl.name}</h4>
            <div className="text-[11px] text-[#7C6E65] pt-2 border-t border-[#E8DDCE]/50 flex justify-between">
              <span>Course: <strong>{cl.course?.code || "145"}</strong></span>
              <span>Semester: <strong>{cl.semester?.label || "Sem I"}</strong></span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
