import React, { useState } from "react";
import { Calendar, ChevronDown, ArrowUpRight } from "lucide-react";
import type { PerformanceOverviewData } from "../types/dashboard.types";

interface PerformanceOverviewProps {
  data?: PerformanceOverviewData;
}

export const PerformanceOverview: React.FC<PerformanceOverviewProps> = ({ data }) => {
  const [selectedSemester, setSelectedSemester] = useState("All semesters");
  const [showDropdown, setShowDropdown] = useState(false);

  if (!data) {
    return (
      <div className="h-full rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex flex-col justify-center">
        <div className="flex items-center gap-2 mb-2">
          <div className="p-1.5 rounded-lg bg-[#50131E]/10 dark:bg-[#50131E]/30 text-[#89001D] dark:text-[#E5A95D]">
            <Calendar className="w-4 h-4" />
          </div>
          <h3 className="font-serif font-bold text-base sm:text-lg text-[#231A17] dark:text-[#FAF5EE]">
            Academic Performance Overview
          </h3>
        </div>
        <p className="text-sm text-[#7A6E65] dark:text-[#A89C8F]">
          No compiled results are available yet. Stream-wise performance metrics appear here once results have been compiled and validated.
        </p>
      </div>
    );
  }
  const perf = data;
  const streams = perf.streamAverages ?? [];

  // Compute SVG dimensions and bar positions
  const chartHeight = 160;
  const maxVal = 100;

  // Calculate points for the golden pass-trend line
  const linePoints = streams
    .map((s, idx) => {
      const x = 50 + idx * 95;
      const y = chartHeight - (s.passPercent / maxVal) * chartHeight;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] select-none">
      {/* Header with Title and Semester Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-[#50131E]/10 dark:bg-[#50131E]/30 text-[#89001D] dark:text-[#E5A95D]">
              <Calendar className="w-4 h-4" />
            </div>
            <h3 className="font-serif font-bold text-base sm:text-lg text-[#231A17] dark:text-[#FAF5EE]">
              Academic Performance Overview
            </h3>
          </div>
          <p className="text-xs text-[#8A7C72] dark:text-[#A89C8F] mt-0.5 ml-8">
            {perf.currentSemester}
          </p>
        </div>

        {/* Semester Filter Selector */}
        <div className="relative self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF6F0] dark:bg-[#2C211D] border border-[#DDD3C7] dark:border-[#4A3B33] text-xs font-medium text-[#50131E] dark:text-[#E8DDD0] hover:border-[#89001D]/40 transition-colors"
          >
            <span>{selectedSemester}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#8A7C72]" />
          </button>

          {showDropdown && (
            <div className="absolute right-0 top-full mt-1.5 w-36 rounded-xl bg-white dark:bg-[#2C211D] border border-[#DDD3C7] dark:border-[#4A3B33] shadow-lg py-1 z-20 animate-fade-in">
              {["Semester I", "Semester II", "Semester III", "Semester IV", "Semester V", "Semester VI"].map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => {
                    setSelectedSemester(sem);
                    setShowDropdown(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 text-xs transition-colors ${
                    sem === selectedSemester
                      ? "bg-[#50131E] text-white font-medium"
                      : "text-[#50131E] dark:text-[#E8DDD0] hover:bg-[#F3EDE4] dark:hover:bg-[#382C27]"
                  }`}
                >
                  {sem}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Grid: Chart on Left, KPI Summary on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Side: SVG Bar and Trend Line Chart */}
        <div className="lg:col-span-8 flex flex-col justify-end">
          <div className="relative w-full h-[200px]">
            {/* Background Grid Lines with Y-Axis Percentage Labels */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-[10px] text-[#A3968B] dark:text-[#7A6E65] pr-2">
              <div className="flex items-center w-full">
                <span className="w-8 shrink-0 text-right pr-2">100</span>
                <div className="flex-1 border-b border-dashed border-[#E8DFD5] dark:border-[#382C27]" />
              </div>
              <div className="flex items-center w-full">
                <span className="w-8 shrink-0 text-right pr-2">80%</span>
                <div className="flex-1 border-b border-dashed border-[#E8DFD5] dark:border-[#382C27]" />
              </div>
              <div className="flex items-center w-full">
                <span className="w-8 shrink-0 text-right pr-2">60%</span>
                <div className="flex-1 border-b border-dashed border-[#E8DFD5] dark:border-[#382C27]" />
              </div>
              <div className="flex items-center w-full">
                <span className="w-8 shrink-0 text-right pr-2">50%</span>
                <div className="flex-1 border-b border-dashed border-[#E8DFD5] dark:border-[#382C27]" />
              </div>
              <div className="flex items-center w-full">
                <span className="w-8 shrink-0 text-right pr-2">0</span>
                <div className="flex-1 border-b border-[#D8CFC5] dark:border-[#4A3B33]" />
              </div>
            </div>

            {/* SVG Bars & Golden Trend Line */}
            <svg
              className="absolute inset-0 w-full h-full pl-8"
              viewBox="0 0 380 180"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="maroonBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#89001D" />
                  <stop offset="100%" stopColor="#4E0B16" />
                </linearGradient>
              </defs>

              {/* Maroon Bars */}
              {streams.map((s, idx) => {
                const barWidth = 34;
                const x = 33 + idx * 95;
                const h = (s.avgScore / maxVal) * 140;
                const y = 160 - h;

                return (
                  <g key={s.stream} className="group cursor-pointer">
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={h}
                      rx={3}
                      fill="url(#maroonBarGrad)"
                      className="transition-all duration-200 hover:opacity-90"
                    />
                    <title>{`${s.stream}: Avg Score ${s.avgScore}%, Pass Rate ${s.passPercent}%`}</title>
                  </g>
                );
              })}

              {/* Golden Pass-Trend Line */}
              <polyline
                fill="none"
                stroke="#D4AF37"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={streams
                  .map((s, idx) => {
                    const x = 50 + idx * 95;
                    const y = 160 - (s.passPercent / maxVal) * 140;
                    return `${x},${y}`;
                  })
                  .join(" ")}
              />

              {/* Golden Data Dots on Trend Line */}
              {streams.map((s, idx) => {
                const x = 50 + idx * 95;
                const y = 160 - (s.passPercent / maxVal) * 140;
                return (
                  <g key={`dot-${idx}`}>
                    <circle cx={x} cy={y} r="4.5" fill="#D4AF37" stroke="#FFF" strokeWidth="1.5" />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* X-Axis Labels */}
          <div className="flex justify-between pl-10 pr-4 mt-2 text-xs font-semibold text-[#50131E] dark:text-[#E8DDD0]">
            {streams.map((s) => (
              <span key={s.stream} className="text-center w-16 truncate">
                {s.stream}
              </span>
            ))}
          </div>
        </div>

        {/* Right Side: Key Performance Metrics Callout */}
        <div className="lg:col-span-4 flex flex-col justify-center space-y-4 lg:border-l lg:border-[#E8DFD5] dark:lg:border-[#382C27] lg:pl-6 pt-3 lg:pt-0">
          {/* Overall Pass Percentage */}
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#7A6E65] dark:text-[#A3988E] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              <span>Overall Pass %</span>
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl sm:text-[26px] font-bold text-[#231A17] dark:text-[#FAF5EE]">
                {perf.overallPassPercent}%
              </span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>{perf.passTrend}</span>
              </span>
            </div>
          </div>

          {/* Average Score */}
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#7A6E65] dark:text-[#A3988E] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#89001D]" />
              <span>Average Score</span>
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl sm:text-[26px] font-bold text-[#231A17] dark:text-[#FAF5EE]">
                {perf.averageScore}%
              </span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>{perf.avgTrend}</span>
              </span>
            </div>
          </div>

          {/* Highest Average */}
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#7A6E65] dark:text-[#A3988E] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
              <span>Highest Avg.</span>
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl sm:text-[26px] font-bold text-[#231A17] dark:text-[#FAF5EE]">
                {perf.highestAvg}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
