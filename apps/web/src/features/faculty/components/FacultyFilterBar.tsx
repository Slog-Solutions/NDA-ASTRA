import React from "react";
import { Plus, Upload, Download, Search, ChevronDown } from "lucide-react";
import { FacultyFiltersState } from "../types/faculty.types";
import { DEFAULT_DEPARTMENTS, DEFAULT_DESIGNATIONS } from "../services/faculty.service";

interface FacultyFilterBarProps {
  filters: FacultyFiltersState;
  onFilterChange: (key: keyof FacultyFiltersState, value: any) => void;
  onAddInstructor: () => void;
  onImport: () => void;
  onExport: () => void;
}

export const FacultyFilterBar: React.FC<FacultyFilterBarProps> = ({
  filters,
  onFilterChange,
  onAddInstructor,
  onImport,
  onExport,
}) => {
  return (
    <div className="bg-[#FAF7F2] dark:bg-[#251A18] p-4 sm:p-5 border-b border-[#E8DDCE] dark:border-[#3D2C28] rounded-t-2xl">
      {/* Header Row: Title & Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#761C2C]/10 border border-[#761C2C]/25 flex items-center justify-center shrink-0">
            <img
              src="/assets/nda-crest.png"
              alt="NDA Crest"
              className="h-6 w-auto object-contain filter drop-shadow-sm"
            />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-serif font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-wide">
              Instructor Directory
            </h2>
            <p className="text-[11px] sm:text-xs text-[#7C6E65] dark:text-[#A8988B] mt-0.5">
              View, search and manage faculty and instructor profiles, departments and academic roles.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onAddInstructor}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-sm hover:shadow-md transition-all duration-150 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add Instructor</span>
          </button>

          <button
            type="button"
            onClick={onImport}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F2ECE1] dark:hover:bg-[#2A1D1A] text-[#4A3B32] dark:text-[#D9C4A5] text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={onExport}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F2ECE1] dark:hover:bg-[#2A1D1A] text-[#4A3B32] dark:text-[#D9C4A5] text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Filter Row: 5 Dropdowns + Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* Department Filter */}
        <div className="relative">
          <select
            value={filters.department}
            onChange={(e) => onFilterChange("department", e.target.value)}
            className="w-full appearance-none pl-3 pr-8 py-2 text-xs rounded-xl bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C] shadow-2xs cursor-pointer"
          >
            <option value="ALL">Department (All)</option>
            {DEFAULT_DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7C6E65] pointer-events-none" />
        </div>

        {/* Academic Stream Filter */}
        <div className="relative">
          <select
            value={filters.stream}
            onChange={(e) => onFilterChange("stream", e.target.value)}
            className="w-full appearance-none pl-3 pr-8 py-2 text-xs rounded-xl bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C] shadow-2xs cursor-pointer"
          >
            <option value="ALL">Academic Stream (All)</option>
            <option value="B.Sc.">B.Sc.</option>
            <option value="B.Tech.">B.Tech.</option>
            <option value="B.Sc. (CS)">B.Sc. (CS)</option>
            <option value="B.A.">B.A.</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7C6E65] pointer-events-none" />
        </div>

        {/* Course / Batch Filter */}
        <div className="relative">
          <select
            value={filters.course}
            onChange={(e) => onFilterChange("course", e.target.value)}
            className="w-full appearance-none pl-3 pr-8 py-2 text-xs rounded-xl bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C] shadow-2xs cursor-pointer"
          >
            <option value="ALL">Course / Batch (All)</option>
            <option value="145th Course">145th Course</option>
            <option value="146th Course">146th Course</option>
            <option value="147th Course">147th Course</option>
            <option value="148th Course">148th Course</option>
            <option value="149th Course">149th Course</option>
            <option value="150th Course">150th Course</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7C6E65] pointer-events-none" />
        </div>

        {/* Role / Designation Filter */}
        <div className="relative">
          <select
            value={filters.role}
            onChange={(e) => onFilterChange("role", e.target.value)}
            className="w-full appearance-none pl-3 pr-8 py-2 text-xs rounded-xl bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C] shadow-2xs cursor-pointer"
          >
            <option value="ALL">Role / Designation (All)</option>
            <option value="Instructor">Instructor</option>
            <option value="HoF">HoF</option>
            <option value="Course OIC">Course OIC</option>
            {DEFAULT_DESIGNATIONS.map((desig) => (
              <option key={desig} value={desig}>
                {desig}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7C6E65] pointer-events-none" />
        </div>

        {/* Status Filter */}
        <div className="relative">
          <select
            value={filters.status}
            onChange={(e) => onFilterChange("status", e.target.value)}
            className="w-full appearance-none pl-3 pr-8 py-2 text-xs rounded-xl bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C] shadow-2xs cursor-pointer"
          >
            <option value="ALL">Status (All)</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="On Leave">On Leave</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7C6E65] pointer-events-none" />
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C6E65] pointer-events-none" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => onFilterChange("q", e.target.value)}
            placeholder="Search by Name / Emp ID / Dept..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] placeholder-[#948578] focus:outline-none focus:ring-1 focus:ring-[#761C2C] shadow-2xs"
          />
        </div>
      </div>
    </div>
  );
};
