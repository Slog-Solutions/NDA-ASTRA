import React from "react";
import { Clock, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { ModerationKpiStats } from "../types/moderation.types";

interface ModerationKpiGridProps {
  stats: ModerationKpiStats;
}

export const ModerationKpiGrid: React.FC<ModerationKpiGridProps> = ({ stats }) => {
  const cards = [
    {
      id: "pending",
      title: "Pending Reviews",
      value: stats.pendingReview,
      subtitle: "Awaiting scrutiny or HoF sign-off",
      icon: Clock,
      iconBg: "bg-[#7A1526]/10 text-[#7A1526]",
      border: "border-[#7A1526]/20",
    },
    {
      id: "approved",
      title: "Sanctioned Amendments",
      value: stats.approvedCount,
      subtitle: "Formally ratified by Academic Board",
      icon: CheckCircle2,
      iconBg: "bg-emerald-100 text-emerald-800",
      border: "border-emerald-200",
    },
    {
      id: "returned",
      title: "Returned for Clarification",
      value: stats.returnedCount,
      subtitle: "Referred back to instructor",
      icon: RotateCcw,
      iconBg: "bg-amber-100 text-amber-800",
      border: "border-amber-200",
    },
    {
      id: "rejected",
      title: "Disallowed Requests",
      value: stats.rejectedCount,
      subtitle: "Rejected following board review",
      icon: XCircle,
      iconBg: "bg-red-100 text-red-800",
      border: "border-red-200",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.id}
            className={`bg-[#FCF9F5] dark:bg-[#1E1614] rounded-xl border ${c.border} p-4 shadow-sm`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#7A6451] uppercase tracking-wider">
                {c.title}
              </span>
              <div className={`w-8 h-8 rounded-lg ${c.iconBg} flex items-center justify-center`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-serif font-bold text-[#2A1810] dark:text-[#F8F2E8]">
              {c.value}
            </div>
            <p className="text-[11px] text-[#8C735D] mt-1">{c.subtitle}</p>
          </div>
        );
      })}
    </div>
  );
};
