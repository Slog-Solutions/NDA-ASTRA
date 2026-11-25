import React, { useState } from "react";
import { Search, ChevronLeft, ChevronRight, AlertCircle, Check } from "lucide-react";
import { CadetMarkRow } from "../types/marks.types";

interface CadetMarksTableProps {
  rows: CadetMarkRow[];
  totalCadets: number;
  currentPage: number;
  pageSize: number;
  searchQuery: string;
  maxMarks: number;
  isLocked: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSearchChange: (q: string) => void;
  onUpdateMark: (cadetId: string, value: string) => void;
}

export const CadetMarksTable: React.FC<CadetMarksTableProps> = ({
  rows,
  totalCadets,
  currentPage,
  pageSize,
  searchQuery,
  maxMarks,
  isLocked,
  onPageChange,
  onPageSizeChange,
  onSearchChange,
  onUpdateMark,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelectAll = () => {
    if (selectedIds.length === rows.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(rows.map((r) => r.cadetId));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const totalPages = 15; // matching reference: 1 2 3 4 5 ... 15
  const startIndex = (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(currentPage * pageSize, totalCadets);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      const nextInput = document.querySelector<HTMLInputElement>(
        `input[data-row-index="${idx + 1}"]`
      );
      if (nextInput) nextInput.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prevInput = document.querySelector<HTMLInputElement>(
        `input[data-row-index="${idx - 1}"]`
      );
      if (prevInput) prevInput.focus();
    }
  };

  return (
    <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden flex flex-col justify-between">
      <div>
        {/* Table Header Bar matching reference: Subject Info on Left, Search on Right */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[#F6EFE5] border-b border-[#E8DEC8]">
          <div className="text-xs sm:text-[13px] font-sans font-bold text-[#2A1810] flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-[#1F2937]">CSE201 – Data Structures</span>
            <span className="text-[#C5A059]">•</span>
            <span className="font-normal text-[#4B5563]">Semester Exam (Theory)</span>
            <span className="text-[#C5A059]">•</span>
            <span className="font-semibold text-[#7A1526]">Max Marks: {maxMarks}</span>
          </div>

          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Search by Academy No. / Name..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] placeholder-[#9D8876] focus:outline-none focus:ring-1 focus:ring-[#7A1526]"
            />
            <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Cadet Records Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF6F0] text-[#5C4533] text-[11px] font-bold uppercase tracking-wider border-b border-[#E8DEC8]">
                <th className="py-2.5 px-3.5 w-10 text-center">
                  <div
                    role="checkbox"
                    aria-checked={rows.length > 0 && selectedIds.length === rows.length}
                    onClick={toggleSelectAll}
                    className={`w-4 h-4 mx-auto rounded border transition-colors flex items-center justify-center cursor-pointer ${
                      rows.length > 0 && selectedIds.length === rows.length
                        ? "bg-[#7A1526] border-[#7A1526] text-white"
                        : "bg-white border-[#C5A059] hover:border-[#7A1526]"
                    }`}
                  >
                    {rows.length > 0 && selectedIds.length === rows.length && (
                      <Check className="w-3 h-3 stroke-[3]" />
                    )}
                  </div>
                </th>
                <th className="py-2.5 px-3 text-center w-14">S. No.</th>
                <th className="py-2.5 px-4">Academy No.</th>
                <th className="py-2.5 px-4">Cadet Name</th>
                <th className="py-2.5 px-4 text-center w-36">Marks (0 – {maxMarks})</th>
                <th className="py-2.5 px-4 text-center w-28">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-xs font-sans text-[#2A1810]">
              {rows.map((row, idx) => {
                const isSelected = selectedIds.includes(row.cadetId);
                const isAbsent = row.isAbsent;

                return (
                  <tr
                    key={row.cadetId}
                    className={`hover:bg-[#F7F1E6] transition-colors duration-150 ${
                      isSelected ? "bg-[#F3EDE2]" : ""
                    }`}
                  >
                    <td className="py-2.5 px-3.5 text-center">
                      <div
                        role="checkbox"
                        aria-checked={isSelected}
                        onClick={() => toggleSelectOne(row.cadetId)}
                        className={`w-4 h-4 mx-auto rounded border transition-colors flex items-center justify-center cursor-pointer ${
                          isSelected
                            ? "bg-[#7A1526] border-[#7A1526] text-white"
                            : "bg-white border-[#C5A059] hover:border-[#7A1526]"
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center text-[#5C4533] font-medium">
                      {row.serialNo}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#1F2937]">
                      {row.academyNo}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#111827]">
                      {row.cadetName}
                    </td>
                    <td className="py-2 px-4 text-center">
                      <div className="relative inline-block w-24">
                        <input
                          type="text"
                          data-row-index={idx}
                          disabled={isLocked}
                          value={row.displayMarks}
                          onChange={(e) => onUpdateMark(row.cadetId, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, idx)}
                          placeholder="—"
                          className={`w-full text-center font-bold text-xs py-1.5 px-2 rounded-lg border transition-all duration-150 outline-none ${
                            isAbsent
                              ? "bg-[#FDE8E8] text-[#9B1C1C] border-[#F8B4B4]"
                              : row.hasError
                              ? "bg-red-50 text-red-700 border-red-400 ring-1 ring-red-400"
                              : "bg-white text-[#111827] border-[#D5C6AF] focus:border-[#7A1526] focus:ring-1 focus:ring-[#7A1526]"
                          }`}
                        />
                        {row.hasError && (
                          <div
                            title={row.errorMessage}
                            className="absolute -right-5 top-1/2 -translate-y-1/2 text-red-600"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      {row.status === "Entered" && (
                        <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#DEF7EC] text-[#03543F] border border-[#31C48D]/30">
                          Entered
                        </span>
                      )}
                      {row.status === "Absent" && (
                        <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#FDE8E8] text-[#9B1C1C] border border-[#F8B4B4]/50">
                          Absent
                        </span>
                      )}
                      {row.status === "ATC" && (
                        <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF08A]/50 text-[#854D0E] border border-[#FDE047]/60">
                          ATC
                        </span>
                      )}
                      {row.status === "Submitted" && (
                        <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#E1EFFE] text-[#1E429F] border border-[#76A9FA]/40">
                          Submitted
                        </span>
                      )}
                      {row.status === "Not Entered" && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F3F4F6] text-[#4B5563]">
                          Not Entered
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">
                    No cadet marks records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Footer matching reference */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[#F6EFE5] border-t border-[#E8DEC8] text-xs text-[#5C4533]">
        <div>
          Showing <span className="font-semibold">{startIndex}</span> –{" "}
          <span className="font-semibold">{endIndex}</span> of{" "}
          <span className="font-semibold">{totalCadets}</span> cadets
        </div>

        <div className="flex items-center gap-4 self-end sm:self-auto">
          {/* Rows per page selector */}
          <div className="flex items-center gap-1.5">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="bg-white border border-[#D5C6AF] rounded px-2 py-0.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>

          {/* Page numbers matching reference: < [ 1 ] 2 3 4 5 ... 15 > */}
          <div className="flex items-center gap-1">
            <button
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              className="p-1 rounded border border-[#D5C6AF] bg-white hover:bg-[#F5EFE6] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-[#4A3222]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {[1, 2, 3, 4, 5].map((p) => {
              const isActive = p === currentPage;
              return (
                <button
                  key={p}
                  onClick={() => onPageChange(p)}
                  className={`w-6 h-6 rounded text-xs font-semibold flex items-center justify-center cursor-pointer transition-colors ${
                    isActive
                      ? "bg-[#7A1526] text-white"
                      : "bg-white border border-[#D5C6AF] text-[#4A3222] hover:bg-[#F5EFE6]"
                  }`}
                >
                  {p}
                </button>
              );
            })}

            <span className="px-1 text-[#6C533E]">...</span>

            <button
              onClick={() => onPageChange(totalPages)}
              className={`w-6 h-6 rounded text-xs font-semibold flex items-center justify-center cursor-pointer transition-colors ${
                currentPage === totalPages
                  ? "bg-[#7A1526] text-white"
                  : "bg-white border border-[#D5C6AF] text-[#4A3222] hover:bg-[#F5EFE6]"
              }`}
            >
              {totalPages}
            </button>

            <button
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              className="p-1 rounded border border-[#D5C6AF] bg-white hover:bg-[#F5EFE6] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-[#4A3222]"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
