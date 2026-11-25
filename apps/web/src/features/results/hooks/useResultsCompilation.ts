import { useState, useEffect, useCallback } from "react";
import { errorMessage } from "../../../lib/api";
import {
  ResultsTabType,
  ResultsKpiStats,
  CompilationBatch,
  GradingPolicy,
  AcademicScopeSelection,
  CompilationReadinessItem,
  ReconciliationDiscrepancy,
} from "../types/results.types";
import {
  fetchResultsKpiStats,
  fetchCompilationBatches,
  fetchGradingPolicies,
  fetchReconciliationDiscrepancies,
  fetchResultsMasterOptions,
  validateCompilationScope,
  executeCompilation,
  publishResultBatch,
  ResultsMasterOptions,
} from "../services/results.service";

export function useResultsCompilation(initialTab: ResultsTabType = "overview") {
  const [activeTab, setActiveTab] = useState<ResultsTabType>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [stats, setStats] = useState<ResultsKpiStats>({
    compiledBatches: 0,
    pendingModeration: 0,
    publishedBatches: 0,
    reconciliationDiscrepancies: 0,
  });
  const [batches, setBatches] = useState<CompilationBatch[]>([]);
  const [policies, setPolicies] = useState<GradingPolicy[]>([]);
  const [discrepancies, setDiscrepancies] = useState<ReconciliationDiscrepancy[]>([]);
  const [readinessItems, setReadinessItems] = useState<CompilationReadinessItem[]>([]);
  const [masterOptions, setMasterOptions] = useState<ResultsMasterOptions>({
    academicYears: [],
    courses: [],
    streams: [],
    semesters: [],
  });

  const [scope, setScope] = useState<AcademicScopeSelection>({
    academicYear: "",
    course: "",
    stream: "",
    semester: "",
    examType: "Semester Exam",
  });
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>("");
  const [isCompiling, setIsCompiling] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4500);
  };

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const [sData, bData, pData, dData, mData] = await Promise.all([
        fetchResultsKpiStats().catch(() => ({
          compiledBatches: 0,
          pendingModeration: 0,
          publishedBatches: 0,
          reconciliationDiscrepancies: 0,
        })),
        fetchCompilationBatches().catch(() => []),
        fetchGradingPolicies().catch(() => []),
        fetchReconciliationDiscrepancies().catch(() => []),
        fetchResultsMasterOptions().catch(() => ({
          academicYears: [],
          courses: [],
          streams: [],
          semesters: [],
        })),
      ]);

      setStats(sData);
      setBatches(bData);
      setPolicies(pData);
      setDiscrepancies(dData);
      setMasterOptions(mData);

      if (pData[0] && !selectedPolicyId) {
        setSelectedPolicyId(pData[0].id);
      }
      if (mData.academicYears[0] && !scope.academicYear) {
        setScope((prev) => ({
          ...prev,
          academicYear: mData.academicYears[0]?.id ?? "",
          course: mData.courses[0]?.id ?? "",
          stream: mData.streams[0]?.id ?? "",
          semester: mData.semesters[0]?.id ?? "",
        }));
      }
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, [selectedPolicyId, scope.academicYear]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Run real validation whenever scope or policy changes (if any scope value is selected)
  useEffect(() => {
    if (!scope.academicYear && !scope.course && !scope.semester) return;
    let cancelled = false;
    validateCompilationScope({
      academicYearId: scope.academicYear || undefined,
      courseId: scope.course || undefined,
      streamId: scope.stream || undefined,
      semesterId: scope.semester || undefined,
      policyVersionId: selectedPolicyId || undefined,
    })
      .then((items) => {
        if (!cancelled) setReadinessItems(items);
      })
      .catch((err) => {
        if (!cancelled) {
          setReadinessItems([
            {
              key: "validation-error",
              label: "Validation Check Failed",
              status: "BLOCKED",
              message: errorMessage(err),
            },
          ]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [scope.academicYear, scope.course, scope.stream, scope.semester, selectedPolicyId]);

  const handleScopeChange = (key: keyof AcademicScopeSelection, value: string) => {
    setScope((prev) => ({ ...prev, [key]: value }));
  };

  const handleRunCompilation = async () => {
    setIsCompiling(true);
    try {
      await executeCompilation({
        academicYearId: scope.academicYear || undefined,
        courseId: scope.course || undefined,
        streamId: scope.stream || undefined,
        semesterId: scope.semester || undefined,
        policyVersionId: selectedPolicyId || undefined,
      });
      showToast("Result compilation completed and persisted.");
      await loadData();
    } catch (err) {
      showToast(`Compilation failed: ${errorMessage(err)}`);
    } finally {
      setIsCompiling(false);
    }
  };

  const handlePublishBatch = async (batchId: string) => {
    try {
      await publishResultBatch(batchId);
      showToast("Result run published to Cadet Portal.");
      await loadData();
    } catch (err) {
      showToast(`Publication failed: ${errorMessage(err)}`);
    }
  };

  return {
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
    loadError,
    handleRunCompilation,
    handlePublishBatch,
    toastMessage,
    showToast,
    refresh: loadData,
  };
}
