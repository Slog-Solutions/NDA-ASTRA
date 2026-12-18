import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  UserRoundCheck,
  CalendarDays,
  FilePenLine,
  Award,
  ShieldCheck,
  ChartColumn,
  Files,
  FileText,
  Settings,
  ScrollText,
  KeyRound,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { resolveLandingRoute } from "../../../lib/rbac";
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
  anyPermissions?: string[];
}

const standardNavItems: NavItem[] = [
  { id: "dashboard", label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  {
    id: "cadets",
    label: "Cadet Registry",
    path: "/cadets",
    icon: Users,
    anyPermissions: ["cadet.read"],
    hasSubmenu: true,
    subItems: [
      { id: "all-cadets", label: "All Cadets", path: "/cadets" },
      { id: "add-cadet", label: "Add New Cadet", path: "/cadets?action=new" },
      { id: "bulk-upload", label: "Bulk Upload", path: "/cadets?action=import" },
      { id: "cadet-classes", label: "Cadet Classes & Squadrons", path: "/cadets?tab=classes" },
      { id: "portal-access", label: "Portal Access", path: "/cadets/portal-access" },
    ],
  },
  {
    id: "academics",
    label: "Academic Setup",
    path: "/academics/subjects",
    icon: GraduationCap,
    hasSubmenu: true,
    subItems: [
      { id: "academic-years", label: "Academic Years", path: "/academics/years" },
      { id: "academic-streams", label: "Academic Streams", path: "/academics/streams" },
      { id: "academic-courses", label: "Academy Courses / Batches", path: "/academics/courses" },
      { id: "academic-semesters", label: "Semesters", path: "/academics/semesters" },
      { id: "academic-departments", label: "Departments", path: "/academics/departments" },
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
    icon: UserRoundCheck,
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
    id: "teaching",
    label: "Faculty Planning",
    path: "/teaching/allocation",
    icon: Users,
    hasSubmenu: true,
    subItems: [
      { id: "faculty-registry", label: "Faculty Registry", path: "/faculty" },
      { id: "eligibility", label: "Eligibility", path: "/teaching/eligibility" },
      { id: "workload", label: "Workload", path: "/teaching/workload" },
      { id: "availability", label: "Availability", path: "/teaching/availability" },
      { id: "teaching-requirements", label: "Teaching Requirements", path: "/teaching/requirements" },
      { id: "auto-allocation", label: "Automatic Allocation", path: "/teaching/allocation" },
      { id: "allocation-history", label: "Allocation History", path: "/teaching/history" },
    ],
  },
  {
    id: "timetable",
    label: "Timetable Management",
    path: "/timetable",
    icon: CalendarDays,
    hasSubmenu: true,
    subItems: [
      { id: "tt-overview", label: "Overview", path: "/timetable" },
      { id: "tt-calendar", label: "Academic Calendar", path: "/timetable/calendar" },
      { id: "tt-periods", label: "Teaching Periods", path: "/timetable/periods" },
      { id: "tt-rooms", label: "Rooms & Laboratories", path: "/timetable/rooms" },
      { id: "tt-generate", label: "Generate Timetable", path: "/timetable/generate" },
      { id: "tt-editor", label: "Timetable Editor", path: "/timetable/editor" },
      { id: "tt-published", label: "Published Timetables", path: "/timetable/published" },
      { id: "tt-history", label: "History & Conflicts", path: "/timetable/history" },
    ],
  },
  {
    id: "examinations",
    label: "Examinations",
    path: "/examinations/schedules",
    icon: CalendarDays,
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
    icon: FilePenLine,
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
    path: "/moderation/queue",
    icon: ShieldCheck,
    hasSubmenu: true,
    subItems: [
      { id: "mod-overview", label: "Moderation Queue", path: "/moderation/queue" },
      { id: "mod-requests", label: "Pending Requests", path: "/moderation/pending" },
      { id: "mod-history", label: "Moderation Audit History", path: "/moderation/history" },
    ],
  },
  {
    id: "reports",
    label: "Reports & Analytics",
    path: "/reports/centre",
    icon: ChartColumn,
    hasSubmenu: true,
    subItems: [
      { id: "reports-center", label: "Report Centre", path: "/reports/centre" },
      { id: "reports-cadets", label: "Cadet-wise Performance", path: "/reports/cadet-performance" },
      { id: "reports-squadron", label: "Squadron Merit Standing", path: "/reports/squadron-merit" },
      { id: "reports-course", label: "Course Master Summary", path: "/reports/course-summary" },
      { id: "reports-torch", label: "Torch List (Directive Review)", path: "/reports/torch-list" },
    ],
  },
  {
    id: "documents",
    label: "Documents & Registers",
    path: "/documents/registers",
    icon: Files,
    hasSubmenu: true,
    subItems: [
      { id: "doc-registers", label: "Official Document Registers", path: "/documents/registers" },
      { id: "doc-tabulation", label: "Tabulation Register (TR)", path: "/documents/tabulation" },
      { id: "doc-marks", label: "Marks Register", path: "/documents/marks-register" },
      { id: "doc-transcript", label: "Cadet Academic Transcript", path: "/documents/transcript" },
    ],
  },
  {
    id: "result-keys",
    label: "Result Access Keys",
    path: "/result-keys",
    icon: KeyRound,
    anyPermissions: ["results.issue_access_code"],
  },
  {
    id: "result-audit",
    label: "Result Audit",
    path: "/result-audit",
    icon: ScrollText,
    anyPermissions: ["audit.read_results"],
  },
  {
    id: "result-settings",
    label: "Result Settings",
    path: "/result-settings",
    icon: SlidersHorizontal,
    anyPermissions: ["settings.results"],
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

/** Decorative parade silhouette anchored to the bottom of the sidebar. Local SVG: no network, no insignia. */
const SidebarArtwork: React.FC = () => (
  <svg viewBox="0 0 264 150" preserveAspectRatio="xMidYMax slice" className="w-full h-full block" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="nda-glow" cx="50%" cy="100%" r="95%">
        <stop offset="0%" stopColor="#FF7A33" stopOpacity="1" />
        <stop offset="30%" stopColor="#D23F25" stopOpacity="0.85" />
        <stop offset="65%" stopColor="#8E1E22" stopOpacity="0.4" />
        <stop offset="100%" stopColor="#390812" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="nda-ground" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#4A0E16" />
        <stop offset="100%" stopColor="#1A0306" />
      </linearGradient>
      <g id="nda-soldier">
        <circle cx="0" cy="-27" r="3.4" />
        <path d="M-4.5 -23 h9 l1.6 13 h-3.2 l-0.6 12 h-3.2 l-0.2 -9 l-0.2 9 h-3.2 l-0.6 -12 h-3.2 z" />
        <path d="M5.5 -21 L10 -34" stroke="#120204" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      </g>
    </defs>
    <rect width="264" height="150" fill="url(#nda-glow)" />
    <path d="M0 122 Q40 112 90 118 T180 114 T264 116 V150 H0 Z" fill="#5B1218" opacity="0.7" />
    <path d="M0 132 Q70 122 130 130 T264 126 V150 H0 Z" fill="url(#nda-ground)" />
    <g fill="#2A070B" opacity="0.85">
      <use href="#nda-soldier" transform="translate(40 128) scale(1.05)" />
      <use href="#nda-soldier" transform="translate(222 127) scale(1.05)" />
    </g>
    <g fill="#120204">
      <use href="#nda-soldier" transform="translate(66 144) scale(1.85)" />
      <use href="#nda-soldier" transform="translate(106 142) scale(1.85)" />
      <use href="#nda-soldier" transform="translate(148 143) scale(1.85)" />
      <use href="#nda-soldier" transform="translate(190 144) scale(1.85)" />
      <path d="M106 80 V50" stroke="#120204" strokeWidth="1.8" />
      <path d="M106 50 q13 -3 19 3 q-6 4 -19 3 z" fill="#E04A2F" />
    </g>
  </svg>
);

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  isMobileOpen = false,
  onCloseMobile,
  academicYears: academicYearsProp,
  selectedYear: selectedYearProp,
  onSelectYear,
}) => {
  const location = useLocation();
  const { user, permissions } = useAuth();
  const isCadet = user?.roles?.includes("CADET");
  const roles = user?.roles ?? [];
  /* The primary workspace decides which module groups exist at all (hidden = not part of that portal, even if a permission would allow it). */
  const workspace: "SUPER_ADMIN" | "INSTRUCTOR_ADMIN" | "RESULT_ADMIN" | null = roles.includes("SUPER_ADMIN") ? "SUPER_ADMIN" : roles.includes("INSTRUCTOR_ADMIN") ? "INSTRUCTOR_ADMIN" : roles.includes("RESULT_ADMIN") ? "RESULT_ADMIN" : null;
  const WORKSPACE_ITEMS: Record<"INSTRUCTOR_ADMIN" | "RESULT_ADMIN", string[]> = {
    INSTRUCTOR_ADMIN: ["dashboard", "cadets", "academics", "faculty", "teaching", "timetable", "reports"],
    RESULT_ADMIN: ["dashboard", "examinations", "marks", "results", "moderation", "result-keys", "reports", "documents", "result-audit", "result-settings"],
  };
  const WORKSPACE_LABELS: Record<string, Record<string, string>> = {
    INSTRUCTOR_ADMIN: { reports: "Academic Reports" },
    RESULT_ADMIN: { reports: "Result Reports" },
  };
  const landing = resolveLandingRoute(roles);
  /* Entries whose route already demands a permission are hidden from people who lack it (the route would refuse them anyway). */
  const NAV_ANY_PERMISSIONS: Record<string, string[]> = {
    cadets: ["cadet.read"],
    academics: ["academic.read"],
    faculty: ["faculty.read"],
    teaching: ["teaching.eligibility", "teaching.workload", "teaching.availability", "teaching.requirements", "teaching.allocate"],
    timetable: ["teaching.view"],
    examinations: ["examination.read"],
    marks: ["marks.read"],
    results: ["results.review", "results.compile", "grading.read"],
    moderation: ["results.review", "results.moderate"],
    reports: ["reports.view", "reports.academic"],
    documents: ["documents.generate"],
    "result-keys": ["results.issue_access_code"],
    "result-audit": ["audit.read_results"],
    "result-settings": ["settings.results"],
    admin: ["users.read", "roles.manage", "sessions.manage", "audit.read", "backups.read", "settings.manage", "integrations.manage"],
  };
  /* Individual entries that need a specific permission: hidden when it is missing (the backend enforces the same rule). */
  const SUB_ANY_PERMISSIONS: Record<string, string[]> = {
    "add-cadet": ["cadet.create"],
    "bulk-upload": ["cadet.import"],
    "portal-access": ["cadet.portal_manage"],
    "eligibility": ["teaching.eligibility"], "workload": ["teaching.workload"], "availability": ["teaching.availability"], "teaching-requirements": ["teaching.requirements"], "auto-allocation": ["teaching.allocate"], "allocation-history": ["teaching.allocate"], "faculty-registry": ["faculty.read"],
    "tt-calendar": ["teaching.calendar"], "tt-periods": ["teaching.calendar"], "tt-rooms": ["teaching.rooms"], "tt-generate": ["teaching.timetable_generate"], "tt-editor": ["teaching.timetable_edit"],
    "accounts": ["users.read"],
    "reports-cadets": ["reports.view"], "reports-squadron": ["reports.view"], "reports-course": ["reports.view"], "reports-torch": ["reports.view"],
  };
  const visibleSubs = (i: NavItem) => (i.subItems ?? []).filter((s) => !SUB_ANY_PERMISSIONS[s.id] || SUB_ANY_PERMISSIONS[s.id]!.some((p) => permissions.includes(p)));
  const navItems = isCadet
    ? cadetNavItems
    : standardNavItems
        .filter((i) => workspace === null ? !i.id.startsWith("result-") : workspace === "SUPER_ADMIN" ? !["result-audit", "result-settings"].includes(i.id) : WORKSPACE_ITEMS[workspace].includes(i.id))
        .filter((i) => !NAV_ANY_PERMISSIONS[i.id] || NAV_ANY_PERMISSIONS[i.id]!.some((p) => permissions.includes(p)))
        .map((i) => (i.subItems ? { ...i, subItems: visibleSubs(i) } : i))
        .map((i) => ({ ...i, label: (workspace && WORKSPACE_LABELS[workspace]?.[i.id]) || i.label, path: i.id === "dashboard" ? landing : i.path }));

  /* Academic years come from the real master; none are invented. The choice is remembered, and is informational:
     pages scope their own data with their own filters. */
  const [loadedYears, setLoadedYears] = useState<{ id: string; label: string; isCurrent: boolean }[]>([]);
  const [yearsFailed, setYearsFailed] = useState(false);
  useEffect(() => {
    if (academicYearsProp) return;
    fetchAcademicYears().then((y) => { setLoadedYears(y); setYearsFailed(false); }).catch(() => { setLoadedYears([]); setYearsFailed(true); });
  }, [academicYearsProp]);
  const academicYears = academicYearsProp ?? loadedYears;
  const [pickedYear, setPickedYear] = useState<string | null>(() => localStorage.getItem("nda_academic_year"));
  const selectedYear = selectedYearProp ?? (academicYears.some((y) => y.id === pickedYear) ? pickedYear! : academicYears.find((y) => y.isCurrent)?.id ?? academicYears[0]?.id);
  const currentYearObj = academicYears.find((y) => y.id === selectedYear);
  const [yearOpen, setYearOpen] = useState(false);
  const yearRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!yearOpen) return;
    const down = (e: MouseEvent) => { if (!yearRef.current?.contains(e.target as Node)) setYearOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setYearOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [yearOpen]);

  /* Route matching. Bare module roots and legacy query-param URLs resolve to their canonical route so exactly one sub-item is gold. */
  const ROOT_DEFAULT: Record<string, string> = {
    "/marks": "/marks/entry",
    "/examinations": "/examinations/schedules",
    "/academics": "/academics/subjects",
    "/results": "/results",
    "/moderation": "/moderation/queue",
    "/reports": "/reports/centre",
    "/documents": "/documents/registers",
  };
  const LEGACY_FULL_ALIASES: Record<string, string> = {
    "/moderation?tab=pending": "/moderation/pending",
    "/moderation?tab=history": "/moderation/history",
    "/reports?type=CADET_PERFORMANCE": "/reports/cadet-performance",
    "/reports?type=SQUADRON_MERIT": "/reports/squadron-merit",
    "/reports?type=COURSE_SUMMARY": "/reports/course-summary",
    "/reports?type=TORCH_LIST": "/reports/torch-list",
    "/documents?filter=TABULATION_REGISTER": "/documents/tabulation",
    "/documents?filter=MARKS_REGISTER": "/documents/marks-register",
    "/documents?filter=TRANSCRIPT": "/documents/transcript",
  };
  const full = LEGACY_FULL_ALIASES[location.pathname + location.search] ?? (location.pathname + location.search);
  const pathname = LEGACY_FULL_ALIASES[location.pathname + location.search] ?? (ROOT_DEFAULT[location.pathname] ?? location.pathname);
  const activeSub = (item: NavItem): string | null => {
    const subs = item.subItems ?? [];
    const exact = subs.find((s) => s.path === full);
    if (exact) return exact.id;
    const byPath = subs.find((s) => !s.path.includes("?") && s.path === pathname);
    return byPath?.id ?? null;
  };
  const base = (p: string) => `/${p.split("/")[1] ?? ""}`;
  const isParentActive = (item: NavItem) =>
    item.id === "dashboard" ? location.pathname === "/" || location.pathname.startsWith("/dashboard")
      : location.pathname.startsWith(base(item.path));

  const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(navItems.map((i) => [i.id, isParentActive(i) && !!i.hasSubmenu])));
  useEffect(() => {
    setOpen((p) => { const n = { ...p }; for (const i of navItems) if (i.hasSubmenu && isParentActive(i)) n[i.id] = true; return n; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  return (
    <>
      {isMobileOpen && <div className="fixed inset-0 top-[var(--nda-topbar-h)] bg-black/60 z-30 md:hidden backdrop-blur-sm" onClick={onCloseMobile} aria-hidden="true" />}

      <aside
        aria-label="Primary navigation"
        style={{ background: "var(--nda-sidebar-bg)" }}
        className={`fixed left-0 top-[var(--nda-topbar-h)] bottom-0 z-30 flex flex-col text-[#F8F1E7] select-none border-r border-[#D4AF37]/15 transition-[transform,width] duration-200
          ${isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
          ${isCollapsed ? "md:w-[var(--nda-sidebar-w-collapsed)]" : "md:w-[var(--nda-sidebar-w)]"} w-[var(--nda-sidebar-w)]`}
      >
        <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden nda-scroll px-2.5 pt-3 pb-2 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const parentActive = isParentActive(item);
            const isOpen = !!open[item.id] && !isCollapsed;
            const sub = activeSub(item);
            return (
              <div key={item.id}>
                <div className={`flex items-center rounded-xl transition-colors ${parentActive ? "bg-gradient-to-r from-[#81182E] to-[#6D1025] shadow-[inset_0_0_0_1px_rgba(212,175,55,0.10),0_2px_8px_rgba(0,0,0,0.25)]" : "hover:bg-white/[0.06]"}`}>
                  <Link
                    to={item.path}
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => { if (item.hasSubmenu) setOpen((p) => ({ ...p, [item.id]: true })); if (window.innerWidth < 768 && !item.hasSubmenu) onCloseMobile?.(); }}
                    aria-current={parentActive && !item.hasSubmenu ? "page" : undefined}
                    className={`flex-1 min-w-0 flex items-center gap-3 h-[40px] rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48] ${isCollapsed ? "justify-center" : "pl-3"}`}
                  >
                    <Icon className={`w-[19px] h-[19px] shrink-0 ${parentActive ? "text-[#F0BE48]" : "text-[#E8D6C4]"}`} strokeWidth={1.7} />
                    {!isCollapsed && <span className={`truncate text-[14.5px] ${parentActive ? "font-semibold text-white" : "text-[#F3E8DA]"}`}>{item.label}</span>}
                  </Link>
                  {!isCollapsed && item.hasSubmenu && (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? "Collapse" : "Expand"} ${item.label}`}
                      onClick={() => setOpen((p) => ({ ...p, [item.id]: !p[item.id] }))}
                      className="h-10 w-9 flex items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48]"
                    >
                      <ChevronRight className={`w-4 h-4 transition-transform duration-200 ${parentActive ? "text-[#F0BE48]" : "text-[#D8B9B6]"} ${isOpen ? "rotate-90" : ""}`} />
                    </button>
                  )}
                </div>

                {!isCollapsed && item.hasSubmenu && item.subItems && (
                  <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`} aria-hidden={!isOpen}>
                    <div className="overflow-hidden">
                      <ul className="ml-[27px] mt-1 mb-1.5 pl-2.5 border-l border-[#E6C9B8]/25 space-y-0.5">
                        {item.subItems.map((s) => {
                          const on = sub === s.id;
                          return (
                            <li key={s.id}>
                              <Link
                                to={s.path}
                                tabIndex={isOpen ? 0 : -1}
                                aria-current={on ? "page" : undefined}
                                onClick={() => { if (window.innerWidth < 768) onCloseMobile?.(); }}
                                className={`flex items-center gap-3 h-9 px-3 rounded-lg text-[13.5px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48] ${on ? "font-semibold text-[#3D0D19] bg-gradient-to-r from-[#F9D975] to-[#E9AB35] shadow-[0_2px_8px_rgba(233,171,53,0.35)]" : "text-[#F0E3D6] hover:bg-white/[0.07]"}`}
                              >
                                <span className={`w-[7px] h-[7px] rounded-full shrink-0 ${on ? "bg-[#4A0E1A]" : "bg-[#E8D6C4]/80"}`} />
                                <span className="truncate">{s.label}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Academic year */}
        <div className="px-2.5 pb-2 pt-1 shrink-0 relative" ref={yearRef}>
          {!isCollapsed ? (
            <>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={yearOpen}
                onClick={() => setYearOpen((o) => !o)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl bg-[#420B17]/80 border border-[#D4AF37]/45 hover:border-[#F0BE48]/80 transition-colors text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48]"
              >
                <CalendarDays className="w-6 h-6 text-[#F0BE48] shrink-0" strokeWidth={1.6} />
                <span className="flex-1 min-w-0 leading-tight">
                  <span className="block text-[11.5px] font-semibold text-[#E9B93C]">Academic Year</span>
                  <span className="block text-[16px] font-semibold text-[#F8F1E7] truncate">{currentYearObj?.label ?? (yearsFailed ? "Unavailable" : "—")}</span>
                </span>
                <ChevronDown className={`w-4 h-4 text-[#F0BE48] transition-transform ${yearOpen ? "rotate-180" : ""}`} />
              </button>
              {yearOpen && (
                <ul role="listbox" aria-label="Academic year" className="absolute bottom-full left-2.5 right-2.5 mb-1.5 max-h-56 overflow-y-auto nda-scroll rounded-xl bg-[#2F0710] border border-[#D4AF37]/40 shadow-2xl py-1 z-50">
                  {academicYears.length === 0 && (
                    <li className="px-3 py-2 text-xs text-[#D8B9B6] space-y-1">
                      <span className="block">{yearsFailed ? "Could not load academic years" : "No academic years defined"}</span>
                      {!yearsFailed && (
                        <Link
                          to="/academics/years"
                          onClick={() => setYearOpen(false)}
                          className="inline-block text-[#F0BE48] hover:underline font-semibold"
                        >
                          + Configure Academic Year →
                        </Link>
                      )}
                    </li>
                  )}
                  {academicYears.map((y) => (
                    <li key={y.id} role="option" aria-selected={y.id === selectedYear}>
                      <button type="button" className={`w-full flex items-center justify-between px-3 py-1.5 text-[13px] text-left ${y.id === selectedYear ? "bg-[#81182E] text-white" : "text-[#E8D6C4] hover:bg-white/10"}`}
                        onClick={() => { localStorage.setItem("nda_academic_year", y.id); setPickedYear(y.id); onSelectYear?.(y.id); setYearOpen(false); }}>
                        <span>{y.label}</span>{y.isCurrent && <span className="text-[10px] uppercase tracking-wider text-[#F0BE48]">Current</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <div className="flex justify-center py-1" title={`Academic Year: ${currentYearObj?.label ?? "—"}`}><CalendarDays className="w-5 h-5 text-[#F0BE48]" strokeWidth={1.6} /></div>
          )}
        </div>

        {/* Artwork: purely decorative, hidden on short viewports so navigation always keeps the room */}
        {!isCollapsed && <div className="hidden [@media(min-height:800px)]:block shrink-0 h-[110px] [@media(min-height:880px)]:h-[150px] overflow-hidden pointer-events-none" aria-hidden="true"><SidebarArtwork /></div>}
      </aside>
    </>
  );
};
