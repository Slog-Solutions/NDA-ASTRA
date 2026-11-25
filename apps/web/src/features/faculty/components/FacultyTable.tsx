import React, { useState } from "react";
import { Eye, Edit2, MoreVertical, ChevronLeft, ChevronRight, UserCheck } from "lucide-react";
import { FacultyMember } from "../types/faculty.types";

interface FacultyTableProps {
  facultyList: FacultyMember[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newSize: number) => void;
  onViewProfile: (faculty: FacultyMember) => void;
  onEditFaculty: (faculty: FacultyMember) => void;
  isLoading?: boolean;
}

export const FacultyTable: React.FC<FacultyTableProps> = ({
  facultyList,
  total,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
  onViewProfile,
  onEditFaculty,
  isLoading = false,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(new Set(facultyList.map((f) => f.id)));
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

  const renderRoleBadge = (role: string) => {
    switch (role) {
      case "HoF":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#50131E] text-[#F3D389] border border-[#761C2C]/80 shadow-2xs">
            HoF
          </span>
        );
      case "Course OIC":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#B45309] text-white border border-[#92400E] shadow-2xs">
            Course OIC
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#EFE8DC] dark:bg-[#2C1F1C] text-[#4A3B32] dark:text-[#D9C4A5] border border-[#D5C6B5] dark:border-[#4B3632]">
            Instructor
          </span>
        );
    }
  };

  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-b-2xl overflow-hidden flex flex-col justify-between">
      {/* Table Canvas with Horizontal Scroll on Small Displays */}
      <div className="overflow-x-auto min-h-[420px]">
        <table className="w-full text-left text-xs text-[#231A17] dark:text-[#F8F2E8] border-collapse">
          <thead>
            <tr className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] text-[11px] font-semibold text-[#66574D] dark:text-[#A8988B] tracking-wider uppercase select-none">
              <th className="py-3 px-3.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={facultyList.length > 0 && selectedIds.size === facultyList.length}
                  onChange={handleSelectAll}
                  className="rounded border-[#C8B8A6] text-[#761C2C] focus:ring-[#761C2C] cursor-pointer"
                />
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors whitespace-nowrap">
                Emp ID ↕
              </th>
              <th className="py-3 px-2 w-11 text-center">Photo</th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors whitespace-nowrap">
                Name ↕
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors whitespace-nowrap">
                Department ↕
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors whitespace-nowrap">
                Designation ↕
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors whitespace-nowrap">
                Assigned Subjects ↕
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#761C2C] transition-colors whitespace-nowrap">
                Assigned Classes ↕
              </th>
              <th className="py-3 px-3 text-center whitespace-nowrap">Role</th>
              <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
              <th className="py-3 px-3 text-center w-24 whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5D8] dark:divide-[#2D201D]">
            {isLoading ? (
              <tr>
                <td colSpan={11} className="py-16 text-center text-[#7C6E65]">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-7 h-7 border-2 border-[#761C2C] border-t-transparent rounded-full animate-spin" />
                    <span>Loading faculty records...</span>
                  </div>
                </td>
              </tr>
            ) : facultyList.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-16 text-center text-[#7C6E65]">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <UserCheck className="w-8 h-8 text-[#A8988B]" />
                    <span className="font-medium text-sm">No faculty members found</span>
                    <span className="text-xs text-[#8C7D73]">Try adjusting your search query or filters.</span>
                  </div>
                </td>
              </tr>
            ) : (
              facultyList.map((faculty) => {
                const isChecked = selectedIds.has(faculty.id);

                return (
                  <tr
                    key={faculty.id}
                    onClick={() => onViewProfile(faculty)}
                    className="cursor-pointer transition-colors duration-150 hover:bg-[#FAF6F0] dark:hover:bg-[#251A18] group"
                  >
                    {/* Checkbox */}
                    <td
                      className="py-3.5 px-3.5 text-center"
                      onClick={(e) => handleSelectRow(faculty.id, e)}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="rounded border-[#C8B8A6] text-[#761C2C] focus:ring-[#761C2C] cursor-pointer"
                      />
                    </td>

                    {/* Emp ID */}
                    <td className="py-3.5 px-3 font-mono font-medium text-[#231A17] dark:text-[#F8F2E8] whitespace-nowrap">
                      {faculty.employeeId}
                    </td>

                    {/* Photo / Avatar */}
                    <td className="py-3.5 px-2 text-center">
                      <div className="w-8 h-8 rounded-full overflow-hidden mx-auto bg-[#E8DDCE] border border-[#D5C6B5] dark:border-[#4B3632] shadow-2xs flex items-center justify-center text-[11px] font-bold text-[#761C2C]">
                        {faculty.avatarUrl ? (
                          <img
                            src={faculty.avatarUrl}
                            alt={faculty.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          faculty.fullName
                            .split(" ")
                            .map((p) => p[0])
                            .slice(0, 2)
                            .join("")
                        )}
                      </div>
                    </td>

                    {/* Name */}
                    <td className="py-3.5 px-3 font-semibold text-[#231A17] dark:text-[#F8F2E8] whitespace-nowrap">
                      <span className="group-hover:text-[#761C2C] dark:group-hover:text-[#E5C378] transition-colors">
                        {faculty.fullName}
                      </span>
                    </td>

                    {/* Department */}
                    <td className="py-3.5 px-3 text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap">
                      {faculty.department}
                    </td>

                    {/* Designation */}
                    <td className="py-3.5 px-3 text-[#5A4B42] dark:text-[#D9C4A5] whitespace-nowrap">
                      {faculty.designation}
                    </td>

                    {/* Assigned Subjects */}
                    <td className="py-3.5 px-3 font-mono text-xs text-[#231A17] dark:text-[#F8F2E8] whitespace-nowrap">
                      {faculty.assignedSubjects.join(", ") || "–"}
                    </td>

                    {/* Assigned Classes */}
                    <td className="py-3.5 px-3 font-mono text-xs text-[#231A17] dark:text-[#F8F2E8] whitespace-nowrap">
                      {faculty.assignedClasses.join(", ") || "–"}
                    </td>

                    {/* Role Pill */}
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {renderRoleBadge(faculty.role)}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#E6F4EA] dark:bg-[#13381B] text-[#137333] dark:text-[#4ADE80] border border-[#CEEAD6] dark:border-[#1E5629]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#137333] dark:bg-[#4ADE80]" />
                        {faculty.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td
                      className="py-3.5 px-3 text-center whitespace-nowrap relative"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1 text-[#7C6E65] dark:text-[#A8988B]">
                        <button
                          type="button"
                          onClick={() => onViewProfile(faculty)}
                          title="View Profile"
                          className="p-1.5 rounded-lg hover:bg-[#EAE1D3] dark:hover:bg-[#342421] hover:text-[#761C2C] dark:hover:text-[#D4AF37] transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditFaculty(faculty)}
                          title="Edit Faculty"
                          className="p-1.5 rounded-lg hover:bg-[#EAE1D3] dark:hover:bg-[#342421] hover:text-[#761C2C] dark:hover:text-[#D4AF37] transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveMenuId(activeMenuId === faculty.id ? null : faculty.id)
                            }
                            title="More Actions"
                            className="p-1.5 rounded-lg hover:bg-[#EAE1D3] dark:hover:bg-[#342421] hover:text-[#761C2C] dark:hover:text-[#D4AF37] transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {activeMenuId === faculty.id && (
                            <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-[#251A18] rounded-xl shadow-xl border border-[#E8DDCE] dark:border-[#3D2C28] py-1.5 z-30 text-left">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  onViewProfile(faculty);
                                }}
                                className="w-full px-3 py-1.5 text-xs text-[#231A17] dark:text-[#F8F2E8] hover:bg-[#FAF6F0] dark:hover:bg-[#342421] flex items-center gap-2"
                              >
                                View Full Profile
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  window.alert(`Assigned subjects for ${faculty.fullName}:\n${faculty.assignedSubjects.join(", ")}`);
                                }}
                                className="w-full px-3 py-1.5 text-xs text-[#231A17] dark:text-[#F8F2E8] hover:bg-[#FAF6F0] dark:hover:bg-[#342421] flex items-center gap-2"
                              >
                                View Subject Scope
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  window.alert(`Assigned classes for ${faculty.fullName}:\n${faculty.assignedClasses.join(", ")}`);
                                }}
                                className="w-full px-3 py-1.5 text-xs text-[#231A17] dark:text-[#F8F2E8] hover:bg-[#FAF6F0] dark:hover:bg-[#342421] flex items-center gap-2"
                              >
                                View Class Allocation
                              </button>
                              <div className="my-1 border-t border-[#E8DDCE] dark:border-[#3D2C28]" />
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  window.alert(`Temporary password reset triggered for ${faculty.fullName}. An authorized notification has been dispatched.`);
                                }}
                                className="w-full px-3 py-1.5 text-xs text-[#761C2C] dark:text-[#E5C378] hover:bg-[#FAF6F0] dark:hover:bg-[#342421] flex items-center gap-2"
                              >
                                Reset Login Password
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
      <div className="px-5 py-3.5 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7C6E65] dark:text-[#A8988B] select-none">
        {/* Left: Record Count Summary */}
        <div>
          Showing{" "}
          <strong className="text-[#231A17] dark:text-[#F8F2E8] font-semibold">
            {total > 0 ? startRecord : 0} – {endRecord}
          </strong>{" "}
          of{" "}
          <strong className="text-[#231A17] dark:text-[#F8F2E8] font-semibold">
            {total.toLocaleString()}
          </strong>{" "}
          faculty records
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
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-semibold transition-colors ${
                page === pageNum
                  ? "bg-[#761C2C] text-white shadow-2xs"
                  : "text-[#4A3B32] dark:text-[#D9C4A5] hover:bg-[#F0E6D8] dark:hover:bg-[#342421]"
              }`}
            >
              {pageNum}
            </button>
          ))}

          {totalPages > 5 && (
            <>
              <span className="px-1 text-[#8C7D73]">…</span>
              <button
                type="button"
                onClick={() => onPageChange(totalPages)}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-semibold transition-colors ${
                  page === totalPages
                    ? "bg-[#761C2C] text-white shadow-2xs"
                    : "text-[#4A3B32] dark:text-[#D9C4A5] hover:bg-[#F0E6D8] dark:hover:bg-[#342421]"
                }`}
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[#4A3B32] dark:text-[#D9C4A5] hover:bg-[#F0E6D8] dark:hover:bg-[#342421] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Rows Per Page Selector */}
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="px-2 py-1 rounded-md bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C] cursor-pointer"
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
