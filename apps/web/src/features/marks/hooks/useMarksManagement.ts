import { useState, useEffect, useCallback, useMemo } from "react";
import {
  MarksTabType,
  MarksKpiStats,
  AcademicFiltersState,
  CadetMarkRow,
  AssessmentDetail,
  MarksStatusOverviewItem,
  MarksCorrectionItem,
  MarksLockRecord,
  MarksAuditEvent,
} from "../types/marks.types";
import { errorMessage } from "../../../lib/api";
import {
  fetchAssessmentOptions,
  fetchAssessmentRoster,
  saveDraftMarks,
  submitMarks,
  fetchMarksStatusOverview,
  fetchMarksCorrections,
  requestMarksCorrection,
  fetchMarksLocks,
  createMarksLock,
  unlockMarks,
  fetchAuditHistory,
  deriveKpis,
  type AssessmentOption,
} from "../services/marks.service";

const EMPTY_ASSESSMENT: AssessmentDetail = {
  id: "", subjectCode: "", subjectName: "", examType: "", maxMarks: 0, entryWindow: "", currentStatus: "Draft",
  assignedInstructor: "", classGroup: "", isLocked: false, canEnter: false, totalCadets: 0, enteredCadets: 0, absentCadets: 0, atcCadets: 0,
};

export function useMarksManagement(initialTab: MarksTabType = "entry") {
  const [activeTab, setActiveTab] = useState<MarksTabType>(initialTab);

  const [stats, setStats] = useState<MarksKpiStats>({ pendingEntry: 0, inProgress: 0, submitted: 0, locked: 0 });

  // Selection filters carry no invented defaults; the server decides which assessments exist.
  const [filters, setFilters] = useState<AcademicFiltersState>({
    academicYear: "", stream: "", course: "", semester: "", examination: "", assessment: "", subject: "",
  });

  const [assessmentOptions, setAssessmentOptions] = useState<AssessmentOption[]>([]);
  const [assessment, setAssessment] = useState<AssessmentDetail>(EMPTY_ASSESSMENT);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>("");
  const [cadetRows, setCadetRows] = useState<CadetMarkRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Submodules data
  const [statusItems, setStatusItems] = useState<MarksStatusOverviewItem[]>([]);
  const [corrections, setCorrections] = useState<MarksCorrectionItem[]>([]);
  const [locks, setLocks] = useState<MarksLockRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<MarksAuditEvent[]>([]);

  // Modals & Dialogs
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [isCorrectionModalOpen, setIsCorrectionModalOpen] = useState(false);
  const [selectedCorrectionCadet, setSelectedCorrectionCadet] = useState<CadetMarkRow | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [toastKind, setToastKind] = useState<"success" | "error">("success");
  const showToast = (msg: string, kind: "success" | "error" = "success") => {
    setToastKind(kind);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), kind === "error" ? 7000 : 3500);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const options = await fetchAssessmentOptions();
      setAssessmentOptions(options);
      const [statusData, correctionsData, locksData] = await Promise.all([
        fetchMarksStatusOverview(options),
        fetchMarksCorrections().catch(() => [] as MarksCorrectionItem[]), // role may lack the permission: empty, never fake
        fetchMarksLocks().catch(() => [] as MarksLockRecord[]),
      ]);
      setStatusItems(statusData);
      setStats(deriveKpis(statusData));
      setCorrections(correctionsData);
      setLocks(locksData);
      const id = selectedAssessmentId || options[0]?.id || "";
      if (id !== selectedAssessmentId) setSelectedAssessmentId(id);
      if (id) {
        const [roster, audit] = await Promise.all([fetchAssessmentRoster(id), fetchAuditHistory(id).catch(() => [] as MarksAuditEvent[])]);
        setAssessment(roster.assessment);
        setCadetRows(roster.rows);
        setAuditEvents(audit);
      } else {
        setAssessment(EMPTY_ASSESSMENT);
        setCadetRows([]);
        setAuditEvents([]);
      }
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err, "Could not load marks data"));
    } finally {
      setIsLoading(false);
    }
  }, [selectedAssessmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectAssessment = (id: string) => {
    if (hasUnsavedChanges && !window.confirm("You have unsaved marks. Switch assessment and discard them?")) return;
    setHasUnsavedChanges(false);
    setSelectedAssessmentId(id);
  };

  const handleFilterChange = (key: keyof AcademicFiltersState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  // Inline marks editing with validation
  const handleUpdateMark = (cadetId: string, rawVal: string) => {
    setHasUnsavedChanges(true);
    setCadetRows((prev) =>
      prev.map((row) => {
        if (row.cadetId !== cadetId) return row;
        const trimmed = rawVal.trim().toUpperCase();
        if (trimmed === "AB" || trimmed === "ABSENT") return { ...row, marks: null, displayMarks: "AB", isAbsent: true, isAtc: false, status: "Absent", hasError: false, errorMessage: undefined };
        if (trimmed === "ATC") return { ...row, marks: null, displayMarks: "ATC", isAbsent: false, isAtc: true, status: "ATC", hasError: false, errorMessage: undefined };
        if (trimmed === "") return { ...row, marks: null, displayMarks: "", isAbsent: false, isAtc: false, status: "Not Entered", hasError: false, errorMessage: undefined };
        const numVal = Number(trimmed);
        if (isNaN(numVal)) return { ...row, displayMarks: rawVal, hasError: true, errorMessage: "Enter numeric marks or AB/ATC" };
        if (numVal < 0 || numVal > assessment.maxMarks) return { ...row, marks: numVal, displayMarks: rawVal, hasError: true, errorMessage: `Marks must be between 0 and ${assessment.maxMarks}` };
        return { ...row, marks: numVal, displayMarks: String(numVal), isAbsent: false, isAtc: false, status: "Entered", hasError: false, errorMessage: undefined };
      }),
    );
  };

  /** Applies server-issued versions to the grid after a verified save. */
  const applySaved = (saved: { cadetId: string; id: string; version: number }[]) => {
    const by = new Map(saved.map((x) => [x.cadetId, x]));
    setCadetRows((prev) => prev.map((r) => (by.has(r.cadetId) ? { ...r, entryId: by.get(r.cadetId)!.id, version: by.get(r.cadetId)!.version } : r)));
  };

  const markRowErrors = (err: unknown) => {
    const d = (err as { details?: unknown })?.details;
    if (!Array.isArray(d)) return;
    const bad = new Map<string, string>();
    for (const x of d) if (x && typeof x === "object" && "cadetId" in x) bad.set((x as { cadetId: string }).cadetId, (x as { message?: string }).message ?? "Rejected by the server");
    if (bad.size === 0) return;
    setCadetRows((prev) => prev.map((r) => (bad.has(r.cadetId) ? { ...r, hasError: true, errorMessage: bad.get(r.cadetId) } : r)));
  };

  const handleSaveDraft = async (): Promise<boolean> => {
    if (!assessment.id) return false;
    setIsSaving(true);
    try {
      const r = await saveDraftMarks(assessment.id, cadetRows);
      applySaved(r.saved);
      setHasUnsavedChanges(false);
      showToast(r.savedCount === 0 ? "Nothing to save." : `Saved ${r.savedCount} entries.`);
      return true;
    } catch (err) {
      markRowErrors(err);
      showToast(`Not saved: ${errorMessage(err)}`, "error"); // unsaved edits stay on screen
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmSubmit = async (note?: string) => {
    if (!assessment.id) return;
    setIsSubmitting(true);
    try {
      if (hasUnsavedChanges && !(await handleSaveDraft())) return; // never submit what the server has not stored
      await submitMarks(assessment.id, note);
      setIsSubmitModalOpen(false);
      showToast("Marks submitted.");
      await loadData(); // displayed state comes from the server, not local guesses
    } catch (err) {
      showToast(`Not submitted: ${errorMessage(err)}`, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateLock = async (data: { scope: "GLOBAL" | "ASSESSMENT" | "CLASS_SUBJECT" | "USER"; reason: string }) => {
    try {
      await createMarksLock({ ...data, ...(data.scope === "ASSESSMENT" ? { assessmentId: assessment.id } : {}) });
      showToast("Lock created.");
      setIsLockModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(`Lock not created: ${errorMessage(err)}`, "error");
    }
  };

  const handleUnlock = async (lockId: string, reason: string) => {
    try {
      await unlockMarks(lockId, reason);
      showToast("Lock released.");
      await loadData();
    } catch (err) {
      showToast(`Not unlocked: ${errorMessage(err)}`, "error");
    }
  };

  const handleRequestCorrection = async (data: { marksEntryId: string; newMarks: number | null; newAbsent: boolean; reason: string }) => {
    try {
      await requestMarksCorrection(data);
      showToast("Correction request recorded.");
      setIsCorrectionModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(`Request failed: ${errorMessage(err)}`, "error");
    }
  };

  // Filtered Cadet Rows by Search
  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return cadetRows;
    const q = searchQuery.toLowerCase();
    return cadetRows.filter(
      (r) =>
        r.academyNo.toLowerCase().includes(q) ||
        r.cadetName.toLowerCase().includes(q)
    );
  }, [cadetRows, searchQuery]);

  // Paginated Rows
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage, pageSize]);

  // Summary counts
  const totalCadets = cadetRows.length;
  const enteredCount = cadetRows.filter((r) => r.status === "Entered" || r.status === "Submitted" || r.status === "Locked").length;
  const absentCount = cadetRows.filter((r) => r.isAbsent).length;
  const atcCount = cadetRows.filter((r) => r.isAtc).length;
  const completedCount = enteredCount + absentCount + atcCount;
  const progressPercent = totalCadets > 0 ? Math.round((completedCount / totalCadets) * 100) : 0;

  return {
    activeTab,
    setActiveTab,
    stats,
    filters,
    handleFilterChange,
    assessment,
    cadetRows,
    filteredRows,
    paginatedRows,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalCadets,
    enteredCount,
    absentCount,
    atcCount,
    completedCount,
    progressPercent,
    isSaving,
    isSubmitting,
    hasUnsavedChanges,
    handleUpdateMark,
    handleSaveDraft,
    handleConfirmSubmit,
    handleCreateLock,
    handleUnlock,
    handleRequestCorrection,
    statusItems,
    corrections,
    locks,
    auditEvents,
    isSubmitModalOpen,
    setIsSubmitModalOpen,
    isImportModalOpen,
    setIsImportModalOpen,
    isLockModalOpen,
    setIsLockModalOpen,
    isCorrectionModalOpen,
    setIsCorrectionModalOpen,
    selectedCorrectionCadet,
    setSelectedCorrectionCadet,
    toastMessage,
    toastKind,
    showToast,
    assessmentOptions,
    selectedAssessmentId,
    selectAssessment,
    isLoading,
    loadError,
    refresh: loadData,
  };
}

