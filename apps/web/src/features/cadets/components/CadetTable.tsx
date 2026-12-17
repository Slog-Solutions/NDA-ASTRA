import React, { useEffect, useRef, useState } from "react";
import { Eye, Edit2, MoreVertical, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowUp, ArrowDown, ArrowUpDown, AlertCircle, SearchX, Download } from "lucide-react";
import type { CadetListItem } from "../types/cadet.types";

export type SortKey = "academyNumber" | "fullName" | "status";

interface CadetTableProps {
  cadets: CadetListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newSize: number) => void;
  selectedCadetId: string | null;
  onViewCadet: (cadet: CadetListItem) => void;
  onEditCadet?: (cadet: CadetListItem) => void;
  onManageClass?: (cadet: CadetListItem) => void;
  onExportSelected?: (cadets: CadetListItem[]) => void;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  onSort: (key: SortKey) => void;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
  hasActiveFilters?: boolean;
  masterData?: {
    streams: { id: string; code: string; name: string }[];
    courses: { id: string; code: string; name: string; streamId?: string | null; stream?: { code: string; name: string } | null }[];
    classes: { id: string; code: string; name: string; semester?: { label: string } | null }[];
  };
}

const STATUS_STYLE: Record<string, { label: string; cls: string; dot: string }> = {
  ACTIVE: { label: "Active", cls: "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]", dot: "bg-[#137333]" },
  RELEGATED: { label: "Relegated", cls: "bg-[#FCE8E6] text-[#B3261E] border-[#FAD2CF]", dot: "bg-[#B3261E]" },
  RESIGNED: { label: "Resigned", cls: "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]", dot: "bg-[#B06000]" },
  WITHDRAWN: { label: "Withdrawn", cls: "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]", dot: "bg-[#B06000]" },
  PASSED_OUT: { label: "Passed Out", cls: "bg-[#E8EEF9] text-[#1E4E8C] border-[#D2DEF2]", dot: "bg-[#1E4E8C]" },
};

export const StatusPill: React.FC<{ status: string }> = ({ status }) => {
  const s = STATUS_STYLE[(status || "").toUpperCase()] ?? { label: status || "Unknown", cls: "bg-gray-100 text-gray-700 border-gray-200", dot: "bg-gray-400" };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${s.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.label}
    </span>
  );
};

/** Neutral initials placeholder: no cadet photo endpoint exists, so no photo is ever invented. */
export const CadetAvatar: React.FC<{ name: string; size?: number }> = ({ name, size = 36 }) => {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return (
    <div
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      className="rounded-full bg-gradient-to-br from-[#F3E7D3] to-[#E6D3B3] border border-[#D5C6B5] text-[#50131E] font-bold flex items-center justify-center shrink-0 select-none"
    >
      {initials}
    </div>
  );
};

const SortHeader: React.FC<{ label: string; k?: SortKey; sortBy?: string; sortDir?: string; onSort: (k: SortKey) => void }> = ({ label, k, sortBy, sortDir, onSort }) => {
  if (!k) return <>{label}</>;
  const active = sortBy === k;
  const Icon = !active ? ArrowUpDown : sortDir === "desc" ? ArrowDown : ArrowUp;
  return (
    <button type="button" onClick={() => onSort(k)} className="inline-flex items-center gap-1 uppercase tracking-wider font-semibold hover:text-[#D4AF37] focus:outline-none focus-visible:underline" aria-label={`Sort by ${label}`}>
      {label}
      <Icon className={`w-3 h-3 ${active ? "text-[#D4AF37]" : "opacity-60"}`} />
    </button>
  );
};

const pageList = (page: number, totalPages: number): (number | "…")[] => {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, "…", totalPages];
  if (page >= totalPages - 3) return [1, "…", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  return [1, "…", page - 1, page, page + 1, "…", totalPages];
};

const iconBtn = "p-1.5 rounded-md text-[#6B5B51] hover:bg-[#F3E9D8] hover:text-[#7A1526] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] transition-colors";

