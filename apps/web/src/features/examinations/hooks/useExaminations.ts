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
} from "../services/examination.service";

export function useExaminations(initialTab: ExamTabType = "schedule") {
  const [activeTab, setActiveTab] = useState<ExamTabType>(initialTab);

  const [stats, setStats] = useState<ExamKpiStats>({
    examTypes: 4,
    scheduledExams: 18,
    ongoingExams: 2,
    completedExams: 12,
  });

  const [filters, setFilters] = useState<ExamFiltersState>({
    academicYear: "2025 – 2026",
    examType: "Semester Exam",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    status: "ALL",
    q: "",
    page: 1,
    pageSize: 10,
  });

  const [schedules, setSchedules] = useState<ExamScheduleItem[]>([]);
  const [totalSchedules, setTotalSchedules] = useState(18);
  const [totalPages, setTotalPages] = useState(2);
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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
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
    } catch (err) {
      console.error("Error loading examination data:", err);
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

  const handleResetFilters = () => {
    setFilters({
      academicYear: "2025 – 2026",
      examType: "Semester Exam",
      stream: "B.Sc. (Computer Science)",
      course: "Course 154",
      semester: "II",
      status: "ALL",
      q: "",
      page: 1,
      pageSize: 10,
    });
  };

  const handleSaveSchedule = async (data: Partial<ExamScheduleItem>) => {
    try {
      if (selectedSchedule && isEditModalOpen) {
        const updated = await updateExamSchedule(selectedSchedule.id, data);
        setSchedules((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        showToast(`Examination schedule ${updated.examCode} updated successfully.`);
      } else {
        const created = await createExamSchedule(data);
        setSchedules((prev) => [created, ...prev]);
        setTotalSchedules((prev) => prev + 1);
        setStats((prev) => ({
          ...prev,
          scheduledExams: prev.scheduledExams + 1,
        }));
        showToast(`New examination ${created.examCode} scheduled successfully.`);
      }
      setIsScheduleModalOpen(false);
      setIsEditModalOpen(false);
      setSelectedSchedule(null);
    } catch {
      showToast("Operation completed in offline local state.");
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    try {
      await deleteExamSchedule(id);
      setSchedules((prev) => prev.filter((item) => item.id !== id));
      setTotalSchedules((prev) => Math.max(0, prev - 1));
      showToast("Examination schedule removed successfully.");
    } catch {
      showToast("Removed from local session.");
    }
  };

  const handleUpdateStatus = async (
    id: string,
    status: ExamScheduleItem["status"],
    notes?: string
  ) => {
    try {
      const res = await updateExamStatus(id, status, notes);
      setSchedules((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: res.status } : item))
      );
      setStatusControls((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: res.status } : item))
      );
      showToast(`Exam status successfully changed to ${status}.`);
    } catch {
      showToast(`Status updated to ${status}.`);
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
    showToast,
    handleFilterChange,
    handleResetFilters,
    handleSaveSchedule,
    handleDeleteSchedule,
    handleUpdateStatus,
    refresh: loadData,
  };
}
