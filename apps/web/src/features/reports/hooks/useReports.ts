import { useState, useEffect, useCallback } from "react";
import {
  ReportDefinition,
  ReportKpiStats,
  ReportFilterState,
  ExportFormat,
} from "../types/reports.types";
import {
  fetchReportsRegistry,
  fetchReportsKpiStats,
  exportReportFile,
} from "../services/reports.service";

export function useReports() {
  const [reports, setReports] = useState<ReportDefinition[]>([]);
  const [stats, setStats] = useState<ReportKpiStats>({
    availableReports: 7,
    generatedThisTerm: 42,
    policyBlockedReports: 2,
    exportFormatsSupported: 5,
  });

  const [selectedReportId, setSelectedReportId] = useState<string>("rep-merit-overall");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const [filters, setFilters] = useState<ReportFilterState>({
    academicYear: "2025 – 2026",
    course: "Course 154",
    stream: "B.Sc. (Computer Science)",
    semester: "II",
    squadron: "All Squadrons",
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = useCallback(async () => {
    try {
      const [rData, sData] = await Promise.all([
        fetchReportsRegistry(),
        fetchReportsKpiStats(),
      ]);
      setReports(rData);
      setStats(sData);
    } catch (err) {
      console.error("Error loading reports registry:", err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFilterChange = (key: keyof ReportFilterState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleExport = (report: ReportDefinition, format: ExportFormat) => {
    if (report.isPolicyBlocked) {
      showToast(`Export blocked: ${report.blockedReason}`);
      return;
    }
    exportReportFile(report.title, format);
    showToast(`Generating ${format} document for ${report.title}...`);
  };

  const activeReport = reports.find((r) => r.id === selectedReportId) || reports[0];

  return {
    reports,
    stats,
    selectedReportId,
    setSelectedReportId,
    selectedCategory,
    setSelectedCategory,
    filters,
    handleFilterChange,
    handleExport,
    activeReport,
    toastMessage,
    showToast,
  };
}
