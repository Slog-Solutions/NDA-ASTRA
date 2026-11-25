import React from "react";
import { Clock, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { ActivityTimelineItem } from "../types/dashboard.types";

interface RecentActivitiesProps {
  activities?: ActivityTimelineItem[];
}

export const RecentActivities: React.FC<RecentActivitiesProps> = ({ activities }) => {
  const defaultActivities: ActivityTimelineItem[] = [
    {
      id: "act-1",
      title: "Marks submitted",
      resource: "Engg. Mathematics (B.Tech. B-2)",
      timeAgo: "10 mins ago",
      status: "maroon",
      timestamp: new Date().toISOString(),
    },
    {
      id: "act-2",
      title: "Cadet class allocation updated",
      resource: "Course B.Sc.",
      timeAgo: "32 mins ago",
      status: "maroon",
      timestamp: new Date().toISOString(),
    },
    {
      id: "act-3",
      title: "Exam schedule published",
      resource: "Semester IV",
      timeAgo: "1 hour ago",
      status: "maroon",
      timestamp: new Date().toISOString(),
    },
    {
      id: "act-4",
      title: "Grading policy (v2.1) updated",
      resource: "Academic Board Approval",
      timeAgo: "2 hours ago",
      status: "gold",
      timestamp: new Date().toISOString(),
    },
  ];

  const items = activities && activities.length > 0 ? activities : defaultActivities;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#50131E]/10 dark:bg-[#50131E]/30 text-[#89001D] dark:text-[#E5A95D]">
            <Clock className="w-4 h-4" />
          </div>
          <h3 className="font-serif font-bold text-base sm:text-lg text-[#231A17] dark:text-[#FAF5EE]">
            Recent Activities
          </h3>
        </div>

        <Link
          to="/reports"
          className="text-xs font-semibold text-[#89001D] dark:text-[#E5A95D] hover:underline flex items-center gap-1 transition-colors"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Vertical Timeline */}
      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E8DFD5] dark:before:bg-[#382C27]">
        {items.map((item) => (
          <div key={item.id} className="relative group">
            {/* Timeline Node Ring */}
            <div
              className={`absolute -left-6 top-1 w-5 h-5 rounded-full border-2 flex items-center justify-center bg-white dark:bg-[#231A18] ${
                item.status === "gold"
                  ? "border-[#D4AF37] ring-2 ring-[#D4AF37]/20"
                  : "border-[#89001D] ring-2 ring-[#89001D]/20"
              }`}
            >
              <div
                className={`w-2 h-2 rounded-full ${
                  item.status === "gold" ? "bg-[#D4AF37]" : "bg-[#89001D]"
                }`}
              />
            </div>

            {/* Event Description & Relative Time */}
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs leading-relaxed min-w-0">
                <span className="font-bold text-[#231A17] dark:text-[#FAF5EE]">
                  {item.title}
                </span>
                {item.resource && (
                  <span className="text-[#6E635B] dark:text-[#A89C8F]">
                    {" "}
                    – {item.resource}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-[#8A7C72] dark:text-[#7A6E65] whitespace-nowrap shrink-0">
                {item.timeAgo}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
