import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { CadetHeaderBanner } from "../components/CadetHeaderBanner";
import { CadetKpiGrid } from "../components/CadetKpiGrid";
import { CadetFilterBar } from "../components/CadetFilterBar";
import { CadetTable } from "../components/CadetTable";
import { CadetProfilePreview } from "../components/CadetProfilePreview";
import { AddNewCadetModal } from "../components/AddNewCadetModal";
import { BulkImportModal } from "../components/BulkImportModal";
import { EditCadetDrawer } from "../components/EditCadetDrawer";
import { ClassAllotmentDrawer } from "../components/ClassAllotmentDrawer";
import { useCadets } from "../hooks/useCadets";
import type { CadetListItem, CadetDetail } from "../types/cadet.types";

export const CadetRegistryPage: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();

  // Modals & Drawers state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);
  const [isClassDrawerOpen, setIsClassDrawerOpen] = useState(false);

  const [activeCadetForDrawer, setActiveCadetForDrawer] = useState<CadetDetail | null>(null);

  const {
    cadets,
    total,
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    selectedCadet,
    selectedCadetId,
    setSelectedCadetId,
    stats,
    masterData,
    filters,
    updateFilter,
    resetFilters,
    isLoading,
    refetch,
  } = useCadets();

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

  // Listen to searchParams actions from sidebar or deep links
  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "new") {
      setIsAddModalOpen(true);
    } else if (action === "import") {
      setIsImportModalOpen(true);
    }
  }, [searchParams]);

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

  const handleSelectCadet = (cadet: CadetListItem) => {
    setSelectedCadetId(cadet.id);
  };

  const handleOpenEdit = (cadet: CadetListItem) => {
    setActiveCadetForDrawer(cadet as unknown as CadetDetail);
    setIsEditDrawerOpen(true);
  };

  const handleOpenClassAllotment = (cadet: CadetListItem) => {
    setActiveCadetForDrawer(cadet as unknown as CadetDetail);
    setIsClassDrawerOpen(true);
  };

  const handleExportCSV = () => {
    const headers = ["Academy No", "Full Name", "Hindi Name", "Course", "Squadron", "Status"];
    const rows = cadets.map((c) => [
      c.academyNumber,
      `"${c.fullName}"`,
      `"${c.fullNameHindi || ""}"`,
      c.course?.code || "B.Sc.",
      c.squadron?.name || "Alpha",
      c.status,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `nda_cadet_registry_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#F6F1EA] dark:bg-[#16100E] text-[#231A17] dark:text-[#F5EDE1] flex transition-colors selection:bg-[#89001D] selection:text-white">
      {/* Global Institutional Maroon Sidebar */}
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Content Workspace Container */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[280px]"
        }`}
      >
        {/* Top Navigation */}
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

        {/* Scrollable Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1780px] w-full mx-auto">
          {/* Header Banner */}
          <CadetHeaderBanner />

          {/* 4 Metric KPI Cards */}
          <CadetKpiGrid stats={stats} />

          {/* Main 2-Column Split: Directory on Left (cols 8), Profile Preview on Right (cols 4) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Area B: Cadet Directory Panel (Table + Filters) */}
            <div className="xl:col-span-8 rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden">
              <CadetFilterBar
                filters={filters}
                onFilterChange={updateFilter}
                onReset={resetFilters}
                masterData={masterData}
                onAddNewCadet={() => setIsAddModalOpen(true)}
                onImport={() => setIsImportModalOpen(true)}
                onExport={handleExportCSV}
              />

              <CadetTable
                cadets={cadets}
                total={total}
                page={page}
                pageSize={pageSize}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                selectedCadetId={selectedCadetId}
                onSelectCadet={handleSelectCadet}
                onEditCadet={handleOpenEdit}
                onManageClass={handleOpenClassAllotment}
                isLoading={isLoading}
              />
            </div>

            {/* Area C: Cadet Profile Quick-Preview Panel */}
            <div className="xl:col-span-4 sticky top-6">
              <CadetProfilePreview
                cadet={selectedCadet}
                onViewFullProfile={(c) => handleOpenEdit(c)}
                onViewAcademicRecord={(c) => {
                  window.alert(`Academic dossier for ${c.fullName} (${c.academyNumber})`);
                }}
                onClassAllotment={(c) => handleOpenClassAllotment(c)}
                onExamHistory={(c) => {
                  window.alert(`Examination history for ${c.fullName} (${c.academyNumber})`);
                }}
              />
            </div>
          </div>
        </main>
      </div>

      {/* Interactive Modals and Drawers */}
      <AddNewCadetModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setSearchParams({});
        }}
        onSuccess={() => {
          refetch();
        }}
        masterData={masterData}
      />

      <BulkImportModal
        isOpen={isImportModalOpen}
        onClose={() => {
          setIsImportModalOpen(false);
          setSearchParams({});
        }}
        onSuccess={() => {
          refetch();
        }}
      />

      <EditCadetDrawer
        isOpen={isEditDrawerOpen}
        onClose={() => {
          setIsEditDrawerOpen(false);
          setActiveCadetForDrawer(null);
        }}
        cadet={activeCadetForDrawer || selectedCadet}
        onSuccess={() => {
          refetch();
        }}
      />

      <ClassAllotmentDrawer
        isOpen={isClassDrawerOpen}
        onClose={() => {
          setIsClassDrawerOpen(false);
          setActiveCadetForDrawer(null);
        }}
        cadet={activeCadetForDrawer || selectedCadet}
        onSuccess={() => {
          refetch();
        }}
        classes={masterData.classes}
      />
    </div>
  );
};
export default CadetRegistryPage;
