import React, { useState } from "react";
import {
  Upload,
  Download,
  Plus,
  Search,
  Filter,
  RotateCcw,
  BookOpen,
} from "lucide-react";
import type { CadetFilterParams } from "../types/cadet.types";

interface CadetFilterBarProps {
  filters: CadetFilterParams;
  onFilterChange: (key: keyof CadetFilterParams, val: any) => void;
  onReset: () => void;
  masterData: {
    streams: { id: string; code: string; name: string }[];
    courses: { id: string; code: string; name: string }[];
    squadrons: { id: string; code: string; name: string }[];
    classes: { id: string; code: string; name: string }[];
    semesters: { id: string; number: number; label: string }[];
  };
  onAddNewCadet: () => void;
  onImport: () => void;
  onExport: () => void;
}

export const CadetFilterBar: React.FC<CadetFilterBarProps> = ({
  filters,
  onFilterChange,
  onReset,
  masterData,
  onAddNewCadet,
  onImport,
  onExport,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="p-4 sm:p-5 border-b border-[#E8DDCE] dark:border-[#3D2C28] bg-white dark:bg-[#1E1614]">
      {/* Top Section: Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#761C2C]/10 dark:bg-[#761C2C]/25 text-[#761C2C] dark:text-[#D4AF37] flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8] tracking-tight">
            Cadet Directory
          </h3>
        </div>

        {/* Action Buttons: Import, Export, + Add New Cadet */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onImport}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] text-xs font-medium text-[#4A3B32] dark:text-[#E8DDD0] shadow-sm transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#761C2C] dark:text-[#D4AF37]" />
            <span>Import</span>
            <span className="text-[10px] text-[#8C7A6B]">▾</span>
          </button>

          <button
            type="button"
            onClick={onExport}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] text-xs font-medium text-[#4A3B32] dark:text-[#E8DDD0] shadow-sm transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#761C2C] dark:text-[#D4AF37]" />
            <span>Export</span>
            <span className="text-[10px] text-[#8C7A6B]">▾</span>
          </button>

          <button
            type="button"
            onClick={onAddNewCadet}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-[0_2px_8px_rgba(118,28,44,0.35)] transition-all transform active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>+ Add New Cadet</span>
          </button>
        </div>
      </div>

      {/* Row 1: Filter Selects */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-3">
        {/* Course Filter */}
        <div>
          <label className="block text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B] mb-1">
            Course
          </label>
          <select
            value={filters.courseId || "ALL"}
            onChange={(e) => onFilterChange("courseId", e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Courses</option>
            {masterData.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Term / Semester Filter */}
        <div>
          <label className="block text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B] mb-1">
            Term / Semester
          </label>
          <select
            value={filters.semesterId || "ALL"}
            onChange={(e) => onFilterChange("semesterId", e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Semesters</option>
            {masterData.semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* Squadron Filter */}
        <div>
          <label className="block text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B] mb-1">
            Squadron
          </label>
          <select
            value={filters.squadronId || "ALL"}
            onChange={(e) => onFilterChange("squadronId", e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Squadrons</option>
            {masterData.squadrons.map((sq) => (
              <option key={sq.id} value={sq.id}>
                {sq.name}
              </option>
            ))}
          </select>
        </div>

        {/* Class Filter */}
        <div>
          <label className="block text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B] mb-1">
            Class
          </label>
          <select
            value={filters.classGroupId || "ALL"}
            onChange={(e) => onFilterChange("classGroupId", e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Classes</option>
            {masterData.classes.map((cl) => (
              <option key={cl.id} value={cl.id}>
                {cl.name}
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div>
          <label className="block text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B] mb-1">
            Status
          </label>
          <select
            value={filters.status || "ALL"}
            onChange={(e) => onFilterChange("status", e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="RELEGATED">Relegated</option>
            <option value="RESIGNED">Resigned</option>
            <option value="WITHDRAWN">Withdrawn</option>
            <option value="PASSED_OUT">Passed Out</option>
          </select>
        </div>
      </div>

      {/* Row 2: Search Bar + Advanced Filters Toggle + Reset */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" />
          <input
            type="text"
            value={filters.q || ""}
            onChange={(e) => onFilterChange("q", e.target.value)}
            placeholder="Search by Academy No., Name, Course..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] placeholder-[#9E8E81] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            showAdvanced
              ? "bg-[#761C2C] text-white border-[#761C2C]"
              : "bg-white dark:bg-[#281D1A] text-[#4A3B32] dark:text-[#E8DDD0] border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA]"
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Advanced Filters</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] text-xs font-medium text-[#4A3B32] dark:text-[#E8DDD0] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" />
          <span>Reset</span>
        </button>
      </div>

      {/* Advanced Filters Expandable Drawer/Section */}
      {showAdvanced && (
        <div className="mt-3 pt-3 border-t border-[#E8DDCE] dark:border-[#3D2C28] grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in">
          <div>
            <label className="block text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B] mb-1">
              Stream
            </label>
            <select
              value={filters.streamId || "ALL"}
              onChange={(e) => onFilterChange("streamId", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
            >
              <option value="ALL">All Streams</option>
              {masterData.streams.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B] mb-1">
              Sort By
            </label>
            <select
              value={filters.sortBy || "academyNumber"}
              onChange={(e) => onFilterChange("sortBy", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
            >
              <option value="academyNumber">Academy Number</option>
              <option value="fullName">Cadet Name</option>
              <option value="status">Status</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B] mb-1">
              Sort Direction
            </label>
            <select
              value={filters.sortDir || "asc"}
              onChange={(e) => onFilterChange("sortDir", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
