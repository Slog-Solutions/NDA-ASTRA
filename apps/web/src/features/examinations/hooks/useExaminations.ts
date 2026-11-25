import { useState, useEffect, useCallback } from "react";
import {
  ExamScheduleItem,
  ExamKpiStats,
  ExamFiltersState,
  ExamTabType,
  ExamTypeItem,
  AssessmentWeightageItem,
  SubjectMaxMarksItem,
  ExamStatusControlItem,
} from "../types/examination.types";
import {
  fetchExamKpiStats,
  fetchExamSchedules,
  fetchExamTypes,
  fetchAssessmentWeightages,
  fetchSubjectMaxMarks,
  fetchExamStatusControls,
  createExamSchedule,
  updateExamSchedule,
  deleteExamSchedule,
  updateExamStatus,
  type CreateScheduleInput,
} from "../services/examination.service";
import { errorMessage } from "../../../lib/api";

export function useExaminations(initialTab: ExamTabType = "schedule") {
  const [activeTab, setActiveTab] = useState<ExamTabType>(initialTab);

  const [stats, setStats] = useState<ExamKpiStats>({ examTypes: 0, scheduledExams: 0, ongoingExams: 0, completedExams: 0 });

  const EMPTY_FILTERS: ExamFiltersState = { academicYear: "", examType: "", stream: "", course: "", semester: "", status: "ALL", q: "", page: 1, pageSize: 10 };
  const [filters, setFilters] = useState<ExamFiltersState>(EMPTY_FILTERS);

  const [schedules, setSchedules] = useState<ExamScheduleItem[]>([]);
  const [totalSchedules, setTotalSchedules] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastKind, setToastKind] = useState<"success" | "error">("success");
  const [isLoading, setIsLoading] = useState(false);

  // Sub-modules state
  const [examTypes, setExamTypes] = useState<ExamTypeItem[]>([]);
  const [weightages, setWeightages] = useState<AssessmentWeightageItem[]>([]);
  const [maxMarksList, setMaxMarksList] = useState<SubjectMaxMarksItem[]>([]);
  const [statusControls, setStatusControls] = useState<ExamStatusControlItem[]>([]);

  // Selection & Modals state
  const [selectedSchedule, setSelectedSchedule] = useState<ExamScheduleItem | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string, kind: "success" | "error" = "success") => {
    setToastKind(kind);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), kind === "error" ? 7000 : 3500);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [statsData, scheduleData, typesData, weightData, marksData, statusData] =
        await Promise.all([
          fetchExamKpiStats(),
          fetchExamSchedules(filters),
          fetchExamTypes(),
          fetchAssessmentWeightages(),
          fetchSubjectMaxMarks(),
          fetchExamStatusControls(),
        ]);

      setStats(statsData);
      setSchedules(scheduleData.items);
      setTotalSchedules(scheduleData.total);
      setTotalPages(scheduleData.totalPages);
      setExamTypes(typesData);
      setWeightages(weightData);
      setMaxMarksList(marksData);
      setStatusControls(statusData);
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err, "Could not load examination data"));
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFilterChange = (key: keyof ExamFiltersState, value: string | number) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? Number(value) : 1,
    }));
  };

  const handleResetFilters = () => setFilters(EMPTY_FILTERS);

  /** Resolves the real examination-type id from the master list; never guesses. */
  const resolveExamTypeId = (data: Partial<ExamScheduleItem> & Partial<CreateScheduleInput>): string | undefined => {
    if (data.examTypeId) return data.examTypeId;
    const wanted = (data.examType ?? "").toLowerCase();
    const hits = examTypes.filter((t) => t.status === "ACTIVE" && wanted && t.name.toLowerCase().includes(wanted.split(" ")[0]!));
    return hits.length === 1 ? hits[0]!.id : undefined;
  };

  const handleSaveSchedule = async (data: Partial<ExamScheduleItem> & Partial<CreateScheduleInput>): Promise<boolean> => {
    try {
      const m = /(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/.exec(data.time ?? "");
      const startTime = data.startTime ?? m?.[1] ?? "";
      const endTime = data.endTime ?? m?.[2] ?? "";
      if (selectedSchedule && isEditModalOpen) {
        const reason = window.prompt("Reason for changing this schedule (required if it is already published):") ?? undefined;
        await updateExamSchedule(selectedSchedule.id, { ...data, startTime, endTime, ...(reason ? { reason } : {}) });
        showToast("Examination schedule updated.");
      } else {
        const examTypeId = resolveExamTypeId(data);
        if (!examTypeId) throw new Error("Select an examination type from the list.");
        await createExamSchedule({ ...data, examTypeId, startTime, endTime });
        showToast("Examination schedule created.");
      }
      setIsScheduleModalOpen(false);
      setIsEditModalOpen(false);
      setSelectedSchedule(null);
      await loadData(); // show what the server actually stored
      return true;
    } catch (err) {
      showToast(`Not saved: ${errorMessage(err)}`, "error");
      return false;
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    const reason = window.prompt("Reason for removing this schedule (recorded in the audit log):");
    if (!reason || reason.trim().length < 5) {
      if (reason !== null) showToast("A reason of at least 5 characters is required.", "error");
      return;
    }
    try {
      await deleteExamSchedule(id, reason.trim());
      showToast("Examination schedule removed.");
      await loadData();
    } catch (err) {
      showToast(`Not removed: ${errorMessage(err)}`, "error");
    }
  };

  const handleUpdateStatus = async (id: string, status: ExamScheduleItem["status"], notes?: string) => {
    try {
      await updateExamStatus(id, status, notes);
      showToast(`Status changed to ${status}.`);
      await loadData();
    } catch (err) {
      showToast(`Status not changed: ${errorMessage(err)}`, "error");
    }
  };

  return {
    activeTab,
    setActiveTab,
    stats,
    filters,
    schedules,
    totalSchedules,
    totalPages,
    isLoading,
    examTypes,
    weightages,
    maxMarksList,
    statusControls,
    selectedSchedule,
    setSelectedSchedule,
    isScheduleModalOpen,
    setIsScheduleModalOpen,
    isEditModalOpen,
    setIsEditModalOpen,
    isDetailDrawerOpen,
    setIsDetailDrawerOpen,
    isImportModalOpen,
    setIsImportModalOpen,
    toastMessage,
    toastKind,
    loadError,
    showToast,
    handleFilterChange,
    handleResetFilters,
    handleSaveSchedule,
    handleDeleteSchedule,
    handleUpdateStatus,
    refresh: loadData,
  };
}
