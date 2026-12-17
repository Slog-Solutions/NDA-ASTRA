import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { CadetHeaderBanner } from "../components/CadetHeaderBanner";
import { CadetKpiGrid } from "../components/CadetKpiGrid";
import { CadetFilterBar } from "../components/CadetFilterBar";
import { CadetTable, type SortKey } from "../components/CadetTable";
import { CadetClassesSquadronsView } from "../components/CadetClassesSquadronsView";
import { CadetProfileDrawer } from "../components/CadetProfileDrawer";
import { AddNewCadetModal } from "../components/AddNewCadetModal";
import { BulkImportModal } from "../components/BulkImportModal";
import { EditCadetDrawer } from "../components/EditCadetDrawer";
import { ClassAllotmentDrawer } from "../components/ClassAllotmentDrawer";
import { useCadets } from "../hooks/useCadets";
import { fetchCadets } from "../services/cadet.service";
import { useAuth } from "../../../context/AuthContext";
import type { CadetListItem, CadetDetail } from "../types/cadet.types";
import { Home, ChevronRight as Crumb } from "lucide-react";

/** Neutralise spreadsheet formula injection and quote for CSV. */
const csvCell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

const downloadCsv = (rows: CadetListItem[]) => {
  const head = ["Academy No", "Full Name", "Hindi Name", "Course", "Class", "Squadron", "Status"];
  const lines = rows.map((c) =>
    [c.academyNumber, c.fullName, c.fullNameHindi, c.course?.code, c.currentClass?.name, c.squadron?.name, c.status].map(csvCell).join(","),
  );
  const blob = new Blob(["﻿" + [head.map(csvCell).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nda_cadet_registry_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export const CadetRegistryPage: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const isClassesTab =
    searchParams.get("tab") === "classes" ||
    location.pathname.includes("class-allotment");
  const { permissions } = useAuth();
  const can = (p: string) => permissions.includes(p);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);
  const [isClassDrawerOpen, setIsClassDrawerOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [summary, setSummary] = useState<CadetListItem | null>(null);
  const [activeCadetForDrawer, setActiveCadetForDrawer] = useState<CadetDetail | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const c = useCadets();
  const { filters } = c;

  useEffect(() => {
    const dark = localStorage.getItem("nda_theme") === "dark";
    setIsDarkMode(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "new" && can("cadet.create")) setIsAddModalOpen(true);
    else if (action === "import" && can("cadet.import")) setIsImportModalOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, permissions]);

  const toggleTheme = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("nda_theme", next ? "dark" : "light");
  };

  const hasActiveFilters = useMemo(
    () =>
      !!filters.q ||
      (["courseId", "streamId", "squadronId", "classGroupId", "semesterId", "status"] as const).some(
        (k) => filters[k] && filters[k] !== "ALL",
      ),
    [filters],
  );

  const openProfile = useCallback((cadet: CadetListItem) => {
    setSummary(cadet);
    c.setSelectedCadetId(cadet.id);
    setDrawerOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeProfile = () => {
    setDrawerOpen(false);
    c.setSelectedCadetId(null);
  };

  const openEdit = (cadet: CadetListItem) => {
    setActiveCadetForDrawer(cadet as unknown as CadetDetail);
    setIsEditDrawerOpen(true);
  };
  const openAllotment = (cadet: CadetListItem) => {
    setActiveCadetForDrawer(cadet as unknown as CadetDetail);
    setIsClassDrawerOpen(true);
  };

  const handleSort = (key: SortKey) => {
    if (filters.sortBy === key) c.updateFilter("sortDir", filters.sortDir === "asc" ? "desc" : "asc");
    else {
      c.updateFilter("sortBy", key);
      c.updateFilter("sortDir", "asc");
    }
  };

  /** Exports every row matching the current filters, not just the visible page. */
  const exportFiltered = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const rows: CadetListItem[] = [];
      for (let p = 1; ; p++) {
        const r = await fetchCadets({ ...filters, page: p, pageSize: 200 });
        rows.push(...r.items);
        if (p >= r.totalPages || r.items.length === 0) break;
      }
      downloadCsv(rows);
    } catch (e) {
      setExportError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-[#F6F1EA] dark:bg-[#16100E] text-[#231A17] flex selection:bg-[#7A1526] selection:text-white">
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* One scroll container: the workspace. Sidebar and shell stay fixed. */}
      <div className={`flex-1 min-w-0 h-screen overflow-y-auto overflow-x-hidden flex flex-col transition-[margin] duration-300 ml-0 ${sidebarCollapsed ? "md:ml-[var(--nda-sidebar-w-collapsed)]" : "md:ml-[var(--nda-sidebar-w)]"}`}>
        <TopNav
          onToggleSidebar={() => (window.innerWidth < 768 ? setIsMobileOpen(!isMobileOpen) : setSidebarCollapsed(!sidebarCollapsed))}
          isDarkMode={isDarkMode}
          onToggleTheme={toggleTheme}
        />

        <main className="flex-1 w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-7 py-4 flex flex-col gap-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-[#6B5B51]">
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            <Crumb className="w-3 h-3" aria-hidden="true" />
            <span>Cadet Registry</span>
            <Crumb className="w-3 h-3" aria-hidden="true" />
            <span className="font-semibold text-[#231A17]" aria-current="page">
              {isClassesTab ? "Cadet Classes & Squadrons" : "All Cadets"}
            </span>
          </nav>

          <CadetHeaderBanner />

          <CadetKpiGrid
            stats={c.stats}
            loading={!c.stats && !c.statsError}
            error={c.statsError}
            squadronsDefined={c.mastersLoaded && !c.mastersError ? c.masterData.squadrons.length : null}
            onRetry={c.refetch}
          />

          {isClassesTab ? (
            <CadetClassesSquadronsView
              cadets={c.cadets}
              isLoading={c.isLoading}
              error={c.listError}
              masterData={c.masterData}
              mastersLoaded={c.mastersLoaded}
              onViewCadet={openProfile}
              onManageClass={can("class.allocate") ? openAllotment : undefined}
              onRetry={c.refetch}
            />
          ) : (
            <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
              <CadetFilterBar
                filters={filters}
                onFilterChange={c.updateFilter}
                onReset={c.resetFilters}
                masterData={c.masterData}
                mastersError={c.mastersError}
                onAddNewCadet={can("cadet.create") ? () => setIsAddModalOpen(true) : undefined}
                onImport={can("cadet.import") ? () => setIsImportModalOpen(true) : undefined}
                onExport={exportFiltered}
                isExporting={isExporting}
              />
              {exportError && <p role="alert" className="px-5 py-2 text-xs text-[#B3261E] bg-[#FCE8E6]">Export failed: {exportError}</p>}

              <CadetTable
                cadets={c.cadets}
                total={c.total}
                page={c.page}
                pageSize={c.pageSize}
                totalPages={c.totalPages}
                onPageChange={c.setPage}
                onPageSizeChange={c.setPageSize}
                selectedCadetId={drawerOpen ? c.selectedCadetId : null}
                onViewCadet={openProfile}
                onEditCadet={can("cadet.update") ? openEdit : undefined}
                onManageClass={can("class.allocate") ? openAllotment : undefined}
                onExportSelected={downloadCsv}
                sortBy={filters.sortBy}
                sortDir={filters.sortDir}
                onSort={handleSort}
                isLoading={c.isLoading}
                error={c.listError}
                onRetry={c.refetch}
                hasActiveFilters={hasActiveFilters}
                masterData={c.masterData}
              />
            </section>
          )}
        </main>

        <footer className="shrink-0 px-4 sm:px-7 py-3 bg-[#FAF6EE] border-t border-[#E8DDCE] flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-[#6B5B51]">
          <span><strong className="text-[#50131E]">NDA ASTRA</strong> &nbsp;|&nbsp; National Defence Academy, Khadakwasla, Pune</span>
          <span className="font-serif italic">Developed by SLOG Solutions Pvt. Ltd.</span>
        </footer>
      </div>

      <CadetProfileDrawer
        isOpen={drawerOpen}
        summary={summary}
        cadet={c.selectedCadet}
        masterData={c.masterData}
        canReadAudit={can("audit.read")}
        isLoading={c.isLoadingDetail}
        error={c.detailError}
        onClose={closeProfile}
        onRetry={c.retryDetail}
        onEdit={can("cadet.update") ? (cad) => { closeProfile(); openEdit(cad); } : undefined}
        onClassAllotment={can("class.allocate") ? (cad) => { closeProfile(); openAllotment(cad); } : undefined}
      />

      <AddNewCadetModal
        isOpen={isAddModalOpen}
        onClose={() => { setIsAddModalOpen(false); setSearchParams({}); }}
        onSuccess={() => { void c.refetch(); }}
        masterData={c.masterData}
        mastersLoaded={c.mastersLoaded}
        mastersError={c.mastersError}
        onRetryMasters={() => { void c.refetch(); }}
      />

      <BulkImportModal
        isOpen={isImportModalOpen}
        onClose={() => { setIsImportModalOpen(false); setSearchParams({}); }}
        onSuccess={() => { void c.refetch(); }}
        masterData={c.masterData}
      />

      <EditCadetDrawer
        key={activeCadetForDrawer?.id ?? "none"}
        isOpen={isEditDrawerOpen}
        onClose={() => { setIsEditDrawerOpen(false); setActiveCadetForDrawer(null); }}
        cadet={activeCadetForDrawer}
        masterData={c.masterData}
        canChangeStatus={can("cadet.status_change")}
        canManageClass={can("class.allocate")}
        canReadAudit={can("audit.read")}
        onManageClass={(cad) => {
          setIsEditDrawerOpen(false);
          setActiveCadetForDrawer(cad);
          setIsClassDrawerOpen(true);
        }}
        onSuccess={() => { void c.refetch(); }}
      />

      <ClassAllotmentDrawer
        isOpen={isClassDrawerOpen}
        onClose={() => { setIsClassDrawerOpen(false); setActiveCadetForDrawer(null); }}
        cadet={activeCadetForDrawer}
        onSuccess={() => { void c.refetch(); }}
        classes={c.masterData.classes}
      />
    </div>
  );
};
export default CadetRegistryPage;
