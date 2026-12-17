import React, { useState, useEffect } from "react";
import { Home, ChevronRight as Crumb } from "lucide-react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { AcademicHeaderBanner } from "../components/AcademicHeaderBanner";
import { AcademicKpiGrid } from "../components/AcademicKpiGrid";
import { AcademicNavTabs, TABS } from "../components/AcademicNavTabs";
import { SubjectsWorkspace } from "../components/SubjectsWorkspace";
import { BulkSubjectImportModal } from "../components/BulkSubjectImportModal";
import { MasterCrudView, MASTER_SPECS } from "../components/views/MasterCrudView";
import { CurriculumView } from "../components/views/CurriculumView";
import { AllotmentRulesView } from "../components/views/AllotmentRulesView";
import { useAcademicSetup } from "../hooks/useAcademicSetup";
import { useAuth } from "../../../context/AuthContext";
import type { AcademicTabKey } from "../types/academic.types";

interface AcademicSetupPageProps {
  initialTab?: AcademicTabKey;
}

export const AcademicSetupPage: React.FC<AcademicSetupPageProps> = ({ initialTab = "subjects" }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const { permissions } = useAuth();
  const can = (p: string) => permissions.includes(p);

  const a = useAcademicSetup(initialTab);

  useEffect(() => {
    const dark = localStorage.getItem("nda_theme") === "dark";
    setIsDarkMode(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);
  const toggleTheme = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("nda_theme", next ? "dark" : "light");
  };

  const crumb = TABS.find((t) => t.id === a.activeTab)?.crumb ?? "Academic Setup";
  const canAcademic = can("academic.manage");
  const canSubject = can("subject.manage");

  return (
    <div className="h-screen overflow-hidden bg-[#F6F1EA] text-[#231A17] flex selection:bg-[#7A1526] selection:text-white">
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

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
            <span>Academic Setup</span>
            <Crumb className="w-3 h-3" aria-hidden="true" />
            <span className="font-semibold text-[#231A17]" aria-current="page">{crumb}</span>
          </nav>

          <AcademicHeaderBanner />
          <AcademicKpiGrid stats={a.stats} error={a.statsError} onCardClick={a.setActiveTab} onRetry={a.refetch} />

          {/* Contextual Configuration Sequence (non-blocking guide) */}
          <div className="rounded-xl border border-[#E8DDCE] bg-[#FCF9F5] px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#50131E] mr-1">Setup Sequence:</span>
            {([
              { id: "years", label: "Years" },
              { id: "streams", label: `Streams (${a.stats?.academicStreams.value ?? 0})` },
              { id: "courses", label: `Courses (${a.stats?.academyCourses.value ?? 0})` },
              { id: "semesters", label: `Semesters (${a.semesters.length})` },
              { id: "departments", label: `Departments (${a.departments.length})` },
              { id: "subjects", label: `Subjects (${a.stats?.subjects.value ?? 0})` },
              { id: "classes", label: `Classes (${a.stats?.activeClasses.value ?? 0})` },
              { id: "curriculum", label: `Curriculum (${a.curricula.length})` },
              { id: "class-allotment-rules", label: "Allotment Rules" },
            ] as { id: AcademicTabKey; label: string }[]).map((step, idx) => (
              <React.Fragment key={step.id}>
                {idx > 0 && <span className="text-[#B8A99A]" aria-hidden="true">&rarr;</span>}
                <button
                  type="button"
                  onClick={() => a.setActiveTab(step.id)}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    a.activeTab === step.id
                      ? "bg-[#7A1526] text-white font-semibold"
                      : "bg-white border border-[#E8DDCE] text-[#5C4533] hover:border-[#C5A059]"
                  }`}
                >
                  {step.label}
                </button>
              </React.Fragment>
            ))}
          </div>

          <AcademicNavTabs activeTab={a.activeTab} onSelectTab={a.setActiveTab} />

          {a.activeTab === "subjects" && (
            <SubjectsWorkspace
              subjects={a.subjects} total={a.totalSubjects} page={a.page} pageSize={a.pageSize} totalPages={a.totalPages}
              onPage={a.setPage} onPageSize={a.setPageSize}
              filters={a.filters} onFilter={a.updateFilter} onReset={a.resetFilters}
              streams={a.streams} semesters={a.semesters} departments={a.departments} curricula={a.curricula} lookupError={a.lookupError}
              isLoading={a.isLoading} error={a.loadError} onRetry={a.refetch} onChanged={a.refetch}
              onImport={() => setIsImportOpen(true)} canManage={canSubject}
            />
          )}
          {a.activeTab === "years" && <MasterCrudView spec={MASTER_SPECS.years} canManage={canAcademic} onChanged={a.refetch} />}
          {a.activeTab === "streams" && <MasterCrudView spec={MASTER_SPECS.streams} canManage={canAcademic} onChanged={a.refetch} />}
          {a.activeTab === "courses" && <MasterCrudView spec={MASTER_SPECS.courses} canManage={canAcademic} onChanged={a.refetch} />}
          {a.activeTab === "semesters" && <MasterCrudView spec={MASTER_SPECS.semesters} canManage={canAcademic} onChanged={a.refetch} />}
          {a.activeTab === "departments" && <MasterCrudView spec={MASTER_SPECS.departments} canManage={canAcademic} onChanged={a.refetch} />}
          {a.activeTab === "squadrons" && <MasterCrudView spec={MASTER_SPECS.squadrons} canManage={canAcademic} onChanged={a.refetch} />}
          {a.activeTab === "classes" && <MasterCrudView spec={MASTER_SPECS.classes} canManage={canAcademic} onChanged={a.refetch} />}
          {a.activeTab === "curriculum" && <CurriculumView canManage={canSubject} onChanged={a.refetch} />}
          {a.activeTab === "class-allotment-rules" && <AllotmentRulesView />}
        </main>

        <footer className="shrink-0 px-4 sm:px-7 py-3 bg-[#FAF6EE] border-t border-[#E8DDCE] flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-[#6B5B51]">
          <span><strong className="text-[#50131E]">NDA ASTRA</strong> &nbsp;|&nbsp; National Defence Academy, Khadakwasla, Pune</span>
          <span className="font-serif italic">Developed by SLOG Solutions Pvt. Ltd.</span>
        </footer>
      </div>

      <BulkSubjectImportModal isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} onSuccess={() => void a.refetch()} />
    </div>
  );
};

export default AcademicSetupPage;
