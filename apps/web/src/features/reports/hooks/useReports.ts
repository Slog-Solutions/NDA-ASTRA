import { useState, useEffect, useCallback } from "react";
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
  ReportPreviewData,
} from "../services/reports.service";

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
  const [runs, setRuns] = useState<{ id: string; scopeLabel: string; state: string }[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [threshold, setThreshold] = useState<string>("");

  const [previewData, setPreviewData] = useState<ReportPreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<ReportFilterState>({
    academicYear: "",
    course: "",
    stream: "",
    semester: "",
    squadron: "",
  });

  const [masterOptions, setMasterOptions] = useState<{
    years: { id: string; label: string }[];
    courses: { id: string; code: string; name: string; streamId?: string }[];
    streams: { id: string; code: string; name: string }[];
    semesters: { id: string; label: string; academicYearId?: string }[];
    squadrons: { id: string; code: string; name: string }[];
  }>({ years: [], courses: [], streams: [], semesters: [], squadrons: [] });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const failed: string[] = [];
      const getM = <T,>(path: string) =>
        apiRequest<{ items?: T[] }>(`/api/v1/masters/${path}?pageSize=200`)
          .then((r) => r.items ?? [])
          .catch(() => { failed.push(path); return [] as T[]; });
      const [rData, runsRes, years, courses, streams, semesters, squadrons] = await Promise.all([
        fetchReportsRegistry(),
        apiRequest<{ items?: any[] }>("/api/v1/results?page=1&pageSize=50").catch(() => { failed.push("result runs"); return { items: [] as any[] }; }),
        getM<{ id: string; label: string }>("academic-years"),
        getM<{ id: string; code: string; name: string; streamId?: string }>("courses"),
        getM<{ id: string; code: string; name: string }>("academic-streams"),
        getM<{ id: string; label: string; academicYearId?: string }>("semesters"),
        getM<{ id: string; code: string; name: string }>("squadrons"),
      ]);
      if (failed.length) setLoadError(`Could not load filter data: ${failed.join(", ")}. Empty selectors mean unavailable, not none.`);
      setMasterOptions({ years, courses, streams, semesters, squadrons });
      const sData = await fetchReportsKpiStats(rData);
      setReports(rData);
      setStats(sData);
      const runItems = (runsRes.items ?? []).map((r) => ({
        id: r.id,
        scopeLabel: r.scopeLabel || r.id,
        state: r.state,
      }));
      setRuns(runItems);
      if (runItems[0] && !selectedRunId) setSelectedRunId(runItems[0].id);
      if (rData[0] && !selectedReportId) setSelectedReportId(rData[0].id);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, [selectedReportId, selectedRunId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeReport = reports.find((r) => r.id === selectedReportId) || reports[0];

  useEffect(() => {
    if (!activeReport || activeReport.isPolicyBlocked) {
      setPreviewData(null);
      setPreviewError(null);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);
    fetchReportPreview(activeReport.code, {
      runId: selectedRunId || undefined,
      threshold: threshold || undefined,
    })
      .then((res) => {
        if (!cancelled) setPreviewData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setPreviewData(null);
          setPreviewError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeReport, selectedRunId, threshold]);

  const handleFilterChange = (key: keyof ReportFilterState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleExport = async (report: ReportDefinition, format: ExportFormat) => {
    if (report.isPolicyBlocked) {
      showToast(`Export blocked: ${report.blockedReason}`);
      return;
    }
    try {
      showToast(`Downloading ${format} report for ${report.title}...`);
      await exportReportFile(report.code, format, {
        runId: selectedRunId || undefined,
        threshold: threshold || undefined,
      });
      showToast(`${format} report downloaded.`);
    } catch (err) {
      showToast(`Export failed: ${errorMessage(err)}`);
    }
  };

  return {
    reports,
    stats,
    selectedReportId,
    setSelectedReportId,
    selectedCategory,
    setSelectedCategory,
    runs,
    selectedRunId,
    setSelectedRunId,
    threshold,
    setThreshold,
    previewData,
    previewLoading,
    previewError,
    loadError,
    filters,
    masterOptions,
    handleFilterChange,
    handleExport,
    activeReport,
    toastMessage,
    showToast,
  };
}
