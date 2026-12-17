import React from "react";
import { Calendar, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { UpcomingExamItem } from "../types/dashboard.types";

interface UpcomingExaminationsProps {
  exams?: UpcomingExamItem[] | null;
  unavailableReason?: string;
}

export const UpcomingExaminations: React.FC<UpcomingExaminationsProps> = ({ exams, unavailableReason }) => {
  const items = exams ?? [];

  return (
    <div className="rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#50131E]/10 dark:bg-[#50131E]/30 text-[#89001D] dark:text-[#E5A95D]">
            <Calendar className="w-4 h-4" />
          </div>
          <h3 className="font-serif font-bold text-base sm:text-lg text-[#231A17] dark:text-[#FAF5EE]">
            Upcoming Examinations
          </h3>
        </div>

        <Link
          to="/examinations"
          className="text-xs font-semibold text-[#89001D] dark:text-[#E5A95D] hover:underline flex items-center gap-1 transition-colors"
        >
          <span>View Full Schedule</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E8DFD5] dark:border-[#382C27] text-[#7A6E65] dark:text-[#A3988E] font-semibold">
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Subject</th>
              <th className="py-2.5 px-3">Course</th>
              <th className="py-2.5 px-3">Class</th>
              <th className="py-2.5 px-3">Type</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EBE1] dark:divide-[#2F2420]">
            {items.length === 0 && <tr><td colSpan={5} className="py-4 px-3 text-sm text-[#7A6E65] dark:text-[#A89C8F]">{exams === null ? `Unavailable: ${unavailableReason ?? "not available for your role"}` : "No upcoming examinations scheduled."}</td></tr>}
            {items.map((row) => (
              <tr
                key={row.id}
                className="hover:bg-[#FAF6F0] dark:hover:bg-[#2C211D] transition-colors"
              >
                <td className="py-3 px-3 font-medium text-[#231A17] dark:text-[#FAF5EE] whitespace-nowrap">
                  {row.date}
                </td>
                <td className="py-3 px-3 font-medium text-[#50131E] dark:text-[#E8DDD0]">
                  {row.subject}
                </td>
                <td className="py-3 px-3 text-[#7A6E65] dark:text-[#B5A89C]">
                  {row.course}
                </td>
                <td className="py-3 px-3 text-[#7A6E65] dark:text-[#B5A89C]">
                  {row.class}
                </td>
                <td className="py-3 px-3">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                      row.type === "Semester"
                        ? "bg-[#50131E]/10 dark:bg-[#50131E]/30 text-[#89001D] dark:text-[#FF8A9E]"
                        : "bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {row.type}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
