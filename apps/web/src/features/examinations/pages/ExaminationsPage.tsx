import React, { useState } from "react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { ExaminationHeaderBanner } from "../components/ExaminationHeaderBanner";
import { ExaminationKpiGrid } from "../components/ExaminationKpiGrid";
import { ExaminationNavTabs } from "../components/ExaminationNavTabs";
import { ExaminationFilterBar } from "../components/ExaminationFilterBar";
import { ExaminationScheduleTable } from "../components/ExaminationScheduleTable";
import { ScheduleExamModal } from "../components/ScheduleExamModal";
import { ExamDetailDrawer } from "../components/ExamDetailDrawer";
import { BulkScheduleImportModal } from "../components/BulkScheduleImportModal";

// Sub-modules views
import { ExamTypesView } from "../components/views/ExamTypesView";
import { AssessmentWeightageView } from "../components/views/AssessmentWeightageView";
import { SubjectMaxMarksView } from "../components/views/SubjectMaxMarksView";
import { ExamStatusControlView } from "../components/views/ExamStatusControlView";

import { useExaminations } from "../hooks/useExaminations";
import { ExamTabType, ExamScheduleItem } from "../types/examination.types";

interface ExaminationsPageProps {
  initialTab?: ExamTabType;
}

export const ExaminationsPage: React.FC<ExaminationsPageProps> = ({
  initialTab = "schedule",
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const {
    activeTab,
    setActiveTab,
    stats,
    filters,
    schedules,
    totalSchedules,
    isLoading,
    examTypes,
    weightages,
    maxMarksList,
    statusControls,
    selectedSchedule,
    setSelectedSchedule,
    isScheduleModalOpen,
    setIsScheduleModalOpen,
    isEditModalOpen,
    setIsEditModalOpen,
    isDetailDrawerOpen,
    setIsDetailDrawerOpen,
    isImportModalOpen,
    setIsImportModalOpen,
    toastMessage,
    showToast,
    handleFilterChange,
    handleResetFilters,
    handleSaveSchedule,
    handleDeleteSchedule,
    handleUpdateStatus,
    refresh,
  } = useExaminations(initialTab);

  const handleToggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleExportCSV = () => {
    const headers = [
      "Exam Code",
      "Subject Code",
      "Subject Name",
      "Exam Type",
      "Date",
      "Day",
      "Time",
      "Duration",
      "Max Marks",
      "Status",
    ];
    const rows = schedules.map((s) => [
      s.examCode,
      s.subjectCode,
      `"${s.subjectName}"`,
      s.examType,
      s.displayDate,
      s.day,
      s.time,
      s.duration,
      s.maxMarks,
      s.status,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `NDA_Exam_Schedule_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
          <ExaminationHeaderBanner />

          {/* Four Academic KPI Metric Cards */}
          <ExaminationKpiGrid
            stats={stats}
            onSelectMetric={(id) => {
              if (id === "types") setActiveTab("types");
              else if (id === "scheduled") setActiveTab("schedule");
              else if (id === "ongoing") setActiveTab("status");
              else if (id === "completed") setActiveTab("status");
            }}
          />

          {/* Horizontal Examination Navigation Tabs */}
          <ExaminationNavTabs
            activeTab={activeTab}
            onTabChange={(tab) => setActiveTab(tab)}
          />

          {/* Module Content Area */}
          {activeTab === "schedule" && (
            <div>
              <ExaminationFilterBar
                filters={filters}
                onFilterChange={handleFilterChange}
                onScheduleClick={() => {
                  setSelectedSchedule(null);
                  setIsScheduleModalOpen(true);
                }}
                onImportClick={() => setIsImportModalOpen(true)}
                onExportClick={handleExportCSV}
              />

              <ExaminationScheduleTable
                schedules={schedules}
                total={totalSchedules}
                currentPage={filters.page}
                pageSize={filters.pageSize}
                onPageChange={(p) => handleFilterChange("page", p)}
                onPageSizeChange={(sz) => handleFilterChange("pageSize", sz)}
                onView={(sch) => {
                  setSelectedSchedule(sch);
                  setIsDetailDrawerOpen(true);
                }}
                onEdit={(sch) => {
                  setSelectedSchedule(sch);
                  setIsEditModalOpen(true);
                }}
                onDelete={handleDeleteSchedule}
                onStatusChange={handleUpdateStatus}
              />
            </div>
          )}

          {activeTab === "types" && (
            <ExamTypesView
              types={examTypes}
              onAddType={(newT) => {
                showToast(`New exam type "${newT.name}" created.`);
              }}
            />
          )}

          {activeTab === "weightage" && (
            <AssessmentWeightageView weightages={weightages} />
          )}

          {activeTab === "max-marks" && (
            <SubjectMaxMarksView maxMarksList={maxMarksList} />
          )}

          {activeTab === "status" && (
            <ExamStatusControlView
              statusControls={statusControls}
              onUpdateStatus={handleUpdateStatus}
            />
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

      {/* Schedule Modal (Create) */}
      <ScheduleExamModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        onSave={handleSaveSchedule}
        initialData={null}
      />

      {/* Schedule Modal (Edit) */}
      <ScheduleExamModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveSchedule}
        initialData={selectedSchedule}
      />

      {/* Detail Inspection Drawer */}
      <ExamDetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        schedule={selectedSchedule}
        onEdit={(sch) => {
          setSelectedSchedule(sch);
          setIsEditModalOpen(true);
        }}
      />

      {/* Bulk Import Modal */}
      <BulkScheduleImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => {
          showToast("Master timetable imported successfully.");
          refresh();
        }}
      />
    </div>
  );
};

export default ExaminationsPage;
