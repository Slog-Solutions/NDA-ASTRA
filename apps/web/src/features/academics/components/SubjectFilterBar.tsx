import React from "react";
import { Plus, Upload, Download, Search, BookOpen } from "lucide-react";
import type { SubjectFilterParams, StreamItem, CourseItem, SemesterItem } from "../types/academic.types";

interface SubjectFilterBarProps {
  filters: SubjectFilterParams;
  onFilterChange: (key: keyof SubjectFilterParams, val: any) => void;
  streams: StreamItem[];
  courses: CourseItem[];
  semesters: SemesterItem[];
  onAddSubject: () => void;
  onImport: () => void;
  onExport: () => void;
}

export const SubjectFilterBar: React.FC<SubjectFilterBarProps> = ({
  filters,
  onFilterChange,
  streams,
  courses,
  semesters,
  onAddSubject,
  onImport,
  onExport,
}) => {
  return (
    <div className="p-5 border-b border-[#E8DDCE] dark:border-[#3D2C28] bg-white dark:bg-[#1E1614]">
      {/* Top Section: Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#761C2C]/10 dark:bg-[#761C2C]/25 text-[#761C2C] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8] tracking-tight">
              Subjects &amp; Credits Management
            </h3>
            <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
              Manage subjects, credit structure, marks distribution and subject mappings for all courses.
            </p>
          </div>
        </div>

        {/* Action Buttons: + Add Subject, Import, Export */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onAddSubject}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-[0_2px_8px_rgba(118,28,44,0.35)] transition-all transform active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>+ Add Subject</span>
          </button>

          <button
            type="button"
            onClick={onImport}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] text-xs font-medium text-[#4A3B32] dark:text-[#E8DDD0] shadow-sm transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#761C2C] dark:text-[#D4AF37]" />
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={onExport}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] text-xs font-medium text-[#4A3B32] dark:text-[#E8DDD0] shadow-sm transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#761C2C] dark:text-[#D4AF37]" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Row of Filter Controls & Search */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Stream Filter */}
        <div>
          <select
            value={filters.streamId || "ALL"}
            onChange={(e) => onFilterChange("streamId", e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Streams</option>
            {streams.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Course Filter */}
        <div>
          <select
            value={filters.courseId || "ALL"}
            onChange={(e) => onFilterChange("courseId", e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Semester Filter */}
        <div>
          <select
            value={filters.semesterId || "ALL"}
            onChange={(e) => onFilterChange("semesterId", e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Semesters</option>
            {semesters.map((sem) => (
              <option key={sem.id} value={sem.id}>
                {sem.label}
              </option>
            ))}
          </select>
        </div>

        {/* Department Filter */}
        <div>
          <select
            value={filters.departmentId || "ALL"}
            onChange={(e) => onFilterChange("departmentId", e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Departments</option>
            <option value="dep-1">Mathematics</option>
            <option value="dep-2">Physics</option>
            <option value="dep-3">Computer Science</option>
            <option value="dep-4">Languages</option>
            <option value="dep-5">Social Sciences</option>
            <option value="dep-6">Military Studies</option>
          </select>
        </div>

        {/* Status Filter */}
        <div>
          <select
            value={filters.status || "ALL"}
            onChange={(e) => onFilterChange("status", e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8C7A6B]" />
          <input
            type="text"
            value={filters.q || ""}
            onChange={(e) => onFilterChange("q", e.target.value)}
            placeholder="Search Subject / Code..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] placeholder-[#9E8E81] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          />
        </div>
      </div>
    </div>
  );
};
