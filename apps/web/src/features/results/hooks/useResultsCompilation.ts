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
  advanceResultBatch,
  type AdvanceTarget,
  ResultsMasterOptions,
} from "../services/results.service";

export function useResultsCompilation(initialTab: ResultsTabType = "overview") {
  const [activeTab, setActiveTab] = useState<ResultsTabType>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  // null = not loaded / unavailable (distinct from a real zero)
  const [stats, setStats] = useState<ResultsKpiStats | null>(null);
  const [sectionErrors, setSectionErrors] = useState<Record<string, string>>({});
  const [batches, setBatches] = useState<CompilationBatch[]>([]);
  const [policies, setPolicies] = useState<GradingPolicy[]>([]);
  const [discrepancies, setDiscrepancies] = useState<ReconciliationDiscrepancy[]>([]);
  const [readinessItems, setReadinessItems] = useState<CompilationReadinessItem[]>([]);
  const [masterOptions, setMasterOptions] = useState<ResultsMasterOptions>({
    academicYears: [],
    courses: [],
    streams: [],
    semesters: [],
    classes: [],
  });

  const [scope, setScope] = useState<AcademicScopeSelection>({
    academicYear: "",
    course: "",
    stream: "",
    semester: "",
    classGroup: "",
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
    // Each section is loaded and reported independently: a failed section is shown as unavailable,
    // never replaced by empty or zero data.
    const [sR, bR, pR, dR, mR] = await Promise.allSettled([
      fetchResultsKpiStats(),
      fetchCompilationBatches(),
      fetchGradingPolicies(),
      fetchReconciliationDiscrepancies(),
      fetchResultsMasterOptions(),
    ]);
    const errs: Record<string, string> = {};
    const take = <T,>(key: string, r: PromiseSettledResult<T>): T | null => {
      if (r.status === "fulfilled") return r.value;
      errs[key] = errorMessage(r.reason);
      return null;
    };
    const sData = take("stats", sR);
    const bData = take("batches", bR);
    const pData = take("policies", pR);
    const dData = take("discrepancies", dR);
    const mData = take("masters", mR);
    setStats(sData);
    if (bData) setBatches(bData);
    if (pData) setPolicies(pData);
    if (dData) setDiscrepancies(dData);
    if (mData) setMasterOptions(mData);
    setSectionErrors(errs);
    if (Object.keys(errs).length > 0) setLoadError(`Some sections failed to load: ${Object.keys(errs).join(", ")}.`);

    if (pData?.[0] && !selectedPolicyId) setSelectedPolicyId(pData[0].id);
    if (mData?.academicYears[0] && !scope.academicYear) {
      setScope((prev) => ({
        ...prev,
        academicYear: mData.academicYears[0]?.id ?? "",
        course: mData.courses[0]?.id ?? "",
        stream: mData.streams[0]?.id ?? "",
        semester: mData.semesters[0]?.id ?? "",
      }));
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
      classGroupId: scope.classGroup || undefined,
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
  }, [scope.academicYear, scope.course, scope.stream, scope.semester, scope.classGroup, selectedPolicyId]);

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
        classGroupId: scope.classGroup || undefined,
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

  const handleAdvance = async (batchId: string, to: AdvanceTarget) => {
    const done: Record<AdvanceTarget, string> = { UNDER_REVIEW: "Result run sent for review.", APPROVED: "Result run approved.", PUBLISHED: "Result run published to the Cadet Portal.", COMPILED: "Result run returned." };
    try {
      await advanceResultBatch(batchId, to);
      showToast(done[to]);
      await loadData();
    } catch (err) {
      showToast(`Could not complete this step: ${errorMessage(err)}`);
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
    sectionErrors,
    handleRunCompilation,
    handleAdvance,
    toastMessage,
    showToast,
    refresh: loadData,
  };
}
