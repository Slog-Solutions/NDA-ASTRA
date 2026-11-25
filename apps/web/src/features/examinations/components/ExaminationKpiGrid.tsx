import React from "react";
import { Layers, Calendar, ClipboardCheck, CheckSquare } from "lucide-react";
import { ExamKpiStats } from "../types/examination.types";

interface ExaminationKpiGridProps {
  stats: ExamKpiStats;
  onSelectMetric?: (metric: string) => void;
}

export const ExaminationKpiGrid: React.FC<ExaminationKpiGridProps> = ({ stats, onSelectMetric }) => {
  const cards = [
    {
      id: "types",
      label: "Exam Types",
      value: stats.examTypes,
      icon: Layers,
      bgColor: "bg-[#7A1526]",
      textColor: "text-white",
      borderColor: "border-[#8E1B2D]/60",
      iconColor: "text-white",
    },
    {
      id: "scheduled",
      label: "Scheduled Exams",
      value: stats.scheduledExams,
      icon: Calendar,
      bgColor: "bg-[#1E5F8A]",
      textColor: "text-white",
      borderColor: "border-[#2572A5]/60",
      iconColor: "text-white",
    },
    {
      id: "ongoing",
      label: "Ongoing Exams",
      value: stats.ongoingExams,
      icon: ClipboardCheck,
      bgColor: "bg-[#B8860B]",
      textColor: "text-white",
      borderColor: "border-[#CF9B18]/60",
      iconColor: "text-white",
    },
    {
      id: "completed",
      label: "Completed Exams",
      value: stats.completedExams,
      icon: CheckSquare,
      bgColor: "bg-[#2E7D32]",
      textColor: "text-white",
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
            {/* Colored Icon Square Box */}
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
