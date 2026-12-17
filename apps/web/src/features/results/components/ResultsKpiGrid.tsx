import React from "react";
import { CheckCircle2, Clock, Globe, AlertTriangle } from "lucide-react";
import { ResultsKpiStats } from "../types/results.types";

interface ResultsKpiGridProps {
  stats: ResultsKpiStats | null;
  onSelectMetric?: (id: string) => void;
}

export const ResultsKpiGrid: React.FC<ResultsKpiGridProps> = ({ stats, onSelectMetric }) => {
  const cards = [
    {
      id: "compiled",
      title: "Compiled Batches",
      value: stats ? stats.compiledBatches : "—",
      subtitle: "Official batches processed",
      icon: CheckCircle2,
      iconBg: "bg-[#7A1526]/10 text-[#7A1526]",
      border: "border-[#7A1526]/20",
    },
    {
      id: "pending",
      title: "Pending Moderation",
      value: stats ? stats.pendingModeration : "—",
      subtitle: "Awaiting HoF / Board sign-off",
      icon: Clock,
      iconBg: "bg-[#1E5F8A]/10 text-[#1E5F8A]",
      border: "border-[#1E5F8A]/20",
    },
    {
      id: "published",
      title: "Published Batches",
      value: stats ? stats.publishedBatches : "—",
      subtitle: "Released to Cadet Portal",
      icon: Globe,
      iconBg: "bg-[#B8860B]/10 text-[#B8860B]",
      border: "border-[#B8860B]/20",
    },
    {
      id: "discrepancies",
      title: "Reconciliation Alerts",
      value: stats ? stats.reconciliationDiscrepancies : "—",
      subtitle: "Action required before compile",
      icon: AlertTriangle,
      iconBg: "bg-[#C05621]/10 text-[#C05621]",
      border: "border-[#C05621]/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.id}
            onClick={() => onSelectMetric && onSelectMetric(c.id)}
            className={`bg-[#FCF9F5] dark:bg-[#1E1614] rounded-xl border ${c.border} p-4 shadow-sm hover:shadow-md transition-all cursor-pointer`}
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
