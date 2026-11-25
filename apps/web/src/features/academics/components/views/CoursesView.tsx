import React from "react";
import { Plus, BookOpen } from "lucide-react";
import type { CourseItem } from "../../types/academic.types";

interface CoursesViewProps {
  courses: CourseItem[];
}

export const CoursesView: React.FC<CoursesViewProps> = ({ courses }) => {
  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden p-6 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8]">
            Academy Courses / Batches
          </h3>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
            Official NDA entry cohorts and operational academic batches
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.alert("Course induction requires HQ authorization.")}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-all self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Induct New Course</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] text-[11px] font-semibold text-[#7C6E65] uppercase">
              <th className="p-3">Course Code</th>
              <th className="p-3">Course Title</th>
              <th className="p-3">Primary Stream</th>
              <th className="p-3 text-center">Induction Year</th>
              <th className="p-3 text-center">Cadets Enrolled</th>
              <th className="p-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0E6D8] dark:divide-[#322421]">
            {courses.map((c) => (
              <tr key={c.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#251A18] transition-colors">
                <td className="p-3 font-mono font-bold text-[#761C2C] dark:text-[#D4AF37]">{c.code}</td>
                <td className="p-3 font-semibold">{c.name}</td>
                <td className="p-3 text-[#5A4B42] dark:text-[#D9C4A5]">{c.stream?.name || "B.Sc."}</td>
                <td className="p-3 text-center font-mono">{c.startYear || 2024}</td>
                <td className="p-3 text-center font-bold text-[#1E7E34]">{c.cadetCount} Cadets</td>
                <td className="p-3 text-center">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#E6F4EA] text-[#137333]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#137333]" /> Active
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
