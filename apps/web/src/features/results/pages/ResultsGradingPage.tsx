import React, { useState } from "react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { ResultsHeaderBanner } from "../components/ResultsHeaderBanner";
import { ResultsKpiGrid } from "../components/ResultsKpiGrid";
import { ResultsNavTabs } from "../components/ResultsNavTabs";

import { CompilationOverviewView } from "../components/views/CompilationOverviewView";
import { CompileResultsView } from "../components/views/CompileResultsView";
import { GradingPoliciesView } from "../components/views/GradingPoliciesView";
import { VerificationReconciliationView } from "../components/views/VerificationReconciliationView";
import { ResultPublicationView } from "../components/views/ResultPublicationView";
import { CompilationHistoryView } from "../components/views/CompilationHistoryView";

import { useResultsCompilation } from "../hooks/useResultsCompilation";
import { ResultsTabType } from "../types/results.types";

interface ResultsGradingPageProps {
  initialTab?: ResultsTabType;
}

export const ResultsGradingPage: React.FC<ResultsGradingPageProps> = ({
  initialTab = "overview",
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const {
    activeTab,
    setActiveTab,
    stats,
    batches,
    policies,
    discrepancies,
    readinessItems,
    masterOptions,
    scope,
    handleScopeChange,
    selectedPolicyId,
    setSelectedPolicyId,
    isCompiling,
    handleRunCompilation,
    handlePublishBatch,
    toastMessage,
    loadError,
    refresh,
  } = useResultsCompilation(initialTab);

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
          sidebarCollapsed ? "md:ml-[var(--nda-sidebar-w-collapsed)]" : "md:ml-[var(--nda-sidebar-w)]"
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

        {/* Scrollable Content Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1780px] w-full mx-auto">
          <ResultsHeaderBanner />

          {loadError && (
            <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-800">
              <span>{loadError} Values shown as "—" are unavailable, not zero.</span>
              <button type="button" onClick={() => void refresh()} className="shrink-0 rounded border border-red-400 px-3 py-1 font-semibold hover:bg-red-100">Retry</button>
            </div>
          )}

          <ResultsKpiGrid
            stats={stats}
            onSelectMetric={(id) => {
              if (id === "compiled") setActiveTab("overview");
              else if (id === "pending") setActiveTab("overview");
              else if (id === "published") setActiveTab("publication");
              else if (id === "discrepancies") setActiveTab("reconciliation");
            }}
          />

          <ResultsNavTabs activeTab={activeTab} onTabChange={setActiveTab} />

          {activeTab === "overview" && (
            <CompilationOverviewView
              batches={batches}
              onNavigateCompile={() => setActiveTab("compile")}
            />
          )}

          {activeTab === "compile" && (
            <CompileResultsView
              scope={scope}
              onScopeChange={handleScopeChange}
              masterOptions={masterOptions}
              policies={policies}
              selectedPolicyId={selectedPolicyId}
              onSelectPolicy={setSelectedPolicyId}
              readinessItems={readinessItems}
              isCompiling={isCompiling}
              onRunCompilation={handleRunCompilation}
            />
          )}

          {activeTab === "policies" && <GradingPoliciesView policies={policies} />}

          {activeTab === "reconciliation" && (
            <VerificationReconciliationView discrepancies={discrepancies} />
          )}

          {activeTab === "publication" && (
            <ResultPublicationView
              batches={batches}
              onPublishBatch={handlePublishBatch}
            />
          )}

          {activeTab === "history" && <CompilationHistoryView batches={batches} />}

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

export default ResultsGradingPage;
