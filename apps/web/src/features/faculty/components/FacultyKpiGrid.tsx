import React from "react";
import { Users, GraduationCap, BookOpen, Monitor } from "lucide-react";
import { FacultyStats, FacultyTabType } from "../types/faculty.types";

interface FacultyKpiGridProps {
  stats: FacultyStats;
  onCardClick?: (tab: FacultyTabType) => void;
}

export const FacultyKpiGrid: React.FC<FacultyKpiGridProps> = ({ stats, onCardClick }) => {
  const cards = [
    {
      id: "totalFaculty",
      label: "Total Faculty",
      value: stats.totalFaculty,
      subtitle: "Active roster across departments",
      icon: Users,
      bgColor: "bg-[#761C2C]",
      textColor: "text-[#761C2C]",
      tab: "directory" as FacultyTabType,
    },
    {
      id: "activeInstructors",
      label: "Active Instructors",
      value: stats.activeInstructors,
      subtitle: "Conducting course lectures",
      icon: GraduationCap,
      bgColor: "bg-[#2563EB]",
      textColor: "text-[#2563EB]",
      tab: "directory" as FacultyTabType,
    },
    {
      id: "subjectAssignments",
      label: "Subject Assignments",
      value: stats.subjectAssignments,
      subtitle: "Active curriculum allocations",
      icon: BookOpen,
      bgColor: "bg-[#D97706]",
      textColor: "text-[#D97706]",
      tab: "subject-assignments" as FacultyTabType,
    },
    {
      id: "classAssignments",
      label: "Class Assignments",
      value: stats.classAssignments,
      subtitle: "Section groups under supervision",
      icon: Monitor,
      bgColor: "bg-[#059669]",
      textColor: "text-[#059669]",
      tab: "class-assignments" as FacultyTabType,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mb-6">
      {cards.map((card) => {
        const IconComponent = card.icon;
        return (
          <div
            key={card.id}
            onClick={() => onCardClick?.(card.tab)}
            className="group relative bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl p-5 border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(118,28,44,0.09)] transition-all duration-200 cursor-pointer overflow-hidden"
          >
            <div className="flex items-center gap-4">
              <div
                className={`w-13 h-13 rounded-xl ${card.bgColor} text-white flex items-center justify-center shadow-md transition-transform group-hover:scale-105 shrink-0`}
              >
                <IconComponent className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[12px] font-medium text-[#7C6E65] dark:text-[#A8988B] block truncate">
                  {card.label}
                </span>
                <span className="text-2xl sm:text-3xl font-serif font-bold text-[#231A17] dark:text-[#F8F2E8] block mt-0.5 tracking-tight">
                  {card.value.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Subtitle / Context label */}
            <div className="mt-3 pt-2.5 border-t border-[#EFE5D8] dark:border-[#2D201D] text-[11px] text-[#8C7D73] dark:text-[#8F8073] flex items-center justify-between">
              <span className="truncate">{card.subtitle}</span>
              <span className="text-[#761C2C] dark:text-[#E5C378] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                Manage →
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
