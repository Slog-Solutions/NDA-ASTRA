import React, { useState } from "react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { FacultyHeaderBanner } from "../components/FacultyHeaderBanner";
import { FacultyKpiGrid } from "../components/FacultyKpiGrid";
import { FacultyNavTabs } from "../components/FacultyNavTabs";
import { FacultyFilterBar } from "../components/FacultyFilterBar";
import { FacultyTable } from "../components/FacultyTable";
import { AddInstructorDrawer } from "../components/AddInstructorDrawer";
import { EditInstructorDrawer } from "../components/EditInstructorDrawer";
import { FacultyProfileDrawer } from "../components/FacultyProfileDrawer";
import { BulkFacultyImportModal } from "../components/BulkFacultyImportModal";
import { SubjectAssignmentsView } from "../components/views/SubjectAssignmentsView";
import { ClassAssignmentsView } from "../components/views/ClassAssignmentsView";
import { SupervisorsView } from "../components/views/SupervisorsView";
import { FacultyAccountsView } from "../components/views/FacultyAccountsView";
import { useFacultyManagement } from "../hooks/useFacultyManagement";
import { FacultyTabType, FacultyMember } from "../types/faculty.types";

interface FacultyPageProps {
  initialTab?: FacultyTabType;
}

export const FacultyPage: React.FC<FacultyPageProps> = ({ initialTab = "directory" }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const {
    activeTab,
    setActiveTab,
    stats,
    filters,
    updateFilter,
    facultyList,
    totalFaculty,
    totalPages,
    isLoading,
    selectedFaculty,
    handleOpenProfile,
    handleOpenEdit,
    isAddDrawerOpen,
    setIsAddDrawerOpen,
    isEditDrawerOpen,
    setIsEditDrawerOpen,
    isProfileDrawerOpen,
    setIsProfileDrawerOpen,
    isImportModalOpen,
    setIsImportModalOpen,
    refetch,
  } = useFacultyManagement(initialTab);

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
      "Employee ID",
      "Full Name",
      "Department",
      "Designation",
      "Assigned Subjects",
      "Assigned Classes",
      "Role",
      "Status",
    ];
    const rows = facultyList.map((f) => [
      f.employeeId,
      `"${f.fullName}"`,
      `"${f.department}"`,
      `"${f.designation}"`,
      `"${f.assignedSubjects.join(", ")}"`,
      `"${f.assignedClasses.join(", ")}"`,
      f.role,
      f.status,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `NDA_Faculty_Roster_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#F5EDE1] dark:bg-[#140D0C] flex flex-col font-sans transition-colors duration-200">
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
          <FacultyHeaderBanner />

          {/* Four Academic KPI Metric Cards */}
          <FacultyKpiGrid
            stats={stats}
            onCardClick={(tabKey) => setActiveTab(tabKey)}
          />

          {/* Horizontal Faculty Management Navigation Tabs */}
          <FacultyNavTabs
            activeTab={activeTab}
            onSelectTab={(tabKey) => setActiveTab(tabKey)}
          />

          {/* Module Content Area */}
          {activeTab === "directory" && (
            <div className="rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden">
              <FacultyFilterBar
                filters={filters}
                onFilterChange={updateFilter}
                onAddInstructor={() => setIsAddDrawerOpen(true)}
                onImport={() => setIsImportModalOpen(true)}
                onExport={handleExportCSV}
              />

              <FacultyTable
                facultyList={facultyList}
                total={totalFaculty}
                page={filters.page}
                pageSize={filters.pageSize}
                totalPages={totalPages}
                onPageChange={(p) => updateFilter("page", p)}
                onPageSizeChange={(sz) => updateFilter("pageSize", sz)}
                onViewProfile={handleOpenProfile}
                onEditFaculty={handleOpenEdit}
                isLoading={isLoading}
              />
            </div>
          )}

          {activeTab === "subject-assignments" && (
            <SubjectAssignmentsView facultyList={facultyList} />
          )}

          {activeTab === "class-assignments" && (
            <ClassAssignmentsView />
          )}

          {activeTab === "supervisors" && (
            <SupervisorsView />
          )}

          {activeTab === "accounts" && (
            <FacultyAccountsView />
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

      {/* Drawers and Modals */}
      <AddInstructorDrawer
        isOpen={isAddDrawerOpen}
        onClose={() => setIsAddDrawerOpen(false)}
        onSuccess={() => refetch()}
      />

      <EditInstructorDrawer
        isOpen={isEditDrawerOpen}
        onClose={() => setIsEditDrawerOpen(false)}
        faculty={selectedFaculty}
        onSuccess={() => refetch()}
      />

      <FacultyProfileDrawer
        isOpen={isProfileDrawerOpen}
        onClose={() => setIsProfileDrawerOpen(false)}
        faculty={selectedFaculty}
        onEdit={(fac) => {
          setIsProfileDrawerOpen(false);
          handleOpenEdit(fac);
        }}
      />

      <BulkFacultyImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => refetch()}
      />
    </div>
  );
};

export default FacultyPage;
