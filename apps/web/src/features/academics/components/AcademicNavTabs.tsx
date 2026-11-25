import React from "react";
import {
  GraduationCap,
  BookOpen,
  Calendar,
  FileText,
  Shield,
  Layers,
  Award,
  Sliders,
} from "lucide-react";
import type { AcademicTabKey } from "../types/academic.types";

interface AcademicNavTabsProps {
  activeTab: AcademicTabKey;
  onSelectTab: (tab: AcademicTabKey) => void;
}

const TABS: { id: AcademicTabKey; label: string; icon: React.ElementType }[] = [
  { id: "streams", label: "Streams", icon: GraduationCap },
  { id: "courses", label: "Courses / Batches", icon: BookOpen },
  { id: "semesters", label: "Semesters", icon: Calendar },
  { id: "subjects", label: "Subjects & Credits", icon: FileText },
  { id: "squadrons", label: "Squadrons", icon: Shield },
  { id: "classes", label: "Classes", icon: Layers },
  { id: "curriculum", label: "Curriculum", icon: Award },
  { id: "class-allotment-rules", label: "Class Allotment Rules", icon: Sliders },
];

export const AcademicNavTabs: React.FC<AcademicNavTabsProps> = ({
  activeTab,
  onSelectTab,
}) => {
  return (
    <div className="w-full bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] mb-6 overflow-hidden">
      <div className="flex items-center overflow-x-auto scrollbar-none divide-x divide-[#F0E6D8] dark:divide-[#322421]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex-1 min-w-[130px] sm:min-w-[150px] py-4 px-3 flex flex-col items-center justify-center gap-2 transition-all relative select-none ${
                isActive
                  ? "bg-[#FAF7F2] dark:bg-[#281D1A] text-[#761C2C] dark:text-[#D4AF37] font-bold"
                  : "text-[#66574D] dark:text-[#A8988B] hover:text-[#231A17] dark:hover:text-[#F8F2E8] hover:bg-[#FCF9F5] dark:hover:bg-[#231715]"
              }`}
            >
              <div
                className={`p-1.5 rounded-lg transition-colors ${
                  isActive
                    ? "bg-[#761C2C]/10 dark:bg-[#761C2C]/30 text-[#761C2C] dark:text-[#D4AF37]"
                    : "text-[#8C7A6B]"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.8} />
              </div>

              <span className="text-xs sm:text-[13px] tracking-wide text-center leading-tight whitespace-nowrap">
                {tab.label}
              </span>

              {/* Prominent Maroon Underline for Active Tab */}
              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#761C2C] rounded-t-full shadow-sm" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
