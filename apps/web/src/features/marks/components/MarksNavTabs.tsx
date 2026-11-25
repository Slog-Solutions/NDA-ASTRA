import React from "react";
import { Edit3, Layers, FileEdit, Lock, History } from "lucide-react";
import { MarksTabType } from "../types/marks.types";

interface MarksNavTabsProps {
  activeTab: MarksTabType;
  onTabChange: (tab: MarksTabType) => void;
}

export const MarksNavTabs: React.FC<MarksNavTabsProps> = ({
  activeTab,
  onTabChange,
}) => {
  const tabs: Array<{
    id: MarksTabType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "entry", label: "Marks Entry", icon: Edit3 },
    { id: "status", label: "Entry Status", icon: Layers },
    { id: "corrections", label: "Marks Correction", icon: FileEdit },
    { id: "locks", label: "Marks Locking", icon: Lock },
    { id: "audit", label: "Entry Audit History", icon: History },
  ];

  return (
    <div className="bg-[#FAF6F0] border-b border-[#E8DEC8] px-2 sm:px-4 mb-6">
      <div className="flex items-center space-x-1 sm:space-x-3 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <React.Fragment key={tab.id}>
              {idx > 0 && (
                <div className="h-4 w-px bg-[#E2D5C0] shrink-0" aria-hidden="true" />
              )}
              <button
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-2 py-3 px-3.5 sm:px-5 font-sans text-xs sm:text-sm font-semibold transition-all duration-200 border-b-2 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "border-[#7A1526] text-[#7A1526] bg-[#F3EDE2]/60"
                    : "border-transparent text-[#6C533E] hover:text-[#2A1810] hover:bg-[#F3EDE2]/30"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    isActive ? "text-[#7A1526]" : "text-[#8C735D]"
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

