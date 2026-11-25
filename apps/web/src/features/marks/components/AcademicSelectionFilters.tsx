import React from "react";
import { Download, Upload, ExternalLink, Award } from "lucide-react";
import { AcademicFiltersState } from "../types/marks.types";

interface AcademicSelectionFiltersProps {
  filters: AcademicFiltersState;
  onFilterChange: (key: keyof AcademicFiltersState, value: string) => void;
  onDownloadTemplate: () => void;
  onBulkUpload: () => void;
  onExportMarks: () => void;
}

export const AcademicSelectionFilters: React.FC<AcademicSelectionFiltersProps> = ({
  filters,
  onFilterChange,
  onDownloadTemplate,
  onBulkUpload,
  onExportMarks,
}) => {
  return (
    <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 mb-5 shadow-sm">
      {/* Top Header Section: Title & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EFE5D4]">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center shrink-0 mt-0.5">
            <Award className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-serif font-bold text-[#7A1526] tracking-wide">
              Marks Entry
            </h2>
            <p className="text-xs text-[#7A6451] font-serif italic mt-0.5">
              Enter and submit cadet marks for the selected examination and assessment.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap self-end lg:self-auto">
          <button
            onClick={onDownloadTemplate}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-sans text-xs font-semibold border border-[#D5C6AF] shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#7A6451]" />
            <span>Download Template</span>
          </button>

          <button
            onClick={onBulkUpload}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-sans text-xs font-semibold border border-[#D5C6AF] shadow-sm transition-all cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#7A6451]" />
            <span>Bulk Upload (CSV/XLSX)</span>
          </button>

          <button
            onClick={onExportMarks}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-sans text-xs font-semibold border border-[#D5C6AF] shadow-sm transition-all cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#7A6451]" />
            <span>Export Marks</span>
          </button>
        </div>
      </div>

      {/* Filter Row: 7 Select Dropdowns matching reference */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-4">
        {/* 1. Academic Year */}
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
          </select>
        </div>

        {/* 2. Stream */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Stream
          </label>
          <select
            value={filters.stream}
            onChange={(e) => onFilterChange("stream", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="B.Sc. (Computer Science)">B.Sc. (Computer Science)</option>
            <option value="B.Tech.">B.Tech.</option>
            <option value="B.Sc.">B.Sc.</option>
            <option value="B.A.">B.A.</option>
          </select>
        </div>

        {/* 3. Course / Batch */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Course / Batch
          </label>
          <select
            value={filters.course}
            onChange={(e) => onFilterChange("course", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="Course 154">Course 154</option>
            <option value="Course 153">Course 153</option>
            <option value="Course 152">Course 152</option>
          </select>
        </div>

        {/* 4. Semester */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Semester
          </label>
          <select
            value={filters.semester}
            onChange={(e) => onFilterChange("semester", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="I">I</option>
            <option value="II">II</option>
            <option value="III">III</option>
            <option value="IV">IV</option>
            <option value="V">V</option>
            <option value="VI">VI</option>
          </select>
        </div>

        {/* 5. Examination */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Examination
          </label>
          <select
            value={filters.examination}
            onChange={(e) => onFilterChange("examination", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="Semester Exam">Semester Exam</option>
            <option value="Continuous Assessment">Continuous Assessment</option>
            <option value="Practical Exam">Practical Exam</option>
          </select>
        </div>

        {/* 6. Assessment */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Assessment
          </label>
          <select
            value={filters.assessment}
            onChange={(e) => onFilterChange("assessment", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="Theory">Theory</option>
            <option value="Practical">Practical</option>
            <option value="Continuous Assessment">Continuous Assessment</option>
          </select>
        </div>

        {/* 7. Subject */}
        <div>
          <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
            Subject
          </label>
          <select
            value={filters.subject}
            onChange={(e) => onFilterChange("subject", e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810] focus:outline-none focus:ring-1 focus:ring-[#7A1526] font-medium"
          >
            <option value="CSE201 – Data Structures">CSE201 – Data Structures</option>
            <option value="CSE202 – Computer Organization">CSE202 – Computer Org.</option>
            <option value="CSE203 – Discrete Mathematics">CSE203 – Discrete Math</option>
            <option value="CSE211 – Data Structures Lab">CSE211 – DS Lab</option>
          </select>
        </div>
      </div>
    </div>
  );
};

