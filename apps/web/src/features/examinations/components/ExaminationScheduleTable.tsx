import React, { useState } from "react";
import { Eye, Edit, MoreVertical, ChevronLeft, ChevronRight } from "lucide-react";
import { ExamScheduleItem } from "../types/examination.types";

interface ExaminationScheduleTableProps {
  schedules: ExamScheduleItem[];
  total: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onView: (schedule: ExamScheduleItem) => void;
  onEdit: (schedule: ExamScheduleItem) => void;
  onDelete?: (id: string) => void;
  onStatusChange?: (id: string, status: ExamScheduleItem["status"]) => void;
}

export const ExaminationScheduleTable: React.FC<ExaminationScheduleTableProps> = ({
  schedules,
  total,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const toggleSelectAll = () => {
    if (selectedIds.length === schedules.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(schedules.map((s) => s.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const totalPages = Math.ceil(total / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(currentPage * pageSize, total);

  // Exam Type badge colors matching reference image
  const renderExamTypeBadge = (type: string) => {
    switch (type) {
      case "Theory":
        return (
          <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#FDE8E8] text-[#9B1C1C] border border-[#F8B4B4]/50">
            Theory
          </span>
        );
      case "Practical":
        return (
          <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#E1EFFE] text-[#1E429F] border border-[#BCF0DA]/40">
            Practical
          </span>
        );
      case "Cont. Assessment":
      case "Continuous Assessment":
        return (
          <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#FEF08A]/40 text-[#854D0E] border border-[#FDE047]/60">
            Cont. Assessment
          </span>
        );
      default:
        return (
          <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#F3F4F6] text-[#374151]">
            {type}
          </span>
        );
    }
  };

  // Status badge matching reference image
  const renderStatusBadge = (status: ExamScheduleItem["status"]) => {
    switch (status) {
      case "Scheduled":
        return (
          <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#DEF7EC] text-[#03543F] border border-[#31C48D]/30">
            Scheduled
          </span>
        );
      case "Completed":
        return (
          <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#E1EFFE] text-[#1E429F] border border-[#76A9FA]/40">
            Completed
          </span>
        );
      case "Ongoing":
        return (
          <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#FDF6B2] text-[#723B13] border border-[#FACA15]/50">
            Ongoing
          </span>
        );
      case "Cancelled":
        return (
          <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#FDE8E8] text-[#9B1C1C]">
            Cancelled
          </span>
        );
      case "Postponed":
        return (
          <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#EDEBFE] text-[#5521B5]">
            Postponed
          </span>
        );
      default:
        return (
          <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F4F6] text-[#4B5563]">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden mb-6">
      {/* Scrollable table container */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F6EFE5] text-[#5C4533] text-[11px] font-bold uppercase tracking-wider border-b border-[#E8DEC8]">
              <th className="py-3 px-3.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={schedules.length > 0 && selectedIds.length === schedules.length}
                  onChange={toggleSelectAll}
                  className="rounded border-[#C5A059] text-[#7A1526] focus:ring-[#7A1526] cursor-pointer"
                />
              </th>
              <th className="py-3 px-3">Exam Code</th>
              <th className="py-3 px-3">Subject Code</th>
              <th className="py-3 px-3">Subject Name</th>
              <th className="py-3 px-3">Exam Type</th>
              <th className="py-3 px-3">Date</th>
              <th className="py-3 px-3">Day</th>
              <th className="py-3 px-3">Time</th>
              <th className="py-3 px-3">Duration</th>
              <th className="py-3 px-3">Max Marks</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5D4] text-xs font-sans text-[#2A1810]">
            {schedules.map((row) => {
              const isSelected = selectedIds.includes(row.id);
              return (
                <tr
                  key={row.id}
                  className={`hover:bg-[#F7F1E6] transition-colors duration-150 ${
                    isSelected ? "bg-[#F3EDE2]" : ""
                  }`}
                >
                  <td className="py-3 px-3.5 text-center">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectOne(row.id)}
                      className="rounded border-[#C5A059] text-[#7A1526] focus:ring-[#7A1526] cursor-pointer"
                    />
                  </td>
                  <td className="py-3 px-3 font-semibold text-[#1F2937]">
                    {row.examCode}
                  </td>
                  <td className="py-3 px-3 font-medium text-[#4B5563]">
                    {row.subjectCode}
                  </td>
                  <td className="py-3 px-3 font-medium text-[#111827]">
                    {row.subjectName}
                  </td>
                  <td className="py-3 px-3">
                    {renderExamTypeBadge(row.examType)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-[#374151]">
                    {row.displayDate}
                  </td>
                  <td className="py-3 px-3 text-[#4B5563]">
                    {row.day}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-[#374151]">
                    {row.time}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-[#4B5563]">
                    {row.duration}
                  </td>
                  <td className="py-3 px-3 font-semibold text-[#111827]">
                    {row.maxMarks}
                  </td>
                  <td className="py-3 px-3">
                    {renderStatusBadge(row.status)}
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center justify-center gap-1.5 relative">
                      {/* View Action */}
                      <button
                        title="View Schedule"
                        onClick={() => onView(row)}
                        className="p-1 text-[#6B7280] hover:text-[#7A1526] hover:bg-[#EBE2D4] rounded transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit Action */}
                      <button
                        title="Edit Schedule"
                        onClick={() => onEdit(row)}
                        className="p-1 text-[#6B7280] hover:text-[#7A1526] hover:bg-[#EBE2D4] rounded transition-colors cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>

                      {/* Context Actions Menu */}
                      <div className="relative">
                        <button
                          title="More options"
                          onClick={() =>
                            setActiveMenuId(activeMenuId === row.id ? null : row.id)
                          }
                          className="p-1 text-[#6B7280] hover:text-[#7A1526] hover:bg-[#EBE2D4] rounded transition-colors cursor-pointer"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>

                        {activeMenuId === row.id && (
                          <div className="absolute right-0 top-6 z-20 w-40 bg-white rounded-lg shadow-lg border border-[#D5C6AF] py-1 text-xs">
                            <button
                              onClick={() => {
                                onView(row);
                                setActiveMenuId(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-[#FAF6F0] text-[#374151]"
                            >
                              View Details
                            </button>
                            <button
                              onClick={() => {
                                onEdit(row);
                                setActiveMenuId(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-[#FAF6F0] text-[#374151]"
                            >
                              Edit Schedule
                            </button>
                            {onStatusChange && (
                              <>
                                <button
                                  onClick={() => {
                                    onStatusChange(row.id, "Ongoing");
                                    setActiveMenuId(null);
                                  }}
                                  className="w-full text-left px-3 py-1.5 hover:bg-[#FAF6F0] text-[#854D0E]"
                                >
                                  Mark as Ongoing
                                </button>
                                <button
                                  onClick={() => {
                                    onStatusChange(row.id, "Completed");
                                    setActiveMenuId(null);
                                  }}
                                  className="w-full text-left px-3 py-1.5 hover:bg-[#FAF6F0] text-[#03543F]"
                                >
                                  Mark as Completed
                                </button>
                              </>
                            )}
                            {onDelete && (
                              <button
                                onClick={() => {
                                  onDelete(row.id);
                                  setActiveMenuId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#FDE8E8] text-[#9B1C1C] border-t border-gray-100 mt-1"
                              >
                                Delete Schedule
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}

            {schedules.length === 0 && (
              <tr>
                <td colSpan={12} className="py-8 text-center text-gray-500">
                  No examination schedules found matching current filter parameters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[#F6EFE5] border-t border-[#E8DEC8] text-xs text-[#5C4533]">
        <div>
          Showing <span className="font-semibold">{startIndex}</span> –{" "}
          <span className="font-semibold">{endIndex}</span> of{" "}
          <span className="font-semibold">{total}</span> examination schedules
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

          {/* Page numbers */}
          <div className="flex items-center gap-1">
            <button
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              className="p-1 rounded border border-[#D5C6AF] bg-white hover:bg-[#F5EFE6] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-[#4A3222]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {Array.from({ length: totalPages }).map((_, idx) => {
              const p = idx + 1;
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
