import React, { useState } from "react";
import { Eye, Edit2, MoreVertical, ChevronLeft, ChevronRight } from "lucide-react";
import type { CadetListItem } from "../types/cadet.types";

interface CadetTableProps {
  cadets: CadetListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newSize: number) => void;
  selectedCadetId: string | null;
  onSelectCadet: (cadet: CadetListItem) => void;
  onEditCadet: (cadet: CadetListItem) => void;
  onManageClass: (cadet: CadetListItem) => void;
  onStatusChange?: (cadet: CadetListItem) => void;
  isLoading: boolean;
}

export const CadetTable: React.FC<CadetTableProps> = ({
  cadets,
  total,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
  selectedCadetId,
  onSelectCadet,
  onEditCadet,
  onManageClass,
  onStatusChange,
  isLoading,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(new Set(cadets.map((c) => c.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const getStatusBadge = (status: string) => {
    const s = (status || "ACTIVE").toUpperCase();
    if (s === "ACTIVE") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#E6F4EA] dark:bg-[#13381B] text-[#137333] dark:text-[#4ADE80] border border-[#CEEAD6] dark:border-[#1E5629]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#137333] dark:bg-[#4ADE80]" />
          Active
        </span>
      );
    }
    if (s === "ON_LEAVE" || s === "ON LEAVE") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FEF7E0] dark:bg-[#3D2E0F] text-[#B06000] dark:text-[#FBBF24] border border-[#FEEFC3] dark:border-[#594314]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#B06000] dark:bg-[#FBBF24]" />
          On Leave
        </span>
      );
    }
    if (s === "RELEGATED") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FCE8E6] dark:bg-[#3C1A1C] text-[#C5221F] dark:text-[#F87171] border border-[#FAD2CF] dark:border-[#5C2326]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C5221F] dark:bg-[#F87171]" />
          Relegated
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-700 border border-gray-200">
        <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
        {status}
      </span>
    );
  };

  // Helper for pagination numbers
  const renderPaginationButtons = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (page <= 4) {
        pages.push(1, 2, 3, 4, 5, "...", totalPages);
      } else if (page >= totalPages - 3) {
        pages.push(1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, "...", page - 1, page, page + 1, "...", totalPages);
      }
    }

    return pages.map((p, idx) => {
      if (p === "...") {
        return (
          <span key={`dots-${idx}`} className="px-2 text-xs text-[#8C7A6B] select-none">
            ...
          </span>
        );
      }
      const pageNum = p as number;
      const isCurrent = pageNum === page;
      return (
        <button
          key={pageNum}
          type="button"
          onClick={() => onPageChange(pageNum)}
          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors ${
            isCurrent
              ? "bg-[#761C2C] text-white shadow-sm"
              : "text-[#4A3B32] dark:text-[#D9C4A5] hover:bg-[#F6F1EA] dark:hover:bg-[#281D1A]"
          }`}
        >
          {pageNum}
        </button>
      );
    });
  };

  const startRecord = (page - 1) * pageSize + 1;
  const endRecord = Math.min(page * pageSize, total);

  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-b-2xl overflow-hidden flex flex-col justify-between">
      {/* Table Canvas with Horizontal Scroll on Narrow Viewports */}
      <div className="overflow-x-auto min-h-[360px]">
        <table className="w-full text-left text-xs text-[#231A17] dark:text-[#F8F2E8] border-collapse">
          <thead>
            <tr className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] text-[11px] font-semibold text-[#66574D] dark:text-[#A8988B] tracking-wider uppercase select-none">
              <th className="py-3 px-3.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={cadets.length > 0 && selectedIds.size === cadets.length}
                  onChange={handleSelectAll}
                  className="rounded border-[#C8B8A6] text-[#761C2C] focus:ring-[#761C2C] cursor-pointer"
                />
              </th>
              <th className="py-3 px-2 w-12 text-center">Photo</th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors">
                <span className="flex items-center gap-1">Academy No. ↕</span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors">
                <span className="flex items-center gap-1">Cadet Name ↕</span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors">
                <span className="flex items-center gap-1">Course ↕</span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors">
                <span className="flex items-center gap-1">Class ↕</span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors">
                <span className="flex items-center gap-1">Squadron ↕</span>
              </th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-center">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F0E6D8] dark:divide-[#322421]">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td colSpan={9} className="py-4 px-4">
                    <div className="h-6 bg-[#EFE7DC] dark:bg-[#281D1A] rounded" />
                  </td>
                </tr>
              ))
            ) : cadets.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-sm text-[#8C7A6B]">
                  No cadet records found matching the current criteria.
                </td>
              </tr>
            ) : (
              cadets.map((cadet) => {
                const isSelected = selectedCadetId === cadet.id;
                const isChecked = selectedIds.has(cadet.id);
                const classNameStr = (cadet.allocations?.[0]?.classGroup?.name || "A-1").replace("Class ", "");
                const courseNameStr = cadet.course?.stream?.name || cadet.course?.code || "B.Sc.";
                const squadronNameStr = cadet.squadron?.name || "Alpha";

                return (
                  <tr
                    key={cadet.id}
                    onClick={() => onSelectCadet(cadet)}
                    className={`cursor-pointer transition-colors duration-150 group ${
                      isSelected
                        ? "bg-[#F7EFE4] dark:bg-[#2F211D] font-medium"
                        : "hover:bg-[#FCF9F5] dark:hover:bg-[#251A18]"
                    }`}
                  >
                    {/* Checkbox */}
                    <td
                      className="py-3 px-3.5 text-center"
                      onClick={(e) => handleSelectRow(cadet.id, e)}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="rounded border-[#C8B8A6] text-[#761C2C] focus:ring-[#761C2C] cursor-pointer"
                      />
                    </td>

                    {/* Photo Avatar */}
                    <td className="py-3 px-2 text-center">
                      <div className="w-8 h-8 rounded-full overflow-hidden mx-auto bg-[#E8DDCE] border border-[#D5C6B5] dark:border-[#4B3632] shadow-sm">
                        <img
                          src={cadet.avatarUrl || "/assets/cadet-arjun.jpg"}
                          alt={cadet.fullName}
                          className="w-full h-full object-cover object-top"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = "/assets/cadet-arjun.jpg";
                          }}
                        />
                      </div>
                    </td>

                    {/* Academy No */}
                    <td className="py-3 px-3 font-mono font-medium text-[#231A17] dark:text-[#F8F2E8] whitespace-nowrap">
                      {cadet.academyNumber}
                    </td>

                    {/* Cadet Name */}
                    <td className="py-3 px-3 font-semibold text-[#231A17] dark:text-[#F8F2E8] whitespace-nowrap">
                      <span>{cadet.fullName}</span>
                    </td>

                    {/* Course */}
                    <td className="py-3 px-3 text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap">
                      {courseNameStr}
                    </td>

                    {/* Class */}
                    <td className="py-3 px-3 text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded bg-[#F3ECE0] dark:bg-[#281D1A] border border-[#E0D3C1] dark:border-[#3D2C28] text-[11px] font-mono">
                        {classNameStr}
                      </span>
                    </td>

                    {/* Squadron */}
                    <td className="py-3 px-3 text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap">
                      {squadronNameStr}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {getStatusBadge(cadet.status)}
                    </td>

                    {/* Actions */}
                    <td
                      className="py-3 px-3 text-center whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5 text-[#7C6E65] dark:text-[#A8988B]">
                        <button
                          type="button"
                          onClick={() => onSelectCadet(cadet)}
                          title="View Profile"
                          className="p-1 rounded hover:bg-[#EAE1D3] dark:hover:bg-[#342421] hover:text-[#761C2C] dark:hover:text-[#D4AF37] transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditCadet(cadet)}
                          title="Edit Cadet"
                          className="p-1 rounded hover:bg-[#EAE1D3] dark:hover:bg-[#342421] hover:text-[#761C2C] dark:hover:text-[#D4AF37] transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveMenuId(activeMenuId === cadet.id ? null : cadet.id)
                            }
                            title="More Actions"
                            className="p-1 rounded hover:bg-[#EAE1D3] dark:hover:bg-[#342421] hover:text-[#761C2C] dark:hover:text-[#D4AF37] transition-colors"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {activeMenuId === cadet.id && (
                            <div className="absolute right-0 top-full mt-1 w-44 rounded-lg bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] shadow-xl py-1 z-30 animate-fade-in text-left">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  onManageClass(cadet);
                                }}
                                className="w-full px-3 py-1.5 text-xs text-[#231A17] dark:text-[#F8F2E8] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] transition-colors flex items-center justify-between"
                              >
                                <span>Class Allotment</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  onStatusChange?.(cadet);
                                }}
                                className="w-full px-3 py-1.5 text-xs text-[#231A17] dark:text-[#F8F2E8] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] transition-colors flex items-center justify-between"
                              >
                                <span>Change Status</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7C6E65] dark:text-[#A8988B] select-none">
        {/* Left: Summary */}
        <div>
          Showing{" "}
          <strong className="text-[#231A17] dark:text-[#F8F2E8] font-semibold">
            {total > 0 ? startRecord : 0} – {endRecord}
          </strong>{" "}
          of{" "}
          <strong className="text-[#231A17] dark:text-[#F8F2E8] font-semibold">
            {total.toLocaleString()}
          </strong>{" "}
          cadets
        </div>

        {/* Center: Numeric Page Navigation */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#4A3B32] dark:text-[#D9C4A5] hover:bg-[#F0E6D8] dark:hover:bg-[#342421] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {renderPaginationButtons()}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#4A3B32] dark:text-[#D9C4A5] hover:bg-[#F0E6D8] dark:hover:bg-[#342421] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Rows per page selector */}
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="px-2 py-1 rounded bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>
    </div>
  );
};
