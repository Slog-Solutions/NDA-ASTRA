import React from "react";
import { CalendarDays, GraduationCap, BookOpen, Calendar, Building2, FileText, Shield, Layers, Award, Sliders } from "lucide-react";
import type { AcademicTabKey } from "../types/academic.types";

interface Props {
  activeTab: AcademicTabKey;
  onSelectTab: (tab: AcademicTabKey) => void;
}

export const TABS: { id: AcademicTabKey; label: string; crumb: string; icon: React.ElementType }[] = [
  { id: "years", label: "Academic Years", crumb: "Academic Years", icon: CalendarDays },
  { id: "streams", label: "Streams", crumb: "Academic Streams", icon: GraduationCap },
  { id: "courses", label: "Courses / Batches", crumb: "Academy Courses / Batches", icon: BookOpen },
  { id: "semesters", label: "Semesters", crumb: "Semesters", icon: Calendar },
  { id: "departments", label: "Departments", crumb: "Departments", icon: Building2 },
  { id: "subjects", label: "Subjects & Credits", crumb: "Subjects & Credits", icon: FileText },
  { id: "squadrons", label: "Squadrons", crumb: "Squadrons", icon: Shield },
  { id: "classes", label: "Classes", crumb: "Classes", icon: Layers },
  { id: "curriculum", label: "Curriculum", crumb: "Curriculum Mapping", icon: Award },
  { id: "class-allotment-rules", label: "Class Allotment Rules", crumb: "Class Allotment Rules", icon: Sliders },
];

/**
 * All eight tabs are a CSS grid, never a scroller: 8 columns from ~1300px, otherwise 4x2 (2x4 on phones).
 * Labels wrap inside their cell.
 */
export const AcademicNavTabs: React.FC<Props> = ({ activeTab, onSelectTab }) => (
  <div role="tablist" aria-label="Academic setup sections" className="grid grid-cols-2 sm:grid-cols-5 min-[1360px]:grid-cols-10 bg-white rounded-xl border border-[#E8DDCE] shadow-[0_2px_8px_rgba(61,13,25,0.06)] overflow-hidden">
    {TABS.map((tab, i) => {
      const Icon = tab.icon;
      const active = activeTab === tab.id;
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active}
          tabIndex={active ? 0 : -1}
          onClick={() => onSelectTab(tab.id)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            e.preventDefault();
            const n = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length]!;
            onSelectTab(n.id);
            (e.currentTarget.parentElement?.children[TABS.indexOf(n)] as HTMLElement | undefined)?.focus();
          }}
          className={`relative min-h-[64px] px-2 py-2.5 flex flex-col items-center justify-center gap-1 border-b border-r border-[#F0E6D8] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C5A059] ${
            active ? "bg-[#FAF6EE] text-[#7A1526] font-bold" : "text-[#5A4B42] hover:bg-[#FCF9F5] hover:text-[#231A17]"
          }`}
        >
          <Icon className={`w-[18px] h-[18px] ${active ? "text-[#7A1526]" : "text-[#8C7A6B]"}`} strokeWidth={active ? 2.1 : 1.7} />
          <span className="text-[12.5px] leading-tight text-center">{tab.label}</span>
          {active && <span aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[3px] bg-[#7A1526]" />}
        </button>
      );
    })}
  </div>
);
