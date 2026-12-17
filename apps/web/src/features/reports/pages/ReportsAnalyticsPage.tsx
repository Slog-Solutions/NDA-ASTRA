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
    masterOptions,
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

          <ReportFilterBar filters={filters} options={masterOptions} onFilterChange={handleFilterChange} />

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

        </main>

        <footer className="shrink-0 px-4 sm:px-7 py-3 bg-[#FAF6EE] border-t border-[#E8DDCE] flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-[#6B5B51]">
          <span><strong className="text-[#50131E]">NDA ASTRA</strong> &nbsp;|&nbsp; National Defence Academy, Khadakwasla, Pune</span>
          <span className="font-serif italic">Developed by SLOG Solutions Pvt. Ltd.</span>
        </footer>
      </div>
    </div>
  );
};

export default ReportsAnalyticsPage;

