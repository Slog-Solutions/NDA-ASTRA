import React, { useState } from "react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { ReportsHeaderBanner } from "../components/ReportsHeaderBanner";
import { ReportsKpiGrid } from "../components/ReportsKpiGrid";
import { ReportFilterBar } from "../components/ReportFilterBar";
import { ReportViewer } from "../components/ReportViewer";
import { useReports } from "../hooks/useReports";

export const ReportsAnalyticsPage: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const {
    reports,
    stats,
    setSelectedReportId,
    runs,
    selectedRunId,
    setSelectedRunId,
    threshold,
    setThreshold,
    previewData,
    previewLoading,
    previewError,
    filters,
    handleFilterChange,
    handleExport,
    activeReport,
    toastMessage,
  } = useReports();

  const handleToggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EDE1] dark:bg-[#140D0C] flex flex-col font-sans transition-colors duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* Global Sidebar */}
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Workspace Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ml-0 ${sidebarCollapsed ? "md:ml-[var(--nda-sidebar-w-collapsed)]" : "md:ml-[var(--nda-sidebar-w)]"
          }`}
      >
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

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1780px] w-full mx-auto">
          <ReportsHeaderBanner />

          <ReportsKpiGrid stats={stats} />

          <ReportFilterBar filters={filters} onFilterChange={handleFilterChange} />

          <ReportViewer
            reports={reports}
            selectedReport={activeReport}
            onSelectReport={setSelectedReportId}
            onExport={handleExport}
            runs={runs}
            selectedRunId={selectedRunId}
            onSelectRunId={setSelectedRunId}
            threshold={threshold}
            onThresholdChange={setThreshold}
            previewData={previewData}
            previewLoading={previewLoading}
            previewError={previewError}
          />

          {/* Institutional Developer Attribution Footer */}
          <footer
            className="mt-8 py-4 flex items-center justify-center select-none"
            aria-label="Application Credits"
          >
            <div className="flex items-center justify-center w-full max-w-xl">
              <div
                className="flex-1 h-px bg-gradient-to-r from-transparent via-[#C5A059]/40 to-[#C5A059]/85 max-w-[50px] sm:max-w-[150px]"
                aria-hidden="true"
              />
              <span className="font-serif italic text-[#7C6E65] dark:text-[#D4AF37] text-xs px-4 tracking-wider whitespace-nowrap">
                Developed by SLOG Solutions Pvt. Ltd.
              </span>
              <div
                className="flex-1 h-px bg-gradient-to-l from-transparent via-[#C5A059]/40 to-[#C5A059]/85 max-w-[50px] sm:max-w-[150px]"
                aria-hidden="true"
              />
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default ReportsAnalyticsPage;

