import React from "react";
import { Filter, RotateCcw } from "lucide-react";
import { ReportFilterState } from "../types/reports.types";

interface ReportFilterBarProps {
  filters: ReportFilterState;
  onFilterChange: (key: keyof ReportFilterState, value: string) => void;
}

export const ReportFilterBar: React.FC<ReportFilterBarProps> = ({
  filters,
  onFilterChange,
}) => {
  return (
    <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm mb-6">
      <div className="flex items-center gap-2 mb-3 text-xs font-semibold text-[#5C4533] uppercase tracking-wider">
        <Filter className="w-4 h-4 text-[#7A1526]" />
        <span>Academic Scope & Cohort Filtering</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Academic Year</label>
          <select
            value={filters.academicYear}
            onChange={(e) => onFilterChange("academicYear", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
          >
            <option value="2024 – 2025">2024 – 2025</option>
            <option value="2025 – 2026">2025 – 2026</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Course / Batch</label>
          <select
            value={filters.course}
            onChange={(e) => onFilterChange("course", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
          >
            <option value="Course 153">Course 153</option>
            <option value="Course 154">Course 154</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Stream</label>
          <select
            value={filters.stream}
            onChange={(e) => onFilterChange("stream", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
          >
            <option value="B.Sc. (Computer Science)">B.Sc. (Computer Science)</option>
            <option value="B.Tech.">B.Tech.</option>
            <option value="B.Sc.">B.Sc.</option>
            <option value="B.A.">B.A.</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Semester</label>
          <select
            value={filters.semester}
            onChange={(e) => onFilterChange("semester", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
          >
            <option value="I">Semester I</option>
            <option value="II">Semester II</option>
            <option value="III">Semester III</option>
            <option value="IV">Semester IV</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Squadron</label>
          <select
            value={filters.squadron}
            onChange={(e) => onFilterChange("squadron", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
          >
            <option value="All Squadrons">All Squadrons</option>
            <option value="Alpha">Alpha Squadron</option>
            <option value="Bravo">Bravo Squadron</option>
            <option value="Charlie">Charlie Squadron</option>
          </select>
        </div>
      </div>
    </div>
  );
};
