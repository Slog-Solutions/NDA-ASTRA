import React from "react";
import {
  BarChart3,
  Sliders,
  PlayCircle,
  ShieldCheck,
  Globe,
  History,
} from "lucide-react";
import { ResultsTabType } from "../types/results.types";

interface ResultsNavTabsProps {
  activeTab: ResultsTabType;
  onTabChange: (tab: ResultsTabType) => void;
}

export const ResultsNavTabs: React.FC<ResultsNavTabsProps> = ({
  activeTab,
  onTabChange,
}) => {
  const tabs = [
    { id: "overview" as ResultsTabType, label: "Compilation Overview", icon: BarChart3 },
    { id: "compile" as ResultsTabType, label: "Compile Results", icon: PlayCircle },
    { id: "policies" as ResultsTabType, label: "Grading Policies", icon: Sliders },
    { id: "reconciliation" as ResultsTabType, label: "Verification & Reconciliation", icon: ShieldCheck },
    { id: "publication" as ResultsTabType, label: "Result Publication", icon: Globe },
    { id: "history" as ResultsTabType, label: "Compilation History", icon: History },
  ];

  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E8DEC8] dark:border-[#3D2C28] mb-6 pb-px custom-scrollbar select-none">
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = activeTab === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onTabChange(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all whitespace-nowrap border-b-2 ${
              isActive
                ? "bg-[#FCF9F5] dark:bg-[#1E1614] text-[#7A1526] dark:text-[#E5C378] border-[#7A1526] shadow-sm"
                : "text-[#7A6451] hover:text-[#2A1810] dark:text-[#A8988B] hover:bg-[#FAF6EE] border-transparent"
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? "text-[#7A1526] dark:text-[#E5C378]" : "text-[#9E8B79]"}`} />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
};
