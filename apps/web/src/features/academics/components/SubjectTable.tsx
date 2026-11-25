import React, { useState } from "react";
import { Edit2, Eye, ChevronLeft, ChevronRight } from "lucide-react";
import type { SubjectItem } from "../types/academic.types";

interface SubjectTableProps {
  subjects: SubjectItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newSize: number) => void;
  onEditSubject: (subject: SubjectItem) => void;
  onViewSubject?: (subject: SubjectItem) => void;
  isLoading: boolean;
}

export const SubjectTable: React.FC<SubjectTableProps> = ({
  subjects,
  total,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
  onEditSubject,
  onViewSubject,
  isLoading,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(new Set(subjects.map((s) => s.id)));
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

  const startRecord = (page - 1) * pageSize + 1;
  const endRecord = Math.min(page * pageSize, total);

  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-b-2xl overflow-hidden flex flex-col justify-between">
      {/* Table Canvas with Scrollable Horizontal Space */}
      <div className="overflow-x-auto min-h-[400px]">
        <table className="w-full text-left text-xs text-[#231A17] dark:text-[#F8F2E8] border-collapse">
          <thead>
            <tr className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] text-[11px] font-semibold text-[#66574D] dark:text-[#A8988B] tracking-wider uppercase select-none">
              <th className="py-3.5 px-3.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={subjects.length > 0 && selectedIds.size === subjects.length}
                  onChange={handleSelectAll}
                  className="rounded border-[#C8B8A6] text-[#761C2C] focus:ring-[#761C2C] cursor-pointer"
                />
              </th>
              <th className="py-3.5 px-3 cursor-pointer hover:text-[#761C2C] transition-colors whitespace-nowrap">
                Subject Code ↕
              </th>
              <th className="py-3.5 px-3 cursor-pointer hover:text-[#761C2C] transition-colors whitespace-nowrap">
                Subject Name ↕
              </th>
              <th className="py-3.5 px-3 whitespace-nowrap">Stream</th>
              <th className="py-3.5 px-3 whitespace-nowrap">Course</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Semester</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Credits</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Theory (Max)</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Practical (Max)</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Total Marks</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Status</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F0E6D8] dark:divide-[#322421]">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td colSpan={12} className="py-4 px-4">
                    <div className="h-6 bg-[#EFE7DC] dark:bg-[#281D1A] rounded" />
                  </td>
                </tr>
              ))
            ) : subjects.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-12 text-center text-sm text-[#8C7A6B]">
                  No academic subjects found matching criteria.
                </td>
              </tr>
            ) : (
              subjects.map((sub) => {
                const isChecked = selectedIds.has(sub.id);

                return (
                  <tr
                    key={sub.id}
                    className="hover:bg-[#FCF9F5] dark:hover:bg-[#251A18] transition-colors duration-150 cursor-pointer group"
                    onClick={() => onViewSubject?.(sub)}
                  >
                    {/* Checkbox */}
                    <td
                      className="py-3.5 px-3.5 text-center"
                      onClick={(e) => handleSelectRow(sub.id, e)}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="rounded border-[#C8B8A6] text-[#761C2C] focus:ring-[#761C2C] cursor-pointer"
                      />
                    </td>

                    {/* Subject Code */}
                    <td className="py-3.5 px-3 font-mono font-bold text-[#761C2C] dark:text-[#D4AF37] whitespace-nowrap">
                      {sub.code}
                    </td>

                    {/* Subject Name */}
                    <td className="py-3.5 px-3 font-semibold text-[#231A17] dark:text-[#F8F2E8] max-w-[280px] truncate">
                      <span title={sub.name}>{sub.name}</span>
                    </td>

                    {/* Stream */}
                    <td className="py-3.5 px-3 text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap">
                      {sub.stream.name}
                    </td>

                    {/* Course */}
                    <td className="py-3.5 px-3 text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap">
                      {sub.course.name}
                    </td>

                    {/* Semester */}
                    <td className="py-3.5 px-3 text-center text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded bg-[#F3ECE0] dark:bg-[#281D1A] border border-[#E0D3C1] dark:border-[#3D2C28] text-[11px] font-mono">
                        {sub.semester.number}
                      </span>
                    </td>

                    {/* Credits */}
                    <td className="py-3.5 px-3 text-center font-bold text-[#231A17] dark:text-[#F8F2E8] whitespace-nowrap">
                      {sub.credits}
                    </td>

                    {/* Theory Max */}
                    <td className="py-3.5 px-3 text-center text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap font-mono">
                      {sub.theoryMax !== null ? sub.theoryMax : "–"}
                    </td>

                    {/* Practical Max */}
                    <td className="py-3.5 px-3 text-center text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap font-mono">
                      {sub.practicalMax !== null ? sub.practicalMax : "–"}
                    </td>

                    {/* Total Marks */}
                    <td className="py-3.5 px-3 text-center font-bold text-[#231A17] dark:text-[#F8F2E8] whitespace-nowrap font-mono">
                      {sub.totalMarks}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                          sub.status === "ACTIVE"
                            ? "bg-[#E6F4EA] dark:bg-[#13381B] text-[#137333] dark:text-[#4ADE80] border-[#CEEAD6] dark:border-[#1E5629]"
                            : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            sub.status === "ACTIVE"
                              ? "bg-[#137333] dark:bg-[#4ADE80]"
                              : "bg-gray-400"
                          }`}
                        />
                        {sub.status === "ACTIVE" ? "Active" : "Inactive"}
                      </span>
                    </td>

                    {/* Actions */}
                    <td
                      className="py-3.5 px-3 text-center whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1 text-[#7C6E65] dark:text-[#A8988B]">
                        <button
                          type="button"
                          onClick={() => onViewSubject?.(sub)}
                          title="View Details"
                          className="p-1.5 rounded hover:bg-[#EAE1D3] dark:hover:bg-[#342421] hover:text-[#761C2C] dark:hover:text-[#D4AF37] transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditSubject(sub)}
                          title="Edit Subject"
                          className="p-1.5 rounded hover:bg-[#EAE1D3] dark:hover:bg-[#342421] hover:text-[#761C2C] dark:hover:text-[#D4AF37] transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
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
      <div className="px-5 py-3.5 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7C6E65] dark:text-[#A8988B] select-none">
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
          subjects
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

          {[1, 2, 3, 4, 5].map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors ${
                pageNum === page
                  ? "bg-[#761C2C] text-white shadow-sm"
                  : "text-[#4A3B32] dark:text-[#D9C4A5] hover:bg-[#F6F1EA] dark:hover:bg-[#281D1A]"
              }`}
            >
              {pageNum}
            </button>
          ))}

          <span className="px-1 text-[#8C7A6B]">...</span>

          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors ${
              totalPages === page
                ? "bg-[#761C2C] text-white shadow-sm"
                : "text-[#4A3B32] dark:text-[#D9C4A5] hover:bg-[#F6F1EA] dark:hover:bg-[#281D1A]"
            }`}
          >
            {totalPages}
          </button>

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
          </select>
        </div>
      </div>
    </div>
  );
};
