import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { apiRequest, errorMessage } from "../../../lib/api";
import {
  ReportDefinition,
  ReportKpiStats,
  ReportFilterState,
  ExportFormat,
} from "../types/reports.types";
import {
  fetchReportsRegistry,
  fetchReportsKpiStats,
  fetchReportPreview,
  exportReportFile,
  type ReportPreviewData,
  type ReportQueryParams,
} from "../services/reports.service";

export interface ResultRunOption {
  id: string;
  scopeLabel: string;
  state: string;
  courseId?: string | null;
  semesterId?: string | null;
  classGroupId?: string | null;
}

export function useReports() {
  const [reports, setReports] = useState<ReportDefinition[]>([]);
  const [stats, setStats] = useState<ReportKpiStats>({
    availableReports: 0,
    generatedThisTerm: 0,
    policyBlockedReports: 0,
    exportFormatsSupported: 5,
  });

  const [selectedReportId, setSelectedReportId] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [runs, setRuns] = useState<ResultRunOption[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [threshold, setThreshold] = useState<string>("");
  const [selectedCadetId, setSelectedCadetId] = useState<string>("");

  const [previewData, setPreviewData] = useState<ReportPreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const reqSeqRef = useRef(0);

  const [filters, setFilters] = useState<ReportFilterState>({
    academicYear: "",
    course: "",
    stream: "",
    semester: "",
    classGroup: "",
    squadron: "",
  });

  const [masterOptions, setMasterOptions] = useState<{
    years: { id: string; label: string; isCurrent?: boolean }[];
    courses: { id: string; code: string; name: string; streamId?: string }[];
    streams: { id: string; code: string; name: string }[];
    semesters: { id: string; label: string; academicYearId?: string }[];
    classes: { id: string; code: string; name: string; courseId?: string; semesterId?: string | null }[];
    squadrons: { id: string; code: string; name: string }[];
    cadets: { id: string; academyNumber: string; fullName: string; courseId?: string | null; squadronId?: string | null }[];
  }>({ years: [], courses: [], streams: [], semesters: [], classes: [], squadrons: [], cadets: [] });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  }, []);

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const failed: string[] = [];
      const getM = <T,>(path: string) =>
        apiRequest<{ items?: T[] }>(`/api/v1/masters/${path}?pageSize=200`)
          .then((r) => r.items ?? [])
          .catch(() => {
            failed.push(path);
            return [] as T[];
          });
      const [rData, runsRes, years, courses, streams, semesters, classes, squadrons, cadetsRes] = await Promise.all([
        fetchReportsRegistry(),
        apiRequest<{ items?: any[] }>("/api/v1/results?page=1&pageSize=100").catch(() => {
          failed.push("result runs");
          return { items: [] as any[] };
        }),
        getM<{ id: string; label: string; isCurrent?: boolean }>("academic-years"),
        getM<{ id: string; code: string; name: string; streamId?: string }>("courses"),
        getM<{ id: string; code: string; name: string }>("academic-streams"),
        getM<{ id: string; label: string; academicYearId?: string }>("semesters"),
        getM<{ id: string; code: string; name: string; courseId?: string; semesterId?: string | null }>("classes"),
        getM<{ id: string; code: string; name: string }>("squadrons"),
        apiRequest<{ items?: { id: string; academyNumber: string; fullName: string; courseId?: string | null; squadronId?: string | null }[] }>(
          "/api/v1/cadets?page=1&pageSize=200"
        ).catch(() => ({ items: [] })),
      ]);

      if (failed.length) {
        setLoadError(`Could not load filter data: ${failed.join(", ")}.`);
      }

      setMasterOptions({
        years,
        courses,
        streams,
        semesters,
        classes,
        squadrons,
        cadets: cadetsRes.items ?? [],
      });

      const sData = await fetchReportsKpiStats(rData);
      setReports(rData);
      setStats(sData);

      const runItems: ResultRunOption[] = (runsRes.items ?? []).map((r) => ({
        id: r.id,
        scopeLabel: r.scopeLabel || r.id,
        state: r.state,
        courseId: r.courseId ?? r.classGroup?.courseId ?? null,
        semesterId: r.semesterId ?? r.classGroup?.semesterId ?? null,
        classGroupId: r.classGroupId ?? null,
      }));
      setRuns(runItems);
      setSelectedRunId((prev) => prev || runItems[0]?.id || "");
      setSelectedReportId((prev) => prev || rData[0]?.id || "");
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Compatible Result Runs for the selected course / semester / classGroup
  const compatibleRuns = useMemo(() => {
    return runs.filter((r) => {
      if (filters.course && r.courseId && r.courseId !== filters.course) return false;
      if (filters.semester && r.semesterId && r.semesterId !== filters.semester) return false;
      if (filters.classGroup && r.classGroupId && r.classGroupId !== filters.classGroup) return false;
      return true;
    });
  }, [runs, filters.course, filters.semester, filters.classGroup]);

  // Automatically clear or switch incompatible selectedRunId when course/semester/classGroup changes
  useEffect(() => {
    if (!selectedRunId) {
      if (compatibleRuns[0]) setSelectedRunId(compatibleRuns[0].id);
      return;
    }
    const stillValid = compatibleRuns.some((r) => r.id === selectedRunId);
    if (!stillValid) {
      setSelectedRunId(compatibleRuns[0]?.id ?? "");
    }
  }, [compatibleRuns, selectedRunId]);

  const activeReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) || reports[0],
    [reports, selectedReportId]
  );

  // Build exact API query params scoped to the active report + cohort filters
  const buildQueryParams = useCallback(
    (rep: ReportDefinition): ReportQueryParams => {
      const needsRun = Boolean(rep.needsRun);
      const needsThreshold = Boolean(rep.needs?.includes("threshold"));
      const needsCadet = Boolean(rep.needs?.includes("cadetId"));

      return {
        courseId: filters.course || undefined,
        squadronId: filters.squadron || undefined,
        classGroupId: filters.classGroup || undefined,
        streamId: filters.stream || undefined,
        academicYearId: filters.academicYear || undefined,
        semesterId: filters.semester || undefined,
        runId: needsRun ? selectedRunId || undefined : undefined,
        threshold: needsThreshold ? threshold || undefined : undefined,
        cadetId: needsCadet ? selectedCadetId || undefined : undefined,
      };
    },
    [filters, selectedRunId, threshold, selectedCadetId]
  );

  useEffect(() => {
    if (!activeReport || activeReport.isPolicyBlocked) {
      setPreviewData(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    if (activeReport.needsRun && !selectedRunId) {
      setPreviewData(null);
      setPreviewError(
        compatibleRuns.length === 0
          ? "No compiled or published result run matches the selected course/semester scope."
          : "Select a result run to preview this report."
      );
      setPreviewLoading(false);
      return;
    }

    if (activeReport.needs?.includes("threshold") && !threshold.trim()) {
      setPreviewData(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    if (activeReport.needs?.includes("cadetId") && !selectedCadetId) {
      setPreviewData(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    const seq = ++reqSeqRef.current;
    setPreviewLoading(true);
    setPreviewError(null);

    fetchReportPreview(activeReport.code, buildQueryParams(activeReport))
      .then((res) => {
        if (seq === reqSeqRef.current) setPreviewData(res);
      })
      .catch((err) => {
        if (seq === reqSeqRef.current) {
          setPreviewData(null);
          setPreviewError(errorMessage(err));
        }
      })
      .finally(() => {
        if (seq === reqSeqRef.current) setPreviewLoading(false);
      });
  }, [activeReport, buildQueryParams, compatibleRuns.length, selectedRunId, threshold, selectedCadetId, refreshTick]);

  const handleFilterChange = useCallback((key: keyof ReportFilterState, value: string) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "academicYear") {
        next.semester = "";
        next.classGroup = "";
      }
      if (key === "stream") {
        next.course = "";
        next.classGroup = "";
      }
      if (key === "course" || key === "semester") {
        next.classGroup = "";
      }
      return next;
    });
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({
      academicYear: "",
      course: "",
      stream: "",
      semester: "",
      classGroup: "",
      squadron: "",
    });
  }, []);

  const retryPreview = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  const handleExport = useCallback(
    async (report: ReportDefinition, format: ExportFormat) => {
      if (report.isPolicyBlocked) {
        showToast(`Export blocked: ${report.blockedReason}`);
        return;
      }
      try {
        showToast(`Downloading ${format} report for ${report.title}...`);
        await exportReportFile(report.code, format, buildQueryParams(report));
        showToast(`${format} report downloaded.`);
      } catch (err) {
        showToast(`Export failed: ${errorMessage(err)}`);
      }
    },
    [buildQueryParams, showToast]
  );

  return {
    reports,
    stats,
    selectedReportId,
    setSelectedReportId,
    selectedCategory,
    setSelectedCategory,
    runs: compatibleRuns,
    allRunsCount: runs.length,
    selectedRunId,
    setSelectedRunId,
    threshold,
    setThreshold,
    selectedCadetId,
    setSelectedCadetId,
    previewData,
    previewLoading,
    previewError,
    loadError,
    filters,
    masterOptions,
    handleFilterChange,
    clearFilters,
    retryPreview,
    handleExport,
    activeReport,
    toastMessage,
    showToast,
  };
}