export const CadetTable: React.FC<CadetTableProps> = ({
  cadets, total, page, pageSize, totalPages, onPageChange, onPageSizeChange, selectedCadetId,
  onViewCadet, onEditCadet, onManageClass, onExportSelected, sortBy, sortDir, onSort,
  isLoading, error, onRetry, hasActiveFilters, masterData,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [menuId, setMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Selection is per result set: clear it when the rows change underneath it.
  useEffect(() => { setSelectedIds(new Set()); }, [page, pageSize, total]);
  useEffect(() => {
    if (!menuId) return;
    const down = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuId(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuId(null); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [menuId]);

  const allChecked = cadets.length > 0 && selectedIds.size === cadets.length;
  const toggleAll = () => setSelectedIds(allChecked ? new Set() : new Set(cadets.map((c) => c.id)));
  const toggleRow = (id: string) =>
    setSelectedIds((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const colSpan = 9;

  return (
    <div className="bg-white flex flex-col">
      {selectedIds.size > 0 && (
        <div className="px-4 py-2 bg-[#FAF6EE] border-b border-[#E8DDCE] flex items-center gap-3 text-[13px]" role="status">
          <span className="font-semibold text-[#50131E]">{selectedIds.size} selected</span>
          {onExportSelected && (
            <button type="button" onClick={() => onExportSelected(cadets.filter((c) => selectedIds.has(c.id)))} className="inline-flex items-center gap-1.5 text-[#7A1526] font-semibold hover:underline">
              <Download className="w-3.5 h-3.5" /> Export selected (CSV)
            </button>
          )}
          <button type="button" onClick={() => setSelectedIds(new Set())} className="ml-auto text-[#6B5B51] hover:underline">Clear selection</button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-[13px] text-[#231A17] border-collapse">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px]">
              <th scope="col" className="py-3 pl-4 pr-2 w-10">
                <input type="checkbox" aria-label="Select all rows on this page" checked={allChecked} onChange={toggleAll} disabled={cadets.length === 0} className="rounded border-[#C8B8A6] accent-[#C5A059] cursor-pointer" />
              </th>
              <th scope="col" className="py-3 px-2 w-14 uppercase tracking-wider font-semibold">Photo</th>
              <th scope="col" className="py-3 px-3"><SortHeader label="Academy No." k="academyNumber" sortBy={sortBy} sortDir={sortDir} onSort={onSort} /></th>
              <th scope="col" className="py-3 px-3"><SortHeader label="Cadet Name" k="fullName" sortBy={sortBy} sortDir={sortDir} onSort={onSort} /></th>
              <th scope="col" className="py-3 px-3 uppercase tracking-wider font-semibold">Course &amp; Stream</th>
              <th scope="col" className="py-3 px-3 uppercase tracking-wider font-semibold">Class &amp; Semester</th>
              <th scope="col" className="py-3 px-3 uppercase tracking-wider font-semibold">Squadron</th>
              <th scope="col" className="py-3 px-3"><SortHeader label="Status" k="status" sortBy={sortBy} sortDir={sortDir} onSort={onSort} /></th>
              <th scope="col" className="py-3 px-3 text-center uppercase tracking-wider font-semibold">Actions</th>
            </tr>
          </thead>

          <tbody aria-busy={isLoading}>
            {isLoading && cadets.length === 0 ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="border-b border-[#F0E6D8]">
                  <td colSpan={colSpan} className="py-3.5 px-4"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td>
                </tr>
              ))
            ) : error ? (
              <tr><td colSpan={colSpan} className="py-14 text-center">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" />
                <p className="text-sm font-semibold text-[#231A17]">Could not load cadets</p>
                <p className="text-xs text-[#6B5B51] mt-1">{error}</p>
                {onRetry && <button type="button" onClick={onRetry} className="mt-3 h-8 px-3 rounded-lg bg-[#7A1526] text-white text-xs font-semibold">Try again</button>}
              </td></tr>
            ) : cadets.length === 0 ? (
              <tr><td colSpan={colSpan} className="py-14 text-center">
                <SearchX className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" />
                <p className="text-sm font-semibold text-[#231A17]">{hasActiveFilters ? "No cadets match the current filters" : "No cadets registered yet"}</p>
                <p className="text-xs text-[#6B5B51] mt-1">{hasActiveFilters ? "Adjust or reset the filters to see more records." : "Add a cadet or import a CSV to begin."}</p>
              </td></tr>
            ) : (
              cadets.map((c, idx) => {
                const checked = selectedIds.has(c.id);
                const active = selectedCadetId === c.id;
                const clsObj = c.currentClass ?? c.allocations?.[0]?.classGroup;
                const cls = clsObj?.name;
                const courseMaster = c.course?.code ? masterData?.courses.find((x) => x.code === c.course?.code) : null;
                const streamCode =
                  c.course?.stream?.code ??
                  courseMaster?.stream?.code ??
                  (courseMaster?.streamId ? masterData?.streams.find((s) => s.id === courseMaster.streamId)?.code : null);
                const classMaster = clsObj?.code ? masterData?.classes.find((x) => x.code === clsObj.code) : null;
                const semLabel = classMaster?.semester?.label ?? null;
                return (
                  <tr
                    key={c.id}
                    onClick={() => onViewCadet(c)}
                    className={`h-14 border-b border-[#F0E6D8] cursor-pointer transition-colors ${active ? "bg-[#F7EFE0]" : idx % 2 ? "bg-[#FCF9F5]" : "bg-white"} hover:bg-[#F8F0E2]`}
                  >
                    <td className="pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label={`Select ${c.fullName}`} checked={checked} onChange={() => toggleRow(c.id)} className="rounded border-[#C8B8A6] accent-[#7A1526] cursor-pointer" />
                    </td>
                    <td className="px-2"><CadetAvatar name={c.fullName} /></td>
                    <td className="px-3 font-mono tabular-nums font-medium whitespace-nowrap">{c.academyNumber}</td>
                    <td className="px-3 whitespace-nowrap">
                      <span className="font-semibold">{c.fullName}</span>
                      {c.fullNameHindi && <span lang="hi" className="block text-[11.5px] text-[#6B5B51] leading-tight">{c.fullNameHindi}</span>}
                    </td>
                    <td className="px-3 text-[#4A3B32] whitespace-nowrap">
                      <span className="font-medium">{c.course ? `${c.course.code} — ${c.course.name}` : "—"}</span>
                      {streamCode && <span className="block text-[11px] text-[#6B5B51]">{streamCode}</span>}
                    </td>
                    <td className="px-3 whitespace-nowrap">
                      {cls ? (
                        <>
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">
                            {clsObj?.code ? `${clsObj.code} — ${cls}` : cls}
                          </span>
                          {semLabel && <span className="block text-[11px] text-[#6B5B51] mt-0.5">{semLabel}</span>}
                        </>
                      ) : (
                        <span className="text-[#8C7A6B]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-3 text-[#4A3B32] whitespace-nowrap">{c.squadron?.name ?? "—"}</td>
                    <td className="px-3 whitespace-nowrap"><StatusPill status={c.status} /></td>
                    <td className="px-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-0.5">
                        <button type="button" onClick={() => onViewCadet(c)} title="View profile" aria-label={`View ${c.fullName}`} className={iconBtn}><Eye className="w-4 h-4" /></button>
                        {onEditCadet && <button type="button" onClick={() => onEditCadet(c)} title="Edit cadet" aria-label={`Edit ${c.fullName}`} className={iconBtn}><Edit2 className="w-4 h-4" /></button>}
                        {onManageClass && (
                          <div className="relative" ref={menuId === c.id ? menuRef : undefined}>
                            <button type="button" aria-haspopup="menu" aria-expanded={menuId === c.id} onClick={() => setMenuId(menuId === c.id ? null : c.id)} title="More actions" aria-label={`More actions for ${c.fullName}`} className={iconBtn}><MoreVertical className="w-4 h-4" /></button>
                            {menuId === c.id && (
                              <div role="menu" className="absolute right-0 top-full mt-1 w-44 rounded-lg bg-white border border-[#E0D3C1] shadow-[0_10px_28px_rgba(61,13,25,0.18)] py-1 z-30 text-left">
                                <button type="button" role="menuitem" onClick={() => { setMenuId(null); onManageClass(c); }} className="w-full px-3.5 py-2 text-[13px] hover:bg-[#FAF6EE] focus:bg-[#FAF6EE] focus:outline-none">Class allotment</button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 bg-[#FAF6EE] border-t border-[#E8DDCE] flex flex-col lg:flex-row items-center justify-between gap-3 text-[13px] text-[#6B5B51]">
        <p aria-live="polite">
          Showing <strong className="text-[#231A17]">{start} – {end}</strong> of <strong className="text-[#231A17]">{total.toLocaleString("en-IN")}</strong> cadets
        </p>

        <nav aria-label="Pagination" className="flex items-center gap-1">
          <button type="button" aria-label="First page" disabled={page <= 1} onClick={() => onPageChange(1)} className="pg"><ChevronsLeft className="w-4 h-4" /></button>
          <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="pg"><ChevronLeft className="w-4 h-4" /></button>
          {pageList(page, totalPages).map((p, i) =>
            p === "…" ? <span key={`d${i}`} className="px-1.5 select-none">…</span> : (
              <button key={p} type="button" aria-current={p === page ? "page" : undefined} onClick={() => onPageChange(p)}
                className={`pg ${p === page ? "!bg-[#7A1526] !text-white shadow-sm font-semibold" : ""}`}>{p}</button>
            ),
          )}
          <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="pg"><ChevronRight className="w-4 h-4" /></button>
          <button type="button" aria-label="Last page" disabled={page >= totalPages} onClick={() => onPageChange(totalPages)} className="pg"><ChevronsRight className="w-4 h-4" /></button>
        </nav>

        <label className="flex items-center gap-2">
          Rows per page
          <select value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))} className="h-8 rounded-md border border-[#D5C6B5] bg-white px-2 text-[13px] text-[#231A17] focus:outline-none focus:ring-2 focus:ring-[#C5A059]/40">
            {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      <style>{`.pg{min-width:2rem;height:2rem;padding:0 .4rem;border-radius:.5rem;display:inline-flex;align-items:center;justify-content:center;font-size:13px;color:#4A3B32;transition:background .15s}.pg:hover:not(:disabled){background:#F0E6D8}.pg:disabled{opacity:.35;cursor:not-allowed}.pg:focus-visible{outline:2px solid #C5A059}`}</style>
    </div>
  );
};
