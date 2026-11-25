import React, { useState } from "react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { MarksHeaderBanner } from "../components/MarksHeaderBanner";
import { MarksKpiGrid } from "../components/MarksKpiGrid";
import { MarksNavTabs } from "../components/MarksNavTabs";

// Sub-modules views
import { MarksEntryView } from "../components/views/MarksEntryView";
import { EntryStatusView } from "../components/views/EntryStatusView";
import { MarksCorrectionView } from "../components/views/MarksCorrectionView";
import { MarksLockingView } from "../components/views/MarksLockingView";
import { EntryAuditHistoryView } from "../components/views/EntryAuditHistoryView";

// Modals
import { SubmitMarksModal } from "../components/SubmitMarksModal";
import { BulkMarksImportModal } from "../components/BulkMarksImportModal";
import { MarksLockModal } from "../components/MarksLockModal";
import { MarksCorrectionModal } from "../components/MarksCorrectionModal";

import { useMarksManagement } from "../hooks/useMarksManagement";
import { MarksTabType } from "../types/marks.types";

interface MarksManagementPageProps {
  initialTab?: MarksTabType;
}

export const MarksManagementPage: React.FC<MarksManagementPageProps> = ({
  initialTab = "entry",
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const {
    activeTab,
    setActiveTab,
    stats,
    filters,
    handleFilterChange,
    assessment,
    cadetRows,
    paginatedRows,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalCadets,
    enteredCount,
    absentCount,
    atcCount,
    completedCount,
    progressPercent,
    isSaving,
    isSubmitting,
    handleUpdateMark,
    handleSaveDraft,
    handleConfirmSubmit,
    handleCreateLock,
    handleUnlock,
    handleRequestCorrection,
    statusItems,
    corrections,
    locks,
    auditEvents,
    isSubmitModalOpen,
    setIsSubmitModalOpen,
    isImportModalOpen,
    setIsImportModalOpen,
    isLockModalOpen,
    setIsLockModalOpen,
    isCorrectionModalOpen,
    setIsCorrectionModalOpen,
    selectedCorrectionCadet,
    setSelectedCorrectionCadet,
    toastMessage,
    showToast,
    refresh,
  } = useMarksManagement(initialTab);

  const handleToggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleDownloadTemplate = () => {
    const csvContent =
      "data:text/csv;charset=utf-8," +
      ["S.No.,Academy No.,Cadet Name,Marks (0-100)", "1,NDA/154/001,Cdt. Arjun Singh,", "2,NDA/154/002,Cdt. Vihaan Sharma,"].join(
        "\n"
      );
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `NDA_Marks_Template_${assessment.subjectCode}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Evaluation template downloaded.");
  };

  const handleExportMarks = () => {
    const headers = ["S.No.", "Academy No.", "Cadet Name", "Marks", "Status"];
    const rows = cadetRows.map((r) => [
      r.serialNo,
      r.academyNo,
      `"${r.cadetName}"`,
      r.displayMarks,
      r.status,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `NDA_Marks_${assessment.subjectCode}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Marks records exported successfully.");
  };

  return (
    <div className="min-h-screen bg-[#F5EDE1] dark:bg-[#140D0C] flex flex-col font-sans transition-colors duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* Global Left Maroon Sidebar */}
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Workspace Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[280px]"
        }`}
      >
        {/* Ivory Top Navigation */}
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
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1780px] w-full mx-auto">
          {/* Maroon Academy Header Banner */}
          <MarksHeaderBanner />

          {/* Four Academic KPI Metric Cards */}
          <MarksKpiGrid
            stats={stats}
            onSelectMetric={(id) => {
              if (id === "pending") setActiveTab("entry");
              else if (id === "in_progress") setActiveTab("entry");
              else if (id === "submitted") setActiveTab("status");
              else if (id === "locked") setActiveTab("locks");
            }}
          />

          {/* Horizontal Marks Navigation Tabs */}
          <MarksNavTabs
            activeTab={activeTab}
            onTabChange={(tab) => setActiveTab(tab)}
          />

          {/* Module Content Area */}
          {activeTab === "entry" && (
            <MarksEntryView
              filters={filters}
              onFilterChange={handleFilterChange}
              rows={paginatedRows}
              totalCadets={totalCadets}
              currentPage={currentPage}
              pageSize={pageSize}
              searchQuery={searchQuery}
              assessment={assessment}
              completedCount={completedCount}
              progressPercent={progressPercent}
              isSaving={isSaving}
              isSubmitting={isSubmitting}
              onPageChange={setCurrentPage}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setCurrentPage(1);
              }}
              onSearchChange={setSearchQuery}
              onUpdateMark={handleUpdateMark}
              onDownloadTemplate={handleDownloadTemplate}
              onBulkUpload={() => setIsImportModalOpen(true)}
              onExportMarks={handleExportMarks}
              onSaveDraft={handleSaveDraft}
              onSubmitMarks={() => setIsSubmitModalOpen(true)}
              onLockMarks={() => setIsLockModalOpen(true)}
            />
          )}

          {activeTab === "status" && (
            <EntryStatusView statusItems={statusItems} />
          )}

          {activeTab === "corrections" && (
            <MarksCorrectionView
              corrections={corrections}
              onRequestCorrection={() => {
                if (cadetRows.length > 0) {
                  setSelectedCorrectionCadet(cadetRows[0] ?? null);
                  setIsCorrectionModalOpen(true);
                } else {
                  showToast("No cadets loaded to amend.");
                }
              }}
            />
          )}

          {activeTab === "locks" && (
            <MarksLockingView
              locks={locks}
              onOpenCreateLock={() => setIsLockModalOpen(true)}
              onUnlock={handleUnlock}
            />
          )}

          {activeTab === "audit" && (
            <EntryAuditHistoryView auditEvents={auditEvents} />
          )}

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

      {/* Submission Review Modal */}
      <SubmitMarksModal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        onConfirm={handleConfirmSubmit}
        assessment={assessment}
        totalCadets={totalCadets}
        enteredCount={enteredCount}
        absentCount={absentCount}
        atcCount={atcCount}
        isSubmitting={isSubmitting}
      />

      {/* Bulk Marks Import Modal */}
      <BulkMarksImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        maxMarks={assessment.maxMarks}
        onSuccess={(count) => {
          showToast(`Successfully imported marks for ${count} cadets.`);
          refresh();
        }}
      />

      {/* Marks Lockout Modal */}
      <MarksLockModal
        isOpen={isLockModalOpen}
        onClose={() => setIsLockModalOpen(false)}
        onConfirm={handleCreateLock}
      />

      {/* Marks Correction Modal */}
      <MarksCorrectionModal
        isOpen={isCorrectionModalOpen}
        onClose={() => {
          setIsCorrectionModalOpen(false);
          setSelectedCorrectionCadet(null);
        }}
        cadet={selectedCorrectionCadet}
        maxMarks={assessment.maxMarks}
        onConfirm={handleRequestCorrection}
      />
    </div>
  );
};

export default MarksManagementPage;
