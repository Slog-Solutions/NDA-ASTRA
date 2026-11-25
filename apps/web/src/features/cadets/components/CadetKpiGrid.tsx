import React from "react";
import { Users, GraduationCap, UserX, Shield } from "lucide-react";
import type { CadetStats } from "../types/cadet.types";

interface CadetKpiGridProps {
  stats?: CadetStats | null;
}

export const CadetKpiGrid: React.FC<CadetKpiGridProps> = ({ stats }) => {
  const totalVal = stats?.totalCadets?.value || "2,476";
  const totalTrend = stats?.totalCadets?.trend || "+ 68 (vs. prev. year)";
  const enrolledVal = stats?.currentlyEnrolled?.value || "2,462";
  const enrolledPercent = stats?.currentlyEnrolled?.percent || "99.4%";
  const leaveVal = stats?.specialStatus?.value || "14";
  const leavePercent = stats?.specialStatus?.percent || "0.6%";
  const squadronsVal = stats?.activeSquadrons?.value || 18;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mb-6">
      {/* 1. Total Cadets */}
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex items-center gap-4 transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]">
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#761C2C] flex items-center justify-center text-white shadow-md shrink-0">
          <Users className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#7C6E65] dark:text-[#A8988B] tracking-wide">
            Total Cadets
          </p>
          <h3 className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-tight leading-none my-1 font-serif">
            {totalVal}
          </h3>
          <p className="text-[11px] font-medium text-[#1E7E34] dark:text-[#4ADE80] flex items-center gap-1">
            <span>↑</span>
            <span>{totalTrend}</span>
          </p>
        </div>
      </div>

      {/* 2. Present / Currently Enrolled */}
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex items-center gap-4 transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]">
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#1E4E8C] flex items-center justify-center text-white shadow-md shrink-0">
          <GraduationCap className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#7C6E65] dark:text-[#A8988B] tracking-wide">
            Present
          </p>
          <h3 className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-tight leading-none my-1 font-serif">
            {enrolledVal}
          </h3>
          <p className="text-[11px] font-medium text-[#1E7E34] dark:text-[#4ADE80]">
            {enrolledPercent}
          </p>
        </div>
      </div>

      {/* 3. On Leave */}
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex items-center gap-4 transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]">
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#B87A28] flex items-center justify-center text-white shadow-md shrink-0">
          <UserX className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#7C6E65] dark:text-[#A8988B] tracking-wide">
            On Leave
          </p>
          <h3 className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-tight leading-none my-1 font-serif">
            {leaveVal}
          </h3>
          <p className="text-[11px] font-medium text-[#9E621E] dark:text-[#FBBF24]">
            {leavePercent}
          </p>
        </div>
      </div>

      {/* 4. Active Squadrons */}
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] flex items-center gap-4 transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]">
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#237844] flex items-center justify-center text-white shadow-md shrink-0">
          <Shield className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-[13px] font-medium text-[#7C6E65] dark:text-[#A8988B] tracking-wide">
            Active Squadrons
          </p>
          <h3 className="text-2xl sm:text-[28px] font-bold text-[#231A17] dark:text-[#F8F2E8] tracking-tight leading-none my-1 font-serif">
            {squadronsVal}
          </h3>
          <p className="text-[11px] font-medium text-[#7C6E65] dark:text-[#A8988B]">
            All 18 operational
          </p>
        </div>
      </div>
    </div>
  );
};
