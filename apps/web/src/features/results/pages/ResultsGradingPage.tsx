import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Award,
  LayoutGrid,
  PlayCircle,
  Scale,
  CheckSquare,
  Globe,
  History,
} from "lucide-react";
import {
  NdaPageShell,
  NdaHero,
  ModuleNavigation,
  type ModuleTabItem,
} from "../../../components/NdaPageShell";
import { ResultsKpiGrid } from "../components/ResultsKpiGrid";
import { CompilationOverviewView } from "../components/views/CompilationOverviewView";
import { CompileResultsView } from "../components/views/CompileResultsView";
import { GradingPolicyWorkspace } from "../components/views/GradingPolicyWorkspace";
import { VerificationReconciliationView } from "../components/views/VerificationReconciliationView";
import { ResultPublicationView } from "../components/views/ResultPublicationView";
import { CompilationHistoryView } from "../components/views/CompilationHistoryView";
import { useResultsCompilation } from "../hooks/useResultsCompilation";
import { ResultsTabType } from "../types/results.types";

const RESULTS_TABS: ModuleTabItem<ResultsTabType>[] = [
  { id: "overview", label: "Results Overview", crumb: "Results Overview", icon: LayoutGrid },
  { id: "compile", label: "Compile Results", crumb: "Compile Results", icon: PlayCircle },
  { id: "policies", label: "Grading Policies", crumb: "Grading Policies", icon: Scale },
  { id: "reconciliation", label: "Reconciliation & Audit", crumb: "Reconciliation & Audit", icon: CheckSquare },
  { id: "publication", label: "Result Publication", crumb: "Result Publication", icon: Globe },
  { id: "history", label: "Compilation History", crumb: "Compilation History", icon: History },
];

interface ResultsGradingPageProps {
  initialTab?: ResultsTabType;
}

export const ResultsGradingPage: React.FC<ResultsGradingPageProps> = ({
  initialTab = "overview",
}) => {
  const { tab: routeTab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = React.useState("");

  const resolvedTab: ResultsTabType =
    routeTab && RESULTS_TABS.some((t) => t.id === routeTab)
      ? (routeTab as ResultsTabType)
      : initialTab;

  const {
    activeTab,
    setActiveTab,
    summary,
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
    handleAdvance,
    toastMessage,
    loadError,
    refresh,
  } = useResultsCompilation(resolvedTab);

  useEffect(() => {
    if (resolvedTab !== activeTab) {
      setActiveTab(resolvedTab);
    }
  }, [resolvedTab, activeTab, setActiveTab]);

  const selectTab = (next: ResultsTabType) => {
    setActiveTab(next);
    navigate(next === "overview" ? "/results" : `/results/${next}`);
  };

  const currentCrumb = RESULTS_TABS.find((t) => t.id === activeTab)?.crumb ?? "Results Overview";

  return (
    <NdaPageShell crumbs={["Results & Grading", currentCrumb]}>
      {toastMessage && (
        <div role="status" className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40">
          {toastMessage}
        </div>
      )}

      <NdaHero
        icon={<Award />}
        title="Result Processing & Grading Command"
        subtitle="Validate marks completeness, compile semester results, apply confirmed grading policies, and manage publication."
      />

      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          <span>{loadError} Values shown as "—" are unavailable, not zero.</span>
          <button type="button" onClick={() => void refresh()} className="shrink-0 rounded border border-red-400 px-3 py-1 font-semibold hover:bg-red-100">
            Retry
          </button>
        </div>
      )}

      <ResultsKpiGrid
        summary={summary}
        onSelectMetric={(id) => {
          if (id === "EXCEPTIONS") selectTab("reconciliation");
          else if (id === "PUBLISHED") selectTab("publication");
          else { setStatusFilter(id === "ALL" || id === "WITHHELD" || id === "FAILED" ? "" : id); selectTab("overview"); }
        }}
      />

      <ModuleNavigation
        tabs={RESULTS_TABS}
        activeTab={activeTab}
        onSelectTab={selectTab}
        ariaLabel="Results and grading sections"
      />

      {activeTab === "overview" && (
        <CompilationOverviewView
          batches={batches}
          statusFilter={statusFilter}
          onStatusFilter={setStatusFilter}
          onNavigateCompile={() => selectTab("compile")}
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

      {activeTab === "policies" && <GradingPolicyWorkspace />}

      {activeTab === "reconciliation" && (
        <VerificationReconciliationView discrepancies={discrepancies} />
      )}

      {activeTab === "publication" && (
        <ResultPublicationView
          batches={batches}
          onAdvance={handleAdvance}
        />
      )}

      {activeTab === "history" && <CompilationHistoryView batches={batches} />}
    </NdaPageShell>
  );
};

export default ResultsGradingPage;
