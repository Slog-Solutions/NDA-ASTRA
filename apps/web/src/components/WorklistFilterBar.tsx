import React, { useState } from "react";
import { Search, SlidersHorizontal, X, RotateCcw } from "lucide-react";
import { ghostBtn, inputCls } from "./NdaUi";

export interface QuickViewTab<K extends string = string> {
  key: K;
  label: string;
  count: number;
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  valueLabel: string;
  onRemove: () => void;
}

interface WorklistFilterBarProps<K extends string = string> {
  search: string;
  onSearchChange: (v: string) => void;
  searchPlaceholder?: string;
  searchAriaLabel?: string;
  academicYear?: string;
  onAcademicYearChange?: (v: string) => void;
  academicYears?: { id: string; label: string; isCurrent?: boolean }[];
  quickViews?: QuickViewTab<K>[];
  activeQuickView?: K;
  onQuickViewChange?: (key: K) => void;
  chips?: ActiveFilterChip[];
  onClearAll?: () => void;
  filterCount?: number;
  children?: React.ReactNode;
}

export function WorklistFilterBar<K extends string = string>({
  search,
  onSearchChange,
  searchPlaceholder = "Search…",
  searchAriaLabel = "Universal search",
  academicYear,
  onAcademicYearChange,
  academicYears,
  quickViews,
  activeQuickView,
  onQuickViewChange,
  chips = [],
  onClearAll,
  filterCount = chips.length,
  children,
}: WorklistFilterBarProps<K>) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-3">
      {/* Quick-status views */}
      {quickViews && quickViews.length > 0 && onQuickViewChange && (
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Assessment quick views">
          {quickViews.map((tab) => {
            const active = tab.key === activeQuickView;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onQuickViewChange(tab.key)}
                className={`h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                  active
                    ? "bg-[#7A1526] text-white border-[#7A1526] shadow-sm"
                    : "bg-[#FAF6EE] text-[#4A3B32] border-[#E8DDCE] hover:border-[#C5A059] hover:bg-[#F3E9D8]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10.5px] tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-white text-[#6B5B51] border border-[#E8DDCE]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Primary bar: Universal Search + Academic Year + Collapsible Filters button */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[#8C7A6B] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            aria-label={searchAriaLabel}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className={`${inputCls} pl-9 pr-8`}
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C7A6B] hover:text-[#231A17]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {academicYears && onAcademicYearChange && (
          <select
            aria-label="Academic year"
            value={academicYear ?? "ALL"}
            onChange={(e) => onAcademicYearChange(e.target.value)}
            className={`${inputCls} !w-44`}
          >
            <option value="ALL">All Academic Years</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
                {y.isCurrent ? " (Current)" : ""}
              </option>
            ))}
          </select>
        )}

        {children && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className={`${ghostBtn} ${open || filterCount > 0 ? "!border-[#7A1526] !text-[#7A1526] !bg-[#FBF3DF]/50" : ""}`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {filterCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#7A1526] text-white text-[10.5px] tabular-nums">
                {filterCount}
              </span>
            )}
          </button>
        )}

        {(chips.length > 0 || search) && onClearAll && (
          <button type="button" onClick={onClearAll} className={ghostBtn}>
            <RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" />
            <span>Clear All</span>
          </button>
        )}
      </div>

      {/* Collapsible detailed filter drawer */}
      {open && children && (
        <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#E8DDCE] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 items-end">
          {children}
        </div>
      )}

      {/* Active filter chips */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
          <span className="text-[#6B5B51] font-medium mr-1">Active filters:</span>
          {chips.map((c) => (
            <span
              key={c.key}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FBF3DF] border border-[#E6D3A6] text-[#50131E] font-medium"
            >
              <span className="text-[#8C7A6B]">{c.label}:</span>
              <span>{c.valueLabel}</span>
              <button
                type="button"
                aria-label={`Remove ${c.label} filter`}
                onClick={c.onRemove}
                className="ml-0.5 hover:text-[#B3261E]"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
