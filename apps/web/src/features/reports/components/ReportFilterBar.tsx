import React from "react";
import { Filter, RotateCcw } from "lucide-react";
import { ReportFilterState } from "../types/reports.types";

export interface ReportMasterOptions {
  years: { id: string; label: string }[];
  courses: { id: string; code: string; name: string; streamId?: string }[];
  streams: { id: string; code: string; name: string }[];
  semesters: { id: string; label: string; academicYearId?: string }[];
  classes: { id: string; code: string; name: string; courseId?: string; semesterId?: string | null }[];
  squadrons: { id: string; code: string; name: string }[];
}

interface ReportFilterBarProps {
  filters: ReportFilterState;
  options?: ReportMasterOptions;
  onFilterChange: (key: keyof ReportFilterState, value: string) => void;
  onClearFilters?: () => void;
}

export const ReportFilterBar: React.FC<ReportFilterBarProps> = ({
  filters,
  options,
  onFilterChange,
  onClearFilters,
}) => {
  const years = options?.years ?? [];
  const streams = options?.streams ?? [];
  const courses = (options?.courses ?? []).filter(
    (c) => !filters.stream || !c.streamId || c.streamId === filters.stream
  );
  const semesters = (options?.semesters ?? []).filter(
    (s) => !filters.academicYear || !s.academicYearId || s.academicYearId === filters.academicYear
  );
  const classes = (options?.classes ?? []).filter(
    (cl) =>
      (!filters.course || !cl.courseId || cl.courseId === filters.course) &&
      (!filters.semester || !cl.semesterId || cl.semesterId === filters.semester)
  );
  const squadrons = options?.squadrons ?? [];

  const activeCount = Object.values(filters).filter(Boolean).length;

  return (
    <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#5C4533] uppercase tracking-wider">
          <Filter className="w-4 h-4 text-[#7A1526]" />
          <span>Academic Scope &amp; Cohort Filtering</span>
          {activeCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#7A1526] text-white text-[10px] font-bold">
              {activeCount} active
            </span>
          )}
        </div>
        {activeCount > 0 && onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A1526] hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear Filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div>
          <label className="block text-[12px] font-semibold text-[#7A6451] mb-1">Academic Year</label>
          <select
            aria-label="Academic Year"
            value={filters.academicYear}
            onChange={(e) => onFilterChange("academicYear", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-[13px] text-[#2A1810]"
          >
            <option value="">{years.length === 0 ? "No academic year configured" : "All Academic Years"}</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>{y.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#7A6451] mb-1">Stream</label>
          <select
            aria-label="Stream"
            value={filters.stream}
            onChange={(e) => onFilterChange("stream", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-[13px] text-[#2A1810]"
          >
            <option value="">{streams.length === 0 ? "No streams configured" : "All Streams"}</option>
            {streams.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#7A6451] mb-1">Course / Batch</label>
          <select
            aria-label="Course / Batch"
            value={filters.course}
            onChange={(e) => onFilterChange("course", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-[13px] text-[#2A1810]"
          >
            <option value="">{courses.length === 0 ? "No courses configured" : "All Courses"}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#7A6451] mb-1">Semester</label>
          <select
            aria-label="Semester"
            value={filters.semester}
            onChange={(e) => onFilterChange("semester", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-[13px] text-[#2A1810]"
          >
            <option value="">{semesters.length === 0 ? "No semesters configured" : "All Semesters"}</option>
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#7A6451] mb-1">Class Group</label>
          <select
            aria-label="Class Group"
            value={filters.classGroup}
            onChange={(e) => onFilterChange("classGroup", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-[13px] text-[#2A1810]"
          >
            <option value="">{classes.length === 0 ? "No classes configured" : "All Classes"}</option>
            {classes.map((cl) => (
              <option key={cl.id} value={cl.id}>{cl.code} — {cl.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#7A6451] mb-1">Squadron</label>
          <select
            aria-label="Squadron"
            value={filters.squadron}
            onChange={(e) => onFilterChange("squadron", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-[13px] text-[#2A1810]"
          >
            <option value="">{squadrons.length === 0 ? "No squadrons configured" : "All Squadrons"}</option>
            {squadrons.map((sq) => (
              <option key={sq.id} value={sq.id}>{sq.name}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};
