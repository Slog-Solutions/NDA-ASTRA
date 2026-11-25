import React from "react";
import { Users, GraduationCap, BookOpen, Layers } from "lucide-react";
import type { AcademicStats, AcademicTabKey } from "../types/academic.types";

interface AcademicKpiGridProps {
  stats: AcademicStats;
  onCardClick?: (tab: AcademicTabKey) => void;
}

export const AcademicKpiGrid: React.FC<AcademicKpiGridProps> = ({
  stats,
  onCardClick,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mb-6">
      {/* 1. Academic Streams */}
      <button
        type="button"
        onClick={() => onCardClick?.("streams")}
        className="bg-white dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex items-center gap-4 transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] hover:-translate-y-0.5 text-left group"
      >
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#761C2C] flex items-center justify-center text-white shadow-md shrink-0">
          <Users className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#7C6E65] dark:text-[#A8988B] tracking-wide">
            Academic Streams
          </p>
          <h3 className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-tight leading-none my-1 font-serif">
            {stats.academicStreams.value}
          </h3>
          <p className="text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B]">
            B.Sc, B.Tech, B.Sc(CS), BA
          </p>
        </div>
      </button>

      {/* 2. Academy Courses / Batches */}
      <button
        type="button"
        onClick={() => onCardClick?.("courses")}
        className="bg-white dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex items-center gap-4 transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] hover:-translate-y-0.5 text-left group"
      >
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#1E4E8C] flex items-center justify-center text-white shadow-md shrink-0">
          <GraduationCap className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#7C6E65] dark:text-[#A8988B] tracking-wide">
            Academy Courses / Batches
          </p>
          <h3 className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-tight leading-none my-1 font-serif">
            {stats.academyCourses.value}
          </h3>
          <p className="text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B]">
            145th to 150th Course
          </p>
        </div>
      </button>

      {/* 3. Subjects */}
      <button
        type="button"
        onClick={() => onCardClick?.("subjects")}
        className="bg-white dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex items-center gap-4 transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] hover:-translate-y-0.5 text-left group"
      >
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#B87A28] flex items-center justify-center text-white shadow-md shrink-0">
          <BookOpen className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#7C6E65] dark:text-[#A8988B] tracking-wide">
            Subjects
          </p>
          <h3 className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-tight leading-none my-1 font-serif">
            {stats.subjects.value}
          </h3>
          <p className="text-[11px] font-medium text-[#1E7E34] dark:text-[#4ADE80]">
            All active &amp; credit-mapped
          </p>
        </div>
      </button>

      {/* 4. Active Classes */}
      <button
        type="button"
        onClick={() => onCardClick?.("classes")}
        className="bg-white dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex items-center gap-4 transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] hover:-translate-y-0.5 text-left group"
      >
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#237844] flex items-center justify-center text-white shadow-md shrink-0">
          <Layers className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#7C6E65] dark:text-[#A8988B] tracking-wide">
            Active Classes
          </p>
          <h3 className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-tight leading-none my-1 font-serif">
            {stats.activeClasses.value}
          </h3>
          <p className="text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B]">
            Section groups operational
          </p>
        </div>
      </button>
    </div>
  );
};
