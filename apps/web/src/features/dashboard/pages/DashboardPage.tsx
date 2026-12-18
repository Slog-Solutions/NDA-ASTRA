import React, { useState, useEffect } from "react";
import { Sidebar } from "../components/Sidebar";
import { TopNav } from "../components/TopNav";
import { WelcomeBanner } from "../components/WelcomeBanner";
import { DashboardKpiGrid } from "../components/DashboardKpiGrid";
import { PerformanceOverview } from "../components/PerformanceOverview";
import { CompilationStatus } from "../components/CompilationStatus";
import { UpcomingExaminations } from "../components/UpcomingExaminations";
import { RecentActivities } from "../components/RecentActivities";
import { DashboardSkeleton } from "../components/DashboardSkeleton";
import { useDashboardOverview } from "../hooks/useDashboardOverview";
import { RoleWorkspaces } from "../components/RoleOpsPanels";
import { useAuth } from "../../../context/AuthContext";

interface DashboardPageProps {
  roleTitle?: string;
  /** Composition: super = unified overview; academic / results = that workspace only; omitted = permission-shaped (specialised roles). */
  variant?: "super" | "academic" | "results";
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ roleTitle, variant }) => {
  const { permissions } = useAuth();
  const canSeeResults = variant !== "academic" && (permissions.includes("results.review") || permissions.includes("results.compile") || permissions.includes("reports.view"));
  const canSeeExams = variant !== "academic" && permissions.includes("examination.read");
  const showKpis = variant !== "academic" && variant !== "results";
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const {
    data,
    isLoading,
    error,
    refetch,
    academicYears,
    selectedYear,
    setSelectedYear,
  } = useDashboardOverview();

  // Initialize theme from document or localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem("nda_theme");
    if (savedTheme === "dark") {
      setIsDarkMode(true);
      document.documentElement.classList.add("dark");
    } else {
      setIsDarkMode(false);
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const handleToggleTheme = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("nda_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("nda_theme", "light");
    }
  };

  return (
    <div className={`min-h-screen bg-[#F6F1EA] dark:bg-[#16100E] text-[#231A17] dark:text-[#F5EDE1] flex transition-colors selection:bg-[#89001D] selection:text-white`}>
      {/* Institutional Maroon Left Navigation Sidebar */}
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        academicYears={academicYears}
        selectedYear={selectedYear}
        onSelectYear={setSelectedYear}
      />

      {/* Main Viewport Workspace Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "md:ml-[var(--nda-sidebar-w-collapsed)]" : "md:ml-[var(--nda-sidebar-w)]"
        }`}
      >
        {/* Ivory Top Navigation Bar */}
        <TopNav
          onToggleSidebar={() => {
            if (window.innerWidth < 768) {
              setIsMobileOpen(!isMobileOpen);
            } else {
              setSidebarCollapsed(!sidebarCollapsed);
            }
          }}
          isDarkMode={isDarkMode}
          onToggleTheme={handleToggleTheme}
        />

        {/* Scrollable Main Content Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1680px] w-full mx-auto">
          {isLoading && !data ? (
            <DashboardSkeleton />
          ) : error && !data ? (
            <div className="bg-white dark:bg-[#231A18] rounded-2xl border border-red-300 dark:border-red-900 p-8 text-center space-y-3 shadow-sm">
              <h3 className="text-base font-serif font-bold text-red-700 dark:text-red-400">
                Unable to Load Dashboard Overview
              </h3>
              <p className="text-xs text-[#7C6E65] dark:text-[#A8988B] max-w-md mx-auto">
                {error}
              </p>
              <button
                type="button"
                onClick={refetch}
                className="px-4 py-2 rounded-lg bg-[#761C2C] text-white text-xs font-semibold hover:bg-[#8A2134]"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* NDA Sudan Block Welcome & Heritage Banner */}
              <WelcomeBanner />

              {/* Role workspace: derived from the user's permissions */}
              <RoleWorkspaces only={variant === "academic" ? "academic" : variant === "results" ? "results" : undefined} />

              {/* Registry KPI cards: unified/legacy overviews only (the focused workspaces carry their own figures) */}
              {showKpis && <DashboardKpiGrid kpis={data?.kpis} />}

              {/* Middle Section: Performance Overview + Result Compilation Status */}
              {canSeeResults && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
                <div className="lg:col-span-7 xl:col-span-8">
                  <PerformanceOverview runs={data?.performance} unavailableReason={data?.unavailable.performance} />
                </div>
                <div className="lg:col-span-5 xl:col-span-4 flex flex-col">
                  <CompilationStatus data={data?.compilationStatus ?? undefined} unavailableReason={data?.unavailable.compilation} />
                </div>
              </div>
              )}

              {/* Lower Section: Upcoming Examinations + Recent Activities Timeline */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
                <div className={canSeeExams ? "lg:col-span-7 xl:col-span-8" : "hidden"}>
                  <UpcomingExaminations exams={data?.upcomingExams} unavailableReason={data?.unavailable.upcoming} />
                </div>
                <div className="lg:col-span-5 xl:col-span-4">
                  <RecentActivities activities={data?.recentActivities} unavailableReason={data?.unavailable.activity} />
                </div>
              </div>

              {/* Mandatory Institutional Developer Attribution Footer */}
              <footer className="mt-8 pt-4 pb-2 border-t border-[#E8DFD5] dark:border-[#382C27] flex items-center justify-center text-center select-none">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-px bg-gradient-to-r from-transparent to-[#C5A059]" />
                  <p className="font-serif italic text-xs text-[#7A6E65] dark:text-[#A89C8F]">
                    Developed by SLOG Solutions Pvt. Ltd. &bull; National Defence Academy, Khadakwasla
                  </p>
                  <div className="w-10 h-px bg-gradient-to-l from-transparent to-[#C5A059]" />
                </div>
              </footer>
            </>
          )}
        </main>
      </div>
    </div>
  );
};
