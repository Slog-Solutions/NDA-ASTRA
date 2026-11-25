import React from "react";
import { Users, BookOpen, Monitor, Star, ShieldCheck } from "lucide-react";
import { FacultyTabType } from "../types/faculty.types";

interface FacultyNavTabsProps {
  activeTab: FacultyTabType;
  onSelectTab: (tab: FacultyTabType) => void;
}

export const FacultyNavTabs: React.FC<FacultyNavTabsProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const tabs = [
    { id: "directory" as FacultyTabType, label: "Instructor Directory", icon: Users },
    { id: "subject-assignments" as FacultyTabType, label: "Subject Assignments", icon: BookOpen },
    { id: "class-assignments" as FacultyTabType, label: "Class Assignments", icon: Monitor },
    { id: "supervisors" as FacultyTabType, label: "HoF & Course OIC", icon: Star },
    { id: "accounts" as FacultyTabType, label: "User Accounts & Roles", icon: ShieldCheck },
  ];

  return (
    <div className="bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] p-1.5 sm:p-2 mb-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] overflow-x-auto select-none">
      <div className="flex items-center min-w-max gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex items-center justify-center gap-2.5 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                isActive
                  ? "bg-white dark:bg-[#2A1D1A] text-[#761C2C] dark:text-[#E5C378] shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
                  : "text-[#66574D] dark:text-[#A8988B] hover:text-[#231A17] dark:hover:text-[#F8F2E8] hover:bg-[#F2EAE0] dark:hover:bg-[#251A18]"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
                  isActive ? "text-[#761C2C] dark:text-[#E5C378]" : "text-[#8C7D73] dark:text-[#8F8073]"
                }`}
              />
              <span>{tab.label}</span>

              {/* Active Bottom Maroon Bar */}
              {isActive && (
                <span className="absolute bottom-0 left-4 right-4 h-0.75 bg-[#761C2C] dark:bg-[#E5C378] rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
