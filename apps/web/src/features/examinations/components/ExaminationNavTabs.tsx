import React from "react";
import { Layers, Calendar, Scale, BookOpenCheck, Settings2 } from "lucide-react";
import { ExamTabType } from "../types/examination.types";

interface ExaminationNavTabsProps {
  activeTab: ExamTabType;
  onTabChange: (tab: ExamTabType) => void;
}

export const ExaminationNavTabs: React.FC<ExaminationNavTabsProps> = ({
  activeTab,
  onTabChange,
}) => {
  const tabs: Array<{
    id: ExamTabType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "types", label: "Exam Types", icon: Layers },
    { id: "schedule", label: "Exam Schedule", icon: Calendar },
    { id: "weightage", label: "Assessment & Weightage", icon: Scale },
    { id: "max-marks", label: "Subject Max Marks", icon: BookOpenCheck },
    { id: "status", label: "Exam Status & Control", icon: Settings2 },
  ];

  return (
    <div className="bg-[#FAF6F0] border-b border-[#E8DEC8] px-2 sm:px-4 mb-6">
      <div className="flex items-center space-x-1 sm:space-x-3 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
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
          );
        })}
      </div>
    </div>
  );
};
