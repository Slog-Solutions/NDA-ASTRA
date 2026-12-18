import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Award,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  History,
  Home,
  LogOut,
  Menu,
  Moon,
  Sun,
  User,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";

export const CADET_SECTIONS = [
  { id: "home", label: "Dashboard", path: "/cadet-portal", icon: Home },
  { id: "profile", label: "My Profile", path: "/cadet-portal/profile", icon: User },
  { id: "subjects", label: "My Subjects", path: "/cadet-portal/subjects", icon: BookOpen },
  { id: "timetable", label: "My Timetable", path: "/cadet-portal/timetable", icon: CalendarClock },
  { id: "schedule", label: "Examination Schedule", path: "/cadet-portal/schedule", icon: CalendarDays },
  { id: "results", label: "My Results", path: "/cadet-portal/results", icon: Award },
  { id: "history", label: "Result History", path: "/cadet-portal/history", icon: History },
] as const;

export type CadetSectionId = (typeof CADET_SECTIONS)[number]["id"];

const CadetSidebarArtwork: React.FC = () => (
  <svg viewBox="0 0 260 140" className="w-full h-full opacity-90 select-none pointer-events-none" aria-hidden="true">
    <defs>
      <linearGradient id="cadetSunsetGlow" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.16" />
        <stop offset="50%" stopColor="#891C32" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#350912" stopOpacity="0.96" />
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="260" height="140" fill="url(#cadetSunsetGlow)" />
    <path d="M0 100 Q 45 78 90 92 T 180 86 T 260 95 L 260 140 L 0 140 Z" fill="#2A070F" opacity="0.7" />
    <g fill="#1F0409">
      <line x1="130" y1="36" x2="130" y2="95" stroke="#1F0409" strokeWidth="2.5" />
      <path d="M131 38 L156 44 L131 51 Z" fill="#D4AF37" opacity="0.8" />
      <circle cx="95" cy="70" r="6" />
      <path d="M87 77 L103 77 L101 112 L89 112 Z" />
      <line x1="104" y1="54" x2="104" y2="108" stroke="#1F0409" strokeWidth="2" />
      <circle cx="130" cy="64" r="6.5" />
      <path d="M121 71 L139 71 L137 112 L123 112 Z" />
      <circle cx="165" cy="70" r="6" />
      <path d="M157 77 L173 77 L171 112 L159 112 Z" />
      <line x1="174" y1="54" x2="174" y2="108" stroke="#1F0409" strokeWidth="2" />
    </g>
    <path d="M0 112 L 260 106 L 260 140 L 0 140 Z" fill="#180307" />
  </svg>
);

interface CadetPortalShellProps {
  activeSection: CadetSectionId;
  cadetName?: string;
  academyNumber?: string;
  courseLabel?: string | null;
  children: React.ReactNode;
}

