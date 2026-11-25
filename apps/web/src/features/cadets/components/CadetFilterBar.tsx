import React, { useEffect, useRef, useState } from "react";
import { Upload, Download, Plus, Search, SlidersHorizontal, RotateCcw, Users, ChevronDown, X } from "lucide-react";
import type { CadetFilterParams } from "../types/cadet.types";

interface Option { id: string; name?: string; label?: string }
interface CadetFilterBarProps {
  filters: CadetFilterParams;
  onFilterChange: (key: keyof CadetFilterParams, val: unknown) => void;
  onReset: () => void;
  masterData: {
    streams: Option[]; courses: Option[]; squadrons: Option[]; classes: Option[]; semesters: Option[];
  };
  mastersError?: string | null;
  onAddNewCadet?: () => void;
  onImport?: () => void;
  onExport: () => void;
  isExporting?: boolean;
}

/** Statuses the backend actually stores. */
const STATUSES = [
  ["ACTIVE", "Active"], ["RELEGATED", "Relegated"], ["RESIGNED", "Resigned"],
  ["WITHDRAWN", "Withdrawn"], ["PASSED_OUT", "Passed Out"],
] as const;

const field =
  "h-9 w-full rounded-lg bg-white border border-[#D5C6B5] px-2.5 text-[13px] text-[#231A17] focus:outline-none focus:border-[#7A1526] focus:ring-2 focus:ring-[#C5A059]/40 disabled:opacity-60";
const ghostBtn =
  "h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-white border border-[#D5C6B5] hover:border-[#C5A059] hover:bg-[#FCF9F5] text-[13px] font-medium text-[#3D2C28] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]";

const Select: React.FC<{
  label: string; value?: string; allLabel: string; options: Option[]; onChange: (v: string) => void;
}> = ({ label, value, allLabel, options, onChange }) => (
  <label className="block min-w-0">
    <span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">{label}</span>
    <select value={value || "ALL"} onChange={(e) => onChange(e.target.value)} className={field}>
      <option value="ALL">{allLabel}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>{o.name ?? o.label}</option>
      ))}
    </select>
  </label>
);

