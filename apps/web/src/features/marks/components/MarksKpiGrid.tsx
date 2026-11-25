import React from "react";
import { Edit3, RefreshCw, FileCheck2, Lock } from "lucide-react";
import { MarksKpiStats } from "../types/marks.types";

interface MarksKpiGridProps {
  stats: MarksKpiStats;
  onSelectMetric?: (metric: string) => void;
}

export const MarksKpiGrid: React.FC<MarksKpiGridProps> = ({ stats, onSelectMetric }) => {
  const cards = [
    {
      id: "pending",
      label: "Pending Entry",
      value: stats.pendingEntry,
      icon: Edit3,
      bgColor: "bg-[#7A1526]",
      borderColor: "border-[#8E1B2D]/60",
      iconColor: "text-white",
    },
    {
      id: "progress",
      label: "In Progress",
      value: stats.inProgress,
      icon: RefreshCw,
      bgColor: "bg-[#1E5F8A]",
      borderColor: "border-[#2572A5]/60",
      iconColor: "text-white",
    },
    {
      id: "submitted",
      label: "Submitted",
      value: stats.submitted,
      icon: FileCheck2,
      bgColor: "bg-[#B8860B]",
      borderColor: "border-[#CF9B18]/60",
      iconColor: "text-white",
    },
    {
      id: "locked",
      label: "Locked",
      value: stats.locked,
      icon: Lock,
      bgColor: "bg-[#2E7D32]",
      borderColor: "border-[#388E3C]/60",
      iconColor: "text-white",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.id}
            onClick={() => onSelectMetric && onSelectMetric(card.id)}
            className="bg-[#FCF9F5] border border-[#E8DEC8] rounded-xl p-4 shadow-sm hover:shadow-md transition-all duration-200 flex items-center gap-4 cursor-pointer group"
          >
            {/* Colored Icon Square Box matching reference */}
            <div
              className={`w-14 h-14 rounded-xl ${card.bgColor} ${card.borderColor} border flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}
            >
              <Icon className={`w-7 h-7 ${card.iconColor}`} />
            </div>

            {/* Metric Labels & Numbers */}
            <div className="flex-1 min-w-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#735A42] block">
                {card.label}
              </span>
              <div className="text-2xl sm:text-3xl font-serif font-bold text-[#2A1810] tracking-tight mt-0.5">
                {card.value.toLocaleString()}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

