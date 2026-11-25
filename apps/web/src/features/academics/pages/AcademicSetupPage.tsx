import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { AcademicHeaderBanner } from "../components/AcademicHeaderBanner";
import { AcademicKpiGrid } from "../components/AcademicKpiGrid";
import { AcademicNavTabs } from "../components/AcademicNavTabs";
import { SubjectFilterBar } from "../components/SubjectFilterBar";
import { SubjectTable } from "../components/SubjectTable";
import { AddSubjectDrawer } from "../components/AddSubjectDrawer";
import { BulkSubjectImportModal } from "../components/BulkSubjectImportModal";

import { StreamsView } from "../components/views/StreamsView";
import { CoursesView } from "../components/views/CoursesView";
import { SemestersView } from "../components/views/SemestersView";
import { SquadronsView } from "../components/views/SquadronsView";
import { ClassesView } from "../components/views/ClassesView";
import { CurriculumView } from "../components/views/CurriculumView";
import { AllotmentRulesView } from "../components/views/AllotmentRulesView";

import { useAcademicSetup } from "../hooks/useAcademicSetup";
import type { AcademicTabKey, SubjectItem } from "../types/academic.types";

interface AcademicSetupPageProps {
  initialTab?: AcademicTabKey;
}

export const AcademicSetupPage: React.FC<AcademicSetupPageProps> = ({
  initialTab = "subjects",
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Modals / Drawers
  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const {
    activeTab,
    setActiveTab,
    stats,
    subjects,
    totalSubjects,
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    filters,
    updateFilter,
    resetFilters,
    streams,
    courses,
    semesters,
    squadrons,
    classes,
    isLoading,
    refetch,
  } = useAcademicSetup(initialTab);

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

  const handleExportCSV = () => {
    const headers = ["Subject Code", "Subject Name", "Stream", "Course", "Semester", "Credits", "Theory Max", "Practical Max", "Total Marks", "Status"];
    const rows = subjects.map((s) => [
      s.code,
      `"${s.name}"`,
      s.stream.name,
      s.course.name,
      s.semester.number,
      s.credits,
      s.theoryMax !== null ? s.theoryMax : "",
      s.practicalMax !== null ? s.practicalMax : "",
      s.totalMarks,
      s.status,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `nda_subjects_master_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#F6F1EA] dark:bg-[#16100E] text-[#231A17] dark:text-[#F5EDE1] flex transition-colors selection:bg-[#89001D] selection:text-white">
      {/* Institutional Maroon Left Navigation Sidebar */}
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
          <AcademicHeaderBanner />

          {/* Four Academic KPI Metric Cards */}
          <AcademicKpiGrid
            stats={stats}
            onCardClick={(tabKey) => setActiveTab(tabKey)}
          />

          {/* Horizontal Academic Module Navigation Tabs */}
          <AcademicNavTabs
            activeTab={activeTab}
            onSelectTab={(tabKey) => setActiveTab(tabKey)}
          />

          {/* Module Content Area */}
          {activeTab === "subjects" && (
            <div className="rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden">
              <SubjectFilterBar
                filters={filters}
                onFilterChange={updateFilter}
                streams={streams}
                courses={courses}
                semesters={semesters}
                onAddSubject={() => setIsAddSubjectOpen(true)}
                onImport={() => setIsImportModalOpen(true)}
                onExport={handleExportCSV}
              />

              <SubjectTable
                subjects={subjects}
                total={totalSubjects}
                page={page}
                pageSize={pageSize}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                onEditSubject={(sub) => {
                  window.alert(`Edit configuration for ${sub.code}: ${sub.name}`);
                }}
                onViewSubject={(sub) => {
                  window.alert(`Subject Details: ${sub.code} - ${sub.name}\nCredits: ${sub.credits} | Theory: ${sub.theoryMax} | Practical: ${sub.practicalMax}`);
                }}
                isLoading={isLoading}
              />
            </div>
          )}

          {activeTab === "streams" && <StreamsView streams={streams} refetch={refetch} />}
          {activeTab === "courses" && <CoursesView courses={courses} />}
          {activeTab === "semesters" && <SemestersView semesters={semesters} />}
          {activeTab === "squadrons" && <SquadronsView squadrons={squadrons} />}
          {activeTab === "classes" && <ClassesView classes={classes} />}
          {activeTab === "curriculum" && <CurriculumView />}
          {activeTab === "class-allotment-rules" && <AllotmentRulesView />}

          {/* Institutional Developer Attribution Footer */}
          <footer className="mt-8 py-4 flex items-center justify-center select-none" aria-label="Application Credits">
            <div className="flex items-center justify-center w-full max-w-xl">
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-[#C5A059]/40 to-[#C5A059]/85 max-w-[50px] sm:max-w-[150px]" aria-hidden="true" />
              <span className="font-serif italic text-[#7C6E65] dark:text-[#D4AF37] text-xs px-4 tracking-wider whitespace-nowrap">
                Developed by SLOG Solutions Pvt. Ltd.
              </span>
              <div className="flex-1 h-px bg-gradient-to-l from-transparent via-[#C5A059]/40 to-[#C5A059]/85 max-w-[50px] sm:max-w-[150px]" aria-hidden="true" />
            </div>
          </footer>
        </main>
      </div>

      {/* Drawers and Modals */}
      <AddSubjectDrawer
        isOpen={isAddSubjectOpen}
        onClose={() => setIsAddSubjectOpen(false)}
        onSuccess={() => refetch()}
        streams={streams}
        courses={courses}
        semesters={semesters}
      />

      <BulkSubjectImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => refetch()}
      />
    </div>
  );
};

export default AcademicSetupPage;