/** Small click-away menu used by Import / Export. */
const Menu: React.FC<{ label: string; icon: React.ReactNode; children: (close: () => void) => React.ReactNode; disabled?: boolean }> = ({ label, icon, children, disabled }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" disabled={disabled} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${ghostBtn} disabled:opacity-60`}>
        <span className="text-[#7A1526]">{icon}</span>
        {label}
        <ChevronDown className="w-3.5 h-3.5 text-[#8C7A6B]" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-1.5 w-60 rounded-lg bg-white border border-[#E0D3C1] shadow-[0_10px_28px_rgba(61,13,25,0.18)] py-1 z-30">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
};
const MenuItem: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" role="menuitem" onClick={onClick} className="w-full text-left px-3.5 py-2 text-[13px] text-[#231A17] hover:bg-[#FAF6EE] focus:bg-[#FAF6EE] focus:outline-none">
    {children}
  </button>
);

export const CadetFilterBar: React.FC<CadetFilterBarProps> = ({
  filters, onFilterChange, onReset, masterData, mastersError, onAddNewCadet, onImport, onExport, isExporting,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  // Search is debounced; the box mirrors the committed filter so Reset clears it.
  const [text, setText] = useState(filters.q || "");
  useEffect(() => { setText(filters.q || ""); }, [filters.q]);
  useEffect(() => {
    if (text.trim() === (filters.q || "")) return;
    const t = setTimeout(() => onFilterChange("q", text.trim()), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#7A1526]/10 text-[#7A1526] flex items-center justify-center"><Users className="w-4 h-4" /></div>
          <h2 className="font-serif font-bold text-lg text-[#231A17] tracking-tight">Cadet Directory</h2>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onImport && (
            <Menu label="Import" icon={<Upload className="w-3.5 h-3.5" />}>
              {(close) => (
                <>
                  <MenuItem onClick={() => { close(); onImport(); }}>Import cadets from CSV…</MenuItem>
                  <p className="px-3.5 pb-1.5 pt-0.5 text-[11px] text-[#8C7A6B]">Records are validated and previewed before anything is saved.</p>
                </>
              )}
            </Menu>
          )}
          <Menu label="Export" icon={<Download className="w-3.5 h-3.5" />} disabled={isExporting}>
            {(close) => (
              <>
                <MenuItem onClick={() => { close(); onExport(); }}>{isExporting ? "Preparing…" : "Export filtered list (CSV)"}</MenuItem>
                <p className="px-3.5 pb-1.5 pt-0.5 text-[11px] text-[#8C7A6B]">All pages matching the current filters.</p>
              </>
            )}
          </Menu>
          {onAddNewCadet && (
            <button type="button" onClick={onAddNewCadet} className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#7A1526] hover:bg-[#8A1A2E] text-white text-[13px] font-semibold shadow-[0_2px_6px_rgba(122,21,38,0.35)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C5A059]">
              <Plus className="w-4 h-4" strokeWidth={2.4} /> Add New Cadet
            </button>
          )}
        </div>
      </div>

      {mastersError && (
        <p role="alert" className="mb-3 text-xs text-[#B3261E]">Filter lists could not be loaded ({mastersError}). Dropdown choices are limited until this is resolved.</p>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <Select label="Course" allLabel="All Courses" value={filters.courseId} options={masterData.courses} onChange={(v) => onFilterChange("courseId", v)} />
        <Select label="Term / Semester" allLabel="All Semesters" value={filters.semesterId} options={masterData.semesters} onChange={(v) => onFilterChange("semesterId", v)} />
        <Select label="Squadron" allLabel="All Squadrons" value={filters.squadronId} options={masterData.squadrons} onChange={(v) => onFilterChange("squadronId", v)} />
        <Select label="Class" allLabel="All Classes" value={filters.classGroupId} options={masterData.classes} onChange={(v) => onFilterChange("classGroupId", v)} />
        <Select label="Status" allLabel="All Statuses" value={filters.status} options={STATUSES.map(([id, name]) => ({ id, name }))} onChange={(v) => onFilterChange("status", v)} />
      </div>

      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" />
          <input
            type="search" value={text} onChange={(e) => setText(e.target.value)}
            aria-label="Search cadets"
            placeholder="Search by Academy Number, Name, Course or Squadron..."
            className={`${field} pl-9 pr-8`}
          />
          {text && (
            <button type="button" aria-label="Clear search" onClick={() => { setText(""); onFilterChange("q", ""); }} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#8C7A6B] hover:text-[#7A1526]">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button type="button" aria-expanded={showAdvanced} onClick={() => setShowAdvanced((s) => !s)}
          className={`${ghostBtn} ${showAdvanced ? "!bg-[#7A1526] !text-white !border-[#7A1526]" : ""}`}>
          <SlidersHorizontal className="w-3.5 h-3.5" /> Advanced Filters
        </button>
        <button type="button" onClick={onReset} className={ghostBtn}>
          <RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" /> Reset
        </button>
      </div>

      {showAdvanced && (
        <div className="mt-3 pt-3 border-t border-[#E8DDCE] grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select label="Stream" allLabel="All Streams" value={filters.streamId} options={masterData.streams} onChange={(v) => onFilterChange("streamId", v)} />
          <label className="block">
            <span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Sort By</span>
            <select value={filters.sortBy || "academyNumber"} onChange={(e) => onFilterChange("sortBy", e.target.value)} className={field}>
              <option value="academyNumber">Academy Number</option>
              <option value="fullName">Cadet Name</option>
              <option value="status">Status</option>
              <option value="createdAt">Date Added</option>
            </select>
          </label>
          <label className="block">
            <span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Sort Direction</span>
            <select value={filters.sortDir || "asc"} onChange={(e) => onFilterChange("sortDir", e.target.value)} className={field}>
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </label>
        </div>
      )}
    </div>
  );
};
