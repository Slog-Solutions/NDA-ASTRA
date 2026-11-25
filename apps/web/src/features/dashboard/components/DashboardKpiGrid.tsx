import React from "react";
import { Users, BookOpen, Layers, Calendar } from "lucide-react";
import { Link } from "react-router-dom";
import type { DashboardOverviewResponse } from "../types/dashboard.types";

interface KpiGridProps {
  kpis?: DashboardOverviewResponse["kpis"];
}

export const DashboardKpiGrid: React.FC<KpiGridProps> = ({ kpis }) => {
  const defaultKpis = {
    totalCadets: {
      value: "2,476",
      trend: "+21.8 Admin (+2.8% ↑)",
    },
    activeCourses: {
      value: 4,
      streams: "B.Sc., B.Tech., BCA, B.A.",
    },
    subjects: {
      value: 136,
      label: "Active Configured Subjects",
    },
    examsThisTerm: {
      value: 18,
      label: "6 Completed | 12 Upcoming",
    },
  };

  const data = kpis || defaultKpis;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mb-6">
      {/* KPI 1: Total Cadets */}
      <Link
        to="/cadets"
        className="group relative rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:border-[#89001D]/40 transition-all duration-200 hover:-translate-y-0.5"
      >
        <div className="flex items-center gap-4">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-[#801424] to-[#5C0D19] flex items-center justify-center text-white shadow-md shrink-0">
            <Users className="w-6 h-6" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7A6E65] dark:text-[#A3988E] block truncate">
              Total Cadets
            </span>
            <div className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#FAF5EE] leading-tight my-0.5">
              {data.totalCadets.value}
            </div>
            <p className="text-[11.5px] font-medium text-emerald-600 dark:text-emerald-400 truncate flex items-center gap-1">
              <span>{data.totalCadets.trend || "+2.8% ↑"}</span>
            </p>
          </div>
        </div>
      </Link>

      {/* KPI 2: Active Courses */}
      <Link
        to="/academics/streams"
        className="group relative rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:border-[#1A56A6]/40 transition-all duration-200 hover:-translate-y-0.5"
      >
        <div className="flex items-center gap-4">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-[#1E62BC] to-[#124285] flex items-center justify-center text-white shadow-md shrink-0">
            <BookOpen className="w-6 h-6" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7A6E65] dark:text-[#A3988E] block truncate">
              Active Courses
            </span>
            <div className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#FAF5EE] leading-tight my-0.5">
              {data.activeCourses.value}
            </div>
            <p className="text-[11.5px] text-[#7A6E65] dark:text-[#B5A89C] truncate">
              {data.activeCourses.streams || "B.Sc., B.Tech., BCA, B.A."}
            </p>
          </div>
        </div>
      </Link>

      {/* KPI 3: Subjects */}
      <Link
        to="/academics/subjects"
        className="group relative rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:border-[#D9822B]/40 transition-all duration-200 hover:-translate-y-0.5"
      >
        <div className="flex items-center gap-4">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-[#E08A28] to-[#B06413] flex items-center justify-center text-white shadow-md shrink-0">
            <Layers className="w-6 h-6" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7A6E65] dark:text-[#A3988E] block truncate">
              Subjects:
            </span>
            <div className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#FAF5EE] leading-tight my-0.5">
              {data.subjects.value}
            </div>
            <p className="text-[11.5px] text-[#7A6E65] dark:text-[#B5A89C] truncate">
              {data.subjects.label || "Total Configured"}
            </p>
          </div>
        </div>
      </Link>

      {/* KPI 4: Exams (This Term) */}
      <Link
        to="/examinations"
        className="group relative rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:border-[#1F8A4D]/40 transition-all duration-200 hover:-translate-y-0.5"
      >
        <div className="flex items-center gap-4">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-[#249B57] to-[#166E3C] flex items-center justify-center text-white shadow-md shrink-0">
            <Calendar className="w-6 h-6" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-normal text-[#7A6E65] dark:text-[#A3988E] block truncate">
              Exams (This Term)
            </span>
            <div className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#FAF5EE] leading-tight my-0.5">
              {data.examsThisTerm.value}
            </div>
            <p className="text-[11px] sm:text-[11.5px] text-[#7A6E65] dark:text-[#B5A89C] truncate">
              {data.examsThisTerm.label || "6 Completed | 12 Upcoming"}
            </p>
          </div>
        </div>
      </Link>
    </div>
  );
};
