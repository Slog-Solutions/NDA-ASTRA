import React from "react";
import { FileText, Download, AlertOctagon, Layers } from "lucide-react";
import { ReportKpiStats } from "../types/reports.types";

interface ReportsKpiGridProps {
  stats: ReportKpiStats;
}

export const ReportsKpiGrid: React.FC<ReportsKpiGridProps> = ({ stats }) => {
  const cards = [
    {
      title: "Statutory Reports",
      value: stats.availableReports,
      subtitle: "Standardized templates",
      icon: FileText,
      iconBg: "bg-[#7A1526]/10 text-[#7A1526]",
      border: "border-[#7A1526]/20",
    },
    {
      title: "Generated This Term",
      value: stats.generatedThisTerm,
      subtitle: "Archived report runs",
      icon: Download,
      iconBg: "bg-emerald-100 text-emerald-800",
      border: "border-emerald-200",
    },
    {
      title: "Policy-Blocked Lists",
      value: stats.policyBlockedReports,
      subtitle: "Awaiting council guidelines",
      icon: AlertOctagon,
      iconBg: "bg-amber-100 text-amber-800",
      border: "border-amber-200",
    },
    {
      title: "Export Formats",
      value: stats.exportFormatsSupported,
      subtitle: "PDF, Excel, Word, CSV, HTML",
      icon: Layers,
      iconBg: "bg-[#1E5F8A]/10 text-[#1E5F8A]",
      border: "border-[#1E5F8A]/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.title}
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
