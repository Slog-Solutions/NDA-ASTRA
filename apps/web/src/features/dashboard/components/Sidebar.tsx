import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  UserCheck,
  CalendarCheck,
  FileEdit,
  Award,
  ShieldCheck,
  BarChart3,
  FileText,
  Settings,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { fetchAcademicYears } from "../services/dashboard.service";

interface SidebarProps {
  isCollapsed: boolean;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  onToggleCollapse: () => void;
  academicYears?: { id: string; label: string; isCurrent: boolean }[];
  selectedYear?: string;
  onSelectYear?: (yearId: string) => void;
}

interface SubItem {
  id: string;
  label: string;
  path: string;
}

interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: React.ElementType;
  hasSubmenu?: boolean;
  subItems?: SubItem[];
  permission?: string;
}

const standardNavItems: NavItem[] = [
  { id: "dashboard", label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  {
    id: "cadets",
    label: "Cadet Registry",
    path: "/cadets",
    icon: Users,
    hasSubmenu: true,
    subItems: [
      { id: "all-cadets", label: "All Cadets", path: "/cadets" },
      { id: "add-cadet", label: "Add New Cadet", path: "/cadets?action=new" },
      { id: "bulk-upload", label: "Bulk Upload", path: "/cadets?action=import" },
      { id: "cadet-classes", label: "Cadet Classes & Squadrons", path: "/cadets?tab=classes" },
    ],
  },
  {
    id: "academics",
    label: "Academic Setup",
    path: "/academics/subjects",
    icon: GraduationCap,
    hasSubmenu: true,
    subItems: [
      { id: "academic-streams", label: "Academic Streams", path: "/academics/streams" },
      { id: "academic-courses", label: "Academy Courses / Batches", path: "/academics/courses" },
      { id: "academic-semesters", label: "Semesters", path: "/academics/semesters" },
      { id: "academic-subjects", label: "Subjects & Credits", path: "/academics/subjects" },
      { id: "academic-squadrons", label: "Squadrons", path: "/academics/squadrons" },
      { id: "academic-classes", label: "Classes", path: "/academics/classes" },
      { id: "academic-curriculum", label: "Curriculum Mapping", path: "/academics/curriculum" },
      { id: "academic-rules", label: "Class Allotment Rules", path: "/academics/class-allotment-rules" },
    ],
  },
  {
    id: "faculty",
    label: "Faculty & Instructors",
    path: "/faculty",
    icon: UserCheck,
    hasSubmenu: true,
    subItems: [
      { id: "instructor-directory", label: "Instructor Directory", path: "/faculty" },
      { id: "subject-assignments", label: "Subject Assignments", path: "/faculty/subject-assignments" },
      { id: "class-assignments", label: "Class Assignments", path: "/faculty/class-assignments" },
      { id: "supervisors", label: "HoF & Course OIC", path: "/faculty/supervisors" },
      { id: "accounts", label: "User Accounts & Roles", path: "/faculty/accounts" },
    ],
  },
  {
    id: "examinations",
    label: "Examinations",
    path: "/examinations/schedules",
    icon: CalendarCheck,
    hasSubmenu: true,
    subItems: [
      { id: "exam-types", label: "Exam Types", path: "/examinations/types" },
      { id: "exam-schedule", label: "Exam Schedule", path: "/examinations/schedules" },
      { id: "exam-weightage", label: "Assessment & Weightage", path: "/examinations/assessments" },
      { id: "exam-max-marks", label: "Subject Max Marks", path: "/examinations/max-marks" },
      { id: "exam-status", label: "Exam Status & Control", path: "/examinations/status" },
    ],
  },
  {
    id: "marks",
    label: "Marks Management",
    path: "/marks/entry",
    icon: FileEdit,
    hasSubmenu: true,
    subItems: [
      { id: "marks-entry", label: "Marks Entry", path: "/marks/entry" },
      { id: "marks-status", label: "Entry Status", path: "/marks/submissions" },
      { id: "marks-correction", label: "Marks Correction", path: "/marks/corrections" },
      { id: "marks-locking", label: "Marks Locking", path: "/marks/locks" },
      { id: "marks-audit", label: "Entry Audit History", path: "/marks/audit" },
    ],
  },
  {
    id: "results",
    label: "Results & Grading",
    path: "/results",
    icon: Award,
    hasSubmenu: true,
    subItems: [
      { id: "results-overview", label: "Results Overview", path: "/results" },
      { id: "results-compile", label: "Compile Results", path: "/results/compile" },
      { id: "results-policies", label: "Grading Policies", path: "/results/policies" },
      { id: "results-reconciliation", label: "Reconciliation & Audit", path: "/results/reconciliation" },
      { id: "results-publication", label: "Result Publication", path: "/results/publication" },
      { id: "results-history", label: "Compilation History", path: "/results/history" },
    ],
  },
  {
    id: "moderation",
    label: "Moderation & Approval",
    path: "/moderation",
    icon: ShieldCheck,
    hasSubmenu: true,
    subItems: [
      { id: "mod-overview", label: "Moderation Queue", path: "/moderation" },
      { id: "mod-requests", label: "Pending Requests", path: "/moderation?tab=pending" },
      { id: "mod-history", label: "Moderation Audit History", path: "/moderation?tab=history" },
    ],
  },
  {
    id: "reports",
    label: "Reports & Analytics",
    path: "/reports",
    icon: BarChart3,
    hasSubmenu: true,
    subItems: [
      { id: "reports-center", label: "Report Centre", path: "/reports" },
      { id: "reports-cadets", label: "Cadet-wise Performance", path: "/reports?type=CADET_PERFORMANCE" },
      { id: "reports-squadron", label: "Squadron Merit Standing", path: "/reports?type=SQUADRON_MERIT" },
      { id: "reports-course", label: "Course Master Summary", path: "/reports?type=COURSE_SUMMARY" },
      { id: "reports-torch", label: "Torch List (Directive Review)", path: "/reports?type=TORCH_LIST" },
    ],
  },
  {
    id: "documents",
    label: "Documents & Registers",
    path: "/documents",
    icon: FileText,
    hasSubmenu: true,
    subItems: [
      { id: "doc-registers", label: "Official Document Registers", path: "/documents" },
      { id: "doc-tabulation", label: "Tabulation Register (TR)", path: "/documents?filter=TABULATION_REGISTER" },
      { id: "doc-marks", label: "Marks Register", path: "/documents?filter=MARKS_REGISTER" },
      { id: "doc-transcript", label: "Cadet Academic Transcript", path: "/documents?filter=TRANSCRIPT" },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    path: "/admin/users",
    icon: Settings,
    hasSubmenu: true,
    subItems: [
      { id: "admin-users", label: "User Provisioning", path: "/admin/users" },
      { id: "admin-roles", label: "Roles & Permission Matrix", path: "/admin/roles" },
      { id: "admin-security", label: "Active Sessions & Security", path: "/admin/security" },
      { id: "admin-audit", label: "Audit Log Trail", path: "/admin/audit" },
      { id: "admin-backups", label: "Database Backups", path: "/admin/backups" },
      { id: "admin-integrations", label: "Gateways & HSM", path: "/admin/integrations" },
      { id: "admin-settings", label: "System Parameters", path: "/admin/settings" },
    ],
  },
];

const cadetNavItems: NavItem[] = [
  { id: "dashboard", label: "Overview", path: "/dashboard", icon: LayoutDashboard },
  { id: "cadet-portal", label: "My Academic Results", path: "/cadet-portal", icon: Award },
  { id: "documents", label: "My Transcripts", path: "/cadet-portal?tab=transcripts", icon: FileText },
];

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  isMobileOpen = false,
  onCloseMobile,
  academicYears: academicYearsProp,
  selectedYear: selectedYearProp,
  onSelectYear,
}) => {
  // Academic years come from the real master; none are invented.
  const [loadedYears, setLoadedYears] = useState<{ id: string; label: string; isCurrent: boolean }[]>([]);
  useEffect(() => {
    if (academicYearsProp) return;
    fetchAcademicYears().then(setLoadedYears).catch(() => setLoadedYears([]));
  }, [academicYearsProp]);
  const academicYears = academicYearsProp ?? loadedYears;
  const selectedYear = selectedYearProp ?? academicYears.find((y) => y.isCurrent)?.id ?? academicYears[0]?.id;
  const location = useLocation();
  const { user } = useAuth();
  const isCadet = user?.roles?.includes("CADET");
  const navItems = isCadet ? cadetNavItems : standardNavItems;

  const [openSubmenus, setOpenSubmenus] = useState<Record<string, boolean>>({
    cadets: location.pathname.startsWith("/cadets"),
    academics:
      location.pathname.startsWith("/academics") ||
      location.pathname === "/preview-academics",
    faculty:
      location.pathname.startsWith("/faculty") ||
      location.pathname === "/preview-faculty",
    examinations:
      location.pathname.startsWith("/examinations") ||
      location.pathname === "/preview-examinations",
    marks:
      location.pathname.startsWith("/marks") ||
      location.pathname === "/preview-marks",
    results: location.pathname.startsWith("/results"),
    moderation: location.pathname.startsWith("/moderation"),
    reports: location.pathname.startsWith("/reports"),
    documents: location.pathname.startsWith("/documents"),
    admin: location.pathname.startsWith("/admin"),
  });
  const [yearDropdownOpen, setYearDropdownOpen] = useState(false);

  const toggleSubmenu = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    setOpenSubmenus((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const currentYearObj = academicYears.find((y) => y.id === selectedYear) || academicYears[0];

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-sm transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 left-0 bottom-0 z-40 flex flex-col justify-between bg-[#50131E] text-[#F5EDE1] transition-transform md:transition-all duration-300 shadow-[4px_0_24px_rgba(0,0,0,0.35)] select-none
          ${isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
          ${isCollapsed ? "md:w-[72px]" : "md:w-[280px]"}
          w-[280px]`}
      >
        {/* Top Branding Section */}
        <div className="pt-5 pb-4 px-4 flex items-center gap-3 border-b border-[#761C2C]/60 shrink-0">
          <img
            src="/assets/nda-crest.png"
            alt="NDA Crest"
            className="h-11 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] shrink-0"
          />
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <h1 className="font-serif font-bold text-[17px] leading-tight text-[#F7EFE4] tracking-tight truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
                Academic Command
              </h1>
              <p className="font-serif italic text-xs text-[#D4AF37] tracking-wider mt-0.5">
                NDA-ERMS
              </p>
            </div>
          )}
        </div>

        {/* Navigation Links Scrollable Area */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1 custom-scrollbar">
          {navItems.map((item) => {
            const isActive =
              item.path === "/dashboard"
                ? location.pathname === "/dashboard" ||
                location.pathname === "/" ||
                location.pathname === "/preview-dashboard"
                : location.pathname.startsWith(item.path);

            const IconComponent = item.icon;

            return (
              <div key={item.id}>
                <Link
                  to={item.path}
                  title={isCollapsed ? item.label : undefined}
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-all duration-150 ${isActive
                      ? "bg-[#761C2C] text-white font-medium shadow-[0_2px_8px_rgba(0,0,0,0.3)] ring-1 ring-[#A5283E]/40"
                      : "text-[#E8DDD0] hover:bg-[#681927] hover:text-white"
                    }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <IconComponent
                      className={`w-[19px] h-[19px] shrink-0 transition-colors ${isActive ? "text-white" : "text-[#D9C4A5] group-hover:text-white"
                        }`}
                      strokeWidth={1.8}
                    />
                    {!isCollapsed && (
                      <span className="truncate text-[13.5px] tracking-wide">{item.label}</span>
                    )}
                  </div>

                  {!isCollapsed && item.hasSubmenu && (
                    <button
                      onClick={(e) => toggleSubmenu(item.id, e)}
                      className="p-1 hover:text-white text-[#D9C4A5]/70"
                      aria-label={`Toggle ${item.label} submenu`}
                    >
                      {openSubmenus[item.id] ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </Link>

                {/* Submenu items if open */}
                {!isCollapsed && item.hasSubmenu && openSubmenus[item.id] && item.subItems && (
                  <div className="ml-5 pl-3 border-l border-[#8E2C3D]/60 mt-1 space-y-0.5">
                    {item.subItems.map((sub) => {
                      const isSubActive =
                        location.pathname === sub.path ||
                        location.pathname + location.search === sub.path;
                      return (
                        <Link
                          key={sub.id}
                          to={sub.path}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded text-xs transition-colors ${isSubActive
                              ? "text-[#D4AF37] font-semibold bg-[#420E18]/50"
                              : "text-[#E8DDD0]/80 hover:text-white hover:bg-[#681927]/40"
                            }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${isSubActive ? "bg-[#D4AF37]" : "bg-[#D9C4A5]/40"
                              }`}
                          />
                          <span className="truncate">{sub.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Academic Year Selector */}
        <div className="p-3 border-t border-[#761C2C]/60 bg-[#420E18]/60 shrink-0 relative">
          {!isCollapsed ? (
            <div>
              <button
                type="button"
                onClick={() => setYearDropdownOpen(!yearDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#50131E] border border-[#8E2C3D] hover:border-[#D4AF37]/60 text-xs text-[#E8DDD0] transition-colors"
              >
                <span className="truncate">
                  Academic Year:{" "}
                  <strong className="text-[#F5EDE1] font-semibold">{currentYearObj?.label ?? "—"}</strong>
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-[#D4AF37] transition-transform ${yearDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {yearDropdownOpen && (
                <div className="absolute bottom-full left-3 right-3 mb-1.5 rounded-lg bg-[#3A0C15] border border-[#8E2C3D] shadow-xl py-1 z-50 animate-fade-in">
                  {academicYears.map((y) => (
                    <button
                      key={y.id}
                      type="button"
                      onClick={() => {
                        onSelectYear?.(y.id);
                        setYearDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${y.id === selectedYear
                          ? "bg-[#761C2C] text-white font-medium"
                          : "text-[#D9C4A5] hover:bg-[#50131E] hover:text-white"
                        }`}
                    >
                      <span>{y.label}</span>
                      {y.isCurrent && (
                        <span className="text-[10px] uppercase tracking-wider text-[#D4AF37]">
                          Current
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex justify-center" title={`Academic Year: ${currentYearObj?.label}`}>
              <span className="text-[10px] font-mono text-[#D4AF37]">
                {currentYearObj?.label?.split("–")[0]?.slice(2) || "—"}
              </span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
