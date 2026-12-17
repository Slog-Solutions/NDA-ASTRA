import React from "react";
import { CheckSquare, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { CompilationStatusData } from "../types/dashboard.types";

interface CompilationStatusProps {
  data?: CompilationStatusData;
  unavailableReason?: string;
}

export const CompilationStatus: React.FC<CompilationStatusProps> = ({ data, unavailableReason }) => {
  if (!data)
    return (
      <div className="rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6">
        <h3 className="font-serif font-bold text-base sm:text-lg text-[#231A17] dark:text-[#FAF5EE] mb-2">Result Compilation Status</h3>
        <p className="text-sm text-[#7A6E65]">{unavailableReason ? `Unavailable: ${unavailableReason}` : "Not available for your role."}</p>
      </div>
    );
  const status = data;
  const totalRuns = status.completed + status.inProgress + status.pending;
  const hasRuns = totalRuns > 0;
  const pct = status.percentage;

  // Donut SVG parameters
  const radius = 54;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] flex flex-col justify-between select-none">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <div className="p-1.5 rounded-lg bg-[#50131E]/10 dark:bg-[#50131E]/30 text-[#89001D] dark:text-[#E5A95D]">
            <CheckSquare className="w-4 h-4" />
          </div>
          <h3 className="font-serif font-bold text-base sm:text-lg text-[#231A17] dark:text-[#FAF5EE]">
            Result Compilation Status
          </h3>
        </div>

        {/* Center Donut Chart or Empty State */}
        {!hasRuns ? (
          <div className="my-6 py-4 px-3 rounded-xl bg-[#FAF6F0] dark:bg-[#2C211D] border border-[#E8DFD5] dark:border-[#382C27] text-center space-y-1.5">
            <p className="font-serif font-bold text-sm text-[#50131E] dark:text-[#F8F2E8]">
              No compilation runs yet
            </p>
            <p className="text-xs text-[#7A6E65] dark:text-[#A89C8F]">
              Configure academic setup, marks entry, and grading policies before starting result compilation.
            </p>
          </div>
        ) : (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-4">
          {/* Donut SVG */}
          <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 140 140">
              {/* Background Track Circle */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                stroke="#EDE5DA"
                strokeWidth={strokeWidth}
                fill="none"
                className="dark:stroke-[#382C27]"
              />
              {/* Active Golden Amber Progress Arc */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                stroke="url(#compilationGoldGrad)"
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="none"
                className="transition-all duration-1000 ease-out"
              />
              <defs>
                <linearGradient id="compilationGoldGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#E5B242" />
                  <stop offset="100%" stopColor="#B37D1D" />
                </linearGradient>
              </defs>
            </svg>

            {/* Centered Percentage Display */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-sans font-bold text-3xl sm:text-[32px] text-[#231A17] dark:text-[#FAF5EE] leading-none">
                {pct}%
              </span>
              <span className="font-serif italic text-xs text-[#7A6E65] dark:text-[#D4AF37] mt-0.5">
                Compiled
              </span>
            </div>
          </div>

          {/* Right Status Breakdown Legend */}
          <div className="space-y-2.5 w-full sm:w-auto">
            {/* Completed */}
            <div className="flex items-center justify-between sm:justify-start gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                <span className="font-medium text-[#50131E] dark:text-[#E8DDD0]">Completed</span>
              </div>
              <span className="font-bold text-[#231A17] dark:text-[#FAF5EE] text-sm">
                {status.completed}
              </span>
            </div>

            {/* In Progress */}
            <div className="flex items-center justify-between sm:justify-start gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span className="font-medium text-[#50131E] dark:text-[#E8DDD0]">In Progress</span>
              </div>
              <span className="font-bold text-[#231A17] dark:text-[#FAF5EE] text-sm">
                {status.inProgress}
              </span>
            </div>

            {/* Pending */}
            <div className="flex items-center justify-between sm:justify-start gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                <span className="font-medium text-[#50131E] dark:text-[#E8DDD0]">Pending</span>
              </div>
              <span className="font-bold text-[#231A17] dark:text-[#FAF5EE] text-sm">
                {status.pending}
              </span>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Primary Action Button */}
      <div className="mt-4 pt-2">
        <Link
          to={hasRuns ? "/results" : "/results/compile"}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-[#89001D] to-[#680016] hover:from-[#9E0022] hover:to-[#78001A] text-white font-serif font-medium text-sm tracking-wide shadow-md transition-all duration-150 hover:-translate-y-0.5"
        >
          <span>{hasRuns ? "Continue Compilation" : "Open Result Compilation"}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};
