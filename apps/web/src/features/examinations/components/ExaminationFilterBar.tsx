import React from "react";
import { Plus, Download, Upload, Search } from "lucide-react";
import { ExamFiltersState } from "../types/examination.types";

interface ExaminationFilterBarProps {
  filters: ExamFiltersState;
  onFilterChange: (key: keyof ExamFiltersState, value: string | number) => void;
  onScheduleClick: () => void;
  onImportClick: () => void;
  onExportClick: () => void;
}

export const ExaminationFilterBar: React.FC<ExaminationFilterBarProps> = ({
  filters,
  onFilterChange,
  onScheduleClick,
  onImportClick,
  onExportClick,
}) => {
  return (
    <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 mb-5 shadow-sm">
      {/* Top Header Section: Title & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EFE5D4]">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center shrink-0 mt-0.5">
            <svg
              className="w-5 h-5 text-[#7A1526]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-serif font-bold text-[#2A1810] tracking-wide">
              Examination Schedule
            </h2>
            <p className="text-xs text-[#7A6451] font-sans mt-0.5">
              Create and manage examination timetables for CA, practical and semester examinations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap self-end lg:self-auto">
          <button
            onClick={onScheduleClick}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#7A1526] hover:bg-[#63101E] text-white font-sans text-xs sm:text-sm font-semibold shadow-sm transition-all border border-[#8E1B2D] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Schedule Exam</span>
          </button>

          <button
            onClick={onImportClick}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-sans text-xs sm:text-sm font-medium border border-[#D5C6AF] shadow-sm transition-all cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#7A6451]" />
            <span>Import</span>
          </button>

          <button
            onClick={onExportClick}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-sans text-xs sm:text-sm font-medium border border-[#D5C6AF] shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#7A6451]" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Filter Row: 6 Select Dropdowns + Search Box */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 pt-4">
        {/* Academic Year */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Academic Year
          </label>
          <select
            value={filters.academicYear}
            onChange={(e) => onFilterChange("academicYear", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="2025 – 2026">2025 – 2026</option>
            <option value="2024 – 2025">2024 – 2025</option>
            <option value="2023 – 2024">2023 – 2024</option>
          </select>
        </div>

        {/* Exam Type */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Exam Type
          </label>
          <select
            value={filters.examType}
            onChange={(e) => onFilterChange("examType", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="ALL">All Exam Types</option>
            <option value="Semester Exam">Semester Exam</option>
            <option value="Continuous Assessment">Continuous Assessment</option>
            <option value="Practical Exam">Practical Exam</option>
          </select>
        </div>

        {/* Academic Stream */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Academic Stream
          </label>
          <select
            value={filters.stream}
            onChange={(e) => onFilterChange("stream", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="ALL">All Streams</option>
            <option value="B.Sc. (Computer Science)">B.Sc. (Computer Science)</option>
            <option value="B.Tech.">B.Tech.</option>
            <option value="B.Sc.">B.Sc.</option>
            <option value="B.A.">B.A.</option>
          </select>
        </div>

        {/* Course / Batch */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Course / Batch
          </label>
          <select
            value={filters.course}
            onChange={(e) => onFilterChange("course", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="ALL">All Courses</option>
            <option value="Course 154">Course 154</option>
            <option value="Course 153">Course 153</option>
            <option value="Course 152">Course 152</option>
          </select>
        </div>

        {/* Semester */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Semester
          </label>
          <select
            value={filters.semester}
            onChange={(e) => onFilterChange("semester", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="ALL">All Semesters</option>
            <option value="I">Semester I</option>
            <option value="II">Semester II</option>
            <option value="III">Semester III</option>
            <option value="IV">Semester IV</option>
            <option value="V">Semester V</option>
            <option value="VI">Semester VI</option>
          </select>
        </div>

        {/* Status */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Status
          </label>
          <select
            value={filters.status}
            onChange={(e) => onFilterChange("status", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="ALL">All</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {/* Search Input with Search Icon */}
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Search
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Search by Subject / Code..."
              value={filters.q}
              onChange={(e) => onFilterChange("q", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] placeholder-[#9D8876] focus:outline-none focus:ring-1 focus:ring-[#7A1526]"
            />
            <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>
    </div>
  );
};