export const CadetPortalShell: React.FC<CadetPortalShellProps> = ({
  activeSection,
  cadetName,
  academyNumber,
  courseLabel,
  children,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("nda_sidebar_collapsed") === "true");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = localStorage.getItem("nda_theme") === "dark";
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("nda_sidebar_collapsed", String(next));
      return next;
    });
  };

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("nda_theme", next ? "dark" : "light");
  };

  const handleSignOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const displayName = cadetName || user?.displayName || user?.username || "Cadet";
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "C";
  const activeMeta = CADET_SECTIONS.find((s) => s.id === activeSection) ?? CADET_SECTIONS[0];

  return (
    <div className="h-screen overflow-hidden bg-[#F6F1EA] dark:bg-[#16100E] text-[#231A17] dark:text-[#F5EDE1] flex selection:bg-[#7A1526] selection:text-white">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 top-[var(--nda-topbar-h)] bg-black/60 z-30 md:hidden backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Maroon Institutional Cadet Sidebar */}
      <aside
        aria-label="Cadet portal navigation"
        style={{ background: "var(--nda-sidebar-bg)" }}
        className={`fixed left-0 top-[var(--nda-topbar-h)] bottom-0 z-30 flex flex-col text-[#F8F1E7] select-none border-r border-[#D4AF37]/15 transition-[transform,width] duration-200
          ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
          ${collapsed ? "md:w-[var(--nda-sidebar-w-collapsed)]" : "md:w-[var(--nda-sidebar-w)]"} w-[var(--nda-sidebar-w)]`}
      >
        <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden nda-scroll px-2.5 pt-3 pb-2 space-y-1">
          {!collapsed && (
            <div className="px-3 pb-2 mb-1 border-b border-[#D4AF37]/15">
              <p className="text-[10.5px] uppercase tracking-[0.14em] font-semibold text-[#E9B93C]/90">
                Cadet Self-Service
              </p>
            </div>
          )}
          {CADET_SECTIONS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <Link
                key={item.id}
                to={item.path}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (window.innerWidth < 768) setMobileOpen(false);
                }}
                className={`flex items-center gap-3 h-[40px] rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48] ${
                  collapsed ? "justify-center" : "px-3"
                } ${
                  active
                    ? "bg-gradient-to-r from-[#81182E] to-[#6D1025] shadow-[inset_0_0_0_1px_rgba(212,175,55,0.14),0_2px_8px_rgba(0,0,0,0.25)] text-white font-semibold"
                    : "text-[#F3E8DA] hover:bg-white/[0.07]"
                }`}
              >
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 ${active ? "text-[#F0BE48]" : "text-[#E8D6C4]"}`}
                  strokeWidth={1.7}
                />
                {!collapsed && <span className="truncate text-[14px]">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Cadet Context & Sign Out */}
        <div className="shrink-0 px-2.5 pt-2 pb-2 border-t border-[#D4AF37]/15 space-y-1.5">
          {!collapsed && (
            <div className="px-3 py-2 rounded-xl bg-[#420B17]/80 border border-[#D4AF37]/30">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#E9B93C]">
                Authenticated Cadet
              </p>
              <p className="text-[13px] font-semibold text-[#F8F1E7] truncate mt-0.5">{displayName}</p>
              <p className="text-[11px] font-mono text-[#D8B9B6] truncate">
                {academyNumber ? `Acad. No. ${academyNumber}` : "Academy Cadet"}
                {courseLabel ? ` · ${courseLabel}` : ""}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title={collapsed ? "Sign Out" : undefined}
            className={`w-full flex items-center gap-3 h-[38px] rounded-xl text-[#F3E8DA] hover:bg-white/[0.08] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48] ${
              collapsed ? "justify-center" : "px-3"
            }`}
          >
            <LogOut className="w-[18px] h-[18px] shrink-0 text-[#E8D6C4]" strokeWidth={1.7} />
            {!collapsed && <span className="text-[13.5px]">Sign Out</span>}
          </button>
        </div>

        {!collapsed && (
          <div
            className="hidden [@media(min-height:820px)]:block shrink-0 h-[110px] [@media(min-height:900px)]:h-[140px] overflow-hidden pointer-events-none"
            aria-hidden="true"
          >
            <CadetSidebarArtwork />
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 min-w-0 h-screen overflow-y-auto overflow-x-hidden flex flex-col transition-[margin] duration-200 ml-0 ${
          collapsed ? "md:ml-[var(--nda-sidebar-w-collapsed)]" : "md:ml-[var(--nda-sidebar-w)]"
        }`}
      >
        {/* Fixed Top Header matching Admin TopNav */}
        <header
          className="fixed top-0 inset-x-0 z-40 h-[var(--nda-topbar-h)] px-3 sm:px-5 flex items-center justify-between gap-3 select-none border-b border-[#D4AF37]/25 shadow-[0_2px_10px_rgba(20,3,8,0.35)]"
          style={{ background: "var(--nda-header-bg)" }}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => (window.innerWidth < 768 ? setMobileOpen(!mobileOpen) : toggleCollapsed())}
              className="p-2 rounded-lg text-[#F0E3D0] hover:bg-white/10 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48]"
              aria-label="Toggle Navigation Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/cadet-portal" className="flex items-center gap-2.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48] rounded-lg">
              <img
                src="/assets/nda-crest.png"
                alt="NDA Crest"
                className="h-10 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
              />
              <div className="leading-tight">
                <p className="font-serif font-bold text-[20px] sm:text-[21px] tracking-wide text-[#E9C25A]">
                  NDA ASTRA
                </p>
                <p className="hidden md:block text-[10.5px] text-[#F3E7D6] whitespace-nowrap">
                  NDA Examination &amp; Result Management System
                </p>
              </div>
            </Link>

            <div
              className="hidden xl:block h-9 w-px bg-gradient-to-b from-transparent via-[#D4AF37]/50 to-transparent shrink-0 mx-1"
              aria-hidden="true"
            />
            <div className="hidden xl:block leading-tight shrink-0">
              <p className="font-serif font-semibold text-[15.5px] text-[#F8F1E7] whitespace-nowrap">
                National Defence Academy
              </p>
              <p className="text-[11.5px] text-[#D8B9B6]">Khadakwasla, Pune</p>
            </div>
          </div>

          {/* Right: Cadet Portal Badge, Theme Toggle, Profile Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-[#6D1025]/70 border border-[#D4AF37]/35 text-[11px] font-semibold tracking-wide text-[#F0BE48]">
              Cadet Portal
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              title={dark ? "Switch to Light Theme" : "Switch to Dark Theme"}
              className="p-2 rounded-full text-[#F0E3D0] hover:text-[#E9C25A] hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48]"
              aria-label="Toggle Theme"
            >
              {dark ? (
                <Moon className="w-[19px] h-[19px] text-[#E9C25A]" />
              ) : (
                <Sun className="w-[19px] h-[19px] text-[#E9C25A]" />
              )}
            </button>

            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setShowProfileMenu((v) => !v)}
                aria-expanded={showProfileMenu}
                aria-haspopup="menu"
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-full bg-[#6D1025]/60 hover:bg-[#81182E]/80 border border-[#D4AF37]/35 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BE48]"
              >
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#F0BE48] to-[#C59326] text-[#3D0D19] font-serif font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
                  {initials}
                </span>
                <span className="hidden sm:block text-left leading-tight max-w-[150px]">
                  <span className="block text-[12.5px] font-semibold text-[#F8F1E7] truncate">
                    {displayName}
                  </span>
                  <span className="block text-[10.5px] font-mono text-[#E9C25A] truncate">
                    {academyNumber ? `Acad. No. ${academyNumber}` : "Cadet"}
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#E8D9C2] hidden sm:block" />
              </button>

              {showProfileMenu && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-60 rounded-xl bg-white dark:bg-[#231A17] border border-[#DDD3C7] dark:border-[#4A3B33] shadow-xl py-1.5 z-50 text-[#231A17] dark:text-[#F5EDE1]"
                >
                  <div className="px-3.5 py-2 border-b border-[#F0E9DF] dark:border-[#332622]">
                    <p className="text-xs font-semibold truncate">{displayName}</p>
                    <p className="text-[11px] font-mono text-[#7A6451] dark:text-[#C5B3A3] mt-0.5">
                      Academy No.: {academyNumber ?? "—"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate("/cadet-portal/profile");
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs hover:bg-[#F9F5EF] dark:hover:bg-[#2E221E] transition-colors text-left"
                  >
                    <User className="w-3.5 h-3.5 text-[#7A1526] dark:text-[#E9C25A]" />
                    <span>My Profile</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      toggleTheme();
                      setShowProfileMenu(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs hover:bg-[#F9F5EF] dark:hover:bg-[#2E221E] transition-colors text-left"
                  >
                    {dark ? (
                      <Sun className="w-3.5 h-3.5 text-[#D4AF37]" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-[#8A7C72]" />
                    )}
                    <span>{dark ? "Switch to Light Theme" : "Switch to Dark Theme"}</span>
                  </button>
                  <div className="border-t border-[#F0E9DF] dark:border-[#332622] mt-1 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleSignOut()}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#89001D] dark:text-[#FF7A8E] hover:bg-[#FDF2F4] dark:hover:bg-[#3B151C] transition-colors font-semibold text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Fixed Topbar Spacer */}
        <div className="shrink-0 h-[var(--nda-topbar-h)]" aria-hidden="true" />

        {/* Main Workspace */}
        <main className="flex-1 w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-7 py-4 flex flex-col gap-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-[#6B5B51] dark:text-[#B8A99A]">
            <Link to="/cadet-portal" className="hover:text-[#7A1526] dark:hover:text-[#E9C25A] inline-flex items-center gap-1">
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cadet Portal</span>
            </Link>
            {activeSection !== "home" && (
              <>
                <ChevronRight className="w-3 h-3" aria-hidden="true" />
                <span className="font-semibold text-[#231A17] dark:text-[#F5EDE1]" aria-current="page">
                  {activeMeta.label}
                </span>
              </>
            )}
          </nav>

          {children}
        </main>

        {/* Institutional Footer */}
        <footer className="shrink-0 px-4 sm:px-7 py-3 bg-[#FAF6EE] dark:bg-[#1E1614] border-t border-[#E8DDCE] dark:border-[#3A2C26] flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-[#6B5B51] dark:text-[#B8A99A]">
          <span>
            <strong className="text-[#50131E] dark:text-[#E9C25A]">NDA ASTRA</strong> &nbsp;|&nbsp; National Defence Academy, Khadakwasla, Pune
          </span>
          <span className="font-serif italic">Developed by SLOG Solutions Pvt. Ltd.</span>
        </footer>
      </div>
    </div>
  );
};
