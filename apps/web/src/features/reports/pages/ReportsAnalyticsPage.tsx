import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BarChart3,
  FileText,
  UserCheck,
  Shield,
  BookOpen,
  Flame,
  Download,
  Lock,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
} from "lucide-react";
import {
  NdaPageShell,
  NdaHero,
  NdaKpiRow,
  ModuleNavigation,
  type ModuleTabItem,
} from "../../../components/NdaPageShell";
import { EmptyState, ghostBtn, inputCls } from "../../../components/NdaUi";
import { ReportFilterBar } from "../components/ReportFilterBar";
import { ReportViewer } from "../components/ReportViewer";
import { useReports } from "../hooks/useReports";
import {
  fetchReportPreview,
  exportReportFile,
  type ReportPreviewData,
} from "../services/reports.service";
import { apiRequest, errorMessage } from "../../../lib/api";
import type { ExportFormat } from "../types/reports.types";

type ReportsTabKey =
  | "centre"
  | "cadet-performance"
  | "squadron-merit"
  | "course-summary"
  | "torch-list";

const REPORT_TABS: ModuleTabItem<ReportsTabKey>[] = [
  { id: "centre", label: "Report Centre", crumb: "Report Centre", icon: BarChart3 },
  { id: "cadet-performance", label: "Cadet-wise Performance", crumb: "Cadet-wise Performance", icon: UserCheck },
  { id: "squadron-merit", label: "Squadron Merit Standing", crumb: "Squadron Merit Standing", icon: Shield },
  { id: "course-summary", label: "Course Master Summary", crumb: "Course Master Summary", icon: BookOpen },
  { id: "torch-list", label: "Torch List", crumb: "Torch List (Directive Review)", icon: Flame },
];

const LEGACY_TYPE_MAP: Record<string, ReportsTabKey> = {
  CADET_PERFORMANCE: "cadet-performance",
  SQUADRON_MERIT: "squadron-merit",
  COURSE_SUMMARY: "course-summary",
  TORCH_LIST: "torch-list",
};

const FORMATS: ExportFormat[] = ["PDF", "EXCEL", "WORD", "CSV", "HTML"];

export const ReportsAnalyticsPage: React.FC = () => {
  const { tab: routeTab } = useParams<{ tab?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeTab: ReportsTabKey = useMemo(() => {
    const legacy = searchParams.get("type");
    if (legacy && LEGACY_TYPE_MAP[legacy]) return LEGACY_TYPE_MAP[legacy];
    const raw = (routeTab || "centre").toLowerCase();
    if (raw === "cadet-performance") return "cadet-performance";
    if (raw === "squadron-merit") return "squadron-merit";
    if (raw === "course-summary") return "course-summary";
    if (raw === "torch-list") return "torch-list";
    return "centre";
  }, [routeTab, searchParams]);

  const {
    reports,
    stats,
    setSelectedReportId,
    runs,
    selectedRunId,
    setSelectedRunId,
    threshold,
    setThreshold,
    selectedCadetId: viewerCadetId,
    setSelectedCadetId: setViewerCadetId,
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
  } = useReports();

  const scopeLabels = useMemo(() => {
    const out: string[] = [];
    if (filters.academicYear) {
      const y = masterOptions.years.find((x) => x.id === filters.academicYear);
      if (y) out.push(`Year: ${y.label}`);
    }
    if (filters.stream) {
      const s = masterOptions.streams.find((x) => x.id === filters.stream);
      if (s) out.push(`Stream: ${s.name}`);
    }
    if (filters.course) {
      const c = masterOptions.courses.find((x) => x.id === filters.course);
      if (c) out.push(`Course: ${c.code}`);
    }
    if (filters.semester) {
      const sm = masterOptions.semesters.find((x) => x.id === filters.semester);
      if (sm) out.push(`Semester: ${sm.label}`);
    }
    if (filters.classGroup) {
      const cl = masterOptions.classes.find((x) => x.id === filters.classGroup);
      if (cl) out.push(`Class: ${cl.code}`);
    }
    if (filters.squadron) {
      const sq = masterOptions.squadrons.find((x) => x.id === filters.squadron);
      if (sq) out.push(`Squadron: ${sq.name}`);
    }
    return out;
  }, [filters, masterOptions]);

  // Dedicated workspace states for focused report tabs
  const [cadets, setCadets] = useState<{ id: string; academyNumber: string; fullName: string }[]>([]);
  const [cadetsError, setCadetsError] = useState<string | null>(null);
  const [selectedCadetId, setSelectedCadetId] = useState("");
  const [squadronMode, setSquadronMode] = useState<"squadron-wise" | "merit">("squadron-wise");
  const [courseMode, setCourseMode] = useState<"course-wise" | "end-of-term">("course-wise");

  const [wsPreview, setWsPreview] = useState<ReportPreviewData | null>(null);
  const [wsLoading, setWsLoading] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab !== "cadet-performance") return;
    let cancelled = false;
    setCadetsError(null);
    apiRequest<{ items?: { id: string; academyNumber: string; fullName: string }[] }>(
      "/api/v1/cadets?page=1&pageSize=200"
    )
      .then((res) => {
        if (!cancelled) setCadets(res.items ?? []);
      })
      .catch((err) => {
        if (!cancelled) setCadetsError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  // Load focused preview for cadet-performance / squadron-merit / course-summary
  const activeFocusedCode = useMemo(() => {
    if (activeTab === "cadet-performance") {
      if (!selectedCadetId) return null;
      return selectedRunId ? "cadet-wise" : "academic-history";
    }
    if (activeTab === "squadron-merit") return squadronMode;
    if (activeTab === "course-summary") return courseMode;
    return null;
  }, [activeTab, selectedCadetId, selectedRunId, squadronMode, courseMode]);

  useEffect(() => {
    if (!activeFocusedCode) {
      setWsPreview(null);
      setWsError(null);
      return;
    }
    if ((activeTab === "squadron-merit" || activeTab === "course-summary") && !selectedRunId) {
      setWsPreview(null);
      setWsError(null);
      return;
    }
    let cancelled = false;
    setWsLoading(true);
    setWsError(null);
    fetchReportPreview(activeFocusedCode, {
      runId: selectedRunId || undefined,
      cadetId: activeTab === "cadet-performance" ? selectedCadetId || undefined : undefined,
      courseId: filters.course || undefined,
      squadronId: filters.squadron || undefined,
      classGroupId: filters.classGroup || undefined,
      streamId: filters.stream || undefined,
      academicYearId: filters.academicYear || undefined,
      semesterId: filters.semester || undefined,
    })
      .then((res) => {
        if (!cancelled) setWsPreview(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setWsPreview(null);
          setWsError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setWsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFocusedCode, activeTab, selectedRunId, selectedCadetId, filters]);

  const handleFocusedExport = async (format: ExportFormat) => {
    if (!activeFocusedCode) return;
    try {
      showToast(`Exporting ${format} report...`);
      await exportReportFile(activeFocusedCode, format, {
        runId: selectedRunId || undefined,
        cadetId: activeTab === "cadet-performance" ? selectedCadetId || undefined : undefined,
        courseId: filters.course || undefined,
        squadronId: filters.squadron || undefined,
        classGroupId: filters.classGroup || undefined,
        streamId: filters.stream || undefined,
        academicYearId: filters.academicYear || undefined,
        semesterId: filters.semester || undefined,
      });
      showToast(`${format} report downloaded.`);
    } catch (err) {
      showToast(`Export failed: ${errorMessage(err)}`);
    }
  };

  const selectTab = (next: ReportsTabKey) => {
    navigate(next === "centre" ? "/reports/centre" : `/reports/${next}`);
  };

  const torchDef = reports.find((r) => r.code === "torch-list");
  const currentCrumb = REPORT_TABS.find((t) => t.id === activeTab)?.crumb ?? "Report Centre";

  return (
    <NdaPageShell crumbs={["Reports & Analytics", currentCrumb]}>
      {toastMessage && (
        <div role="status" className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40">
          {toastMessage}
        </div>
      )}

      <NdaHero
        icon={<BarChart3 />}
        title="Reports & Academic Analytics"
        subtitle="Generate statutory academic reports, cadet performance analyses, squadron standings, and official exports."
      />

      <NdaKpiRow
        loading={reports.length === 0 && !loadError}
        error={loadError}
        cards={[
          {
            title: "Available Reports",
            value: stats.availableReports,
            sub: "Enabled in live catalog",
            icon: <FileText className="w-5 h-5" />,
            iconBg: "bg-[#7A1526]",
            tint: "bg-[#FDF8F8]",
          },
          {
            title: "Compiled Result Runs",
            value: runs.length,
            sub: "Eligible for reporting",
            icon: <CheckCircle2 className="w-5 h-5" />,
            iconBg: "bg-[#1E7E34]",
            tint: "bg-[#F7FCF8]",
          },
          {
            title: "Policy-Blocked Reports",
            value: stats.policyBlockedReports,
            sub: "Awaiting NDA directives",
            icon: <Lock className="w-5 h-5" />,
            iconBg: "bg-[#B8860B]",
            tint: "bg-[#FFFDF7]",
          },
          {
            title: "Supported Export Formats",
            value: stats.exportFormatsSupported,
            sub: "PDF · XLSX · DOCX · CSV · HTML",
            icon: <FileSpreadsheet className="w-5 h-5" />,
            iconBg: "bg-[#1D4ED8]",
            tint: "bg-[#F6FAFF]",
          },
        ]}
      />

      <ModuleNavigation
        tabs={REPORT_TABS}
        activeTab={activeTab}
        onSelectTab={selectTab}
        ariaLabel="Reports and analytics sections"
      />

      <ReportFilterBar
        filters={filters}
        options={masterOptions}
        onFilterChange={handleFilterChange}
        onClearFilters={clearFilters}
      />

      {/* TAB 1: REPORT CENTRE */}
      {activeTab === "centre" && (
        <ReportViewer
          reports={reports}
          selectedReport={activeReport}
          onSelectReport={setSelectedReportId}
          onExport={handleExport}
          runs={runs}
          selectedRunId={selectedRunId}
          onSelectRunId={setSelectedRunId}
          threshold={threshold}
          onThresholdChange={setThreshold}
          cadets={masterOptions.cadets}
          selectedCadetId={viewerCadetId}
          onSelectCadetId={setViewerCadetId}
          scopeLabels={scopeLabels}
          previewData={previewData}
          previewLoading={previewLoading}
          previewError={previewError}
          onRetry={retryPreview}
          onClearFilters={clearFilters}
        />
      )}

      {/* TAB 2: CADET-WISE PERFORMANCE */}
      {activeTab === "cadet-performance" && (
        <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8DDCE] bg-[#FAF7F2] flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3 flex-1 min-w-0">
              <label className="block min-w-[240px] flex-1 max-w-sm">
                <span className="block text-[12px] font-semibold text-[#5C4533] mb-1">Select Cadet *</span>
                <select
                  value={selectedCadetId}
                  onChange={(e) => setSelectedCadetId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">
                    {cadets.length === 0 ? "No cadets registered yet" : "Choose a cadet..."}
                  </option>
                  {cadets.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.academyNumber} — {c.fullName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block min-w-[220px] flex-1 max-w-xs">
                <span className="block text-[12px] font-semibold text-[#5C4533] mb-1">
                  Result Run (optional — blank shows full published history)
                </span>
                <select
                  value={selectedRunId}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Published Academic History</option>
                  {runs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.scopeLabel} ({r.state})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={!selectedCadetId || wsLoading || !!wsError}
                  onClick={() => handleFocusedExport(fmt)}
                  className={`${ghostBtn} !h-8 !text-xs`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{fmt}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-5">
            {cadetsError ? (
              <EmptyState noun="cadet list" error={cadetsError} />
            ) : !selectedCadetId ? (
              <div className="py-12 text-center space-y-1.5">
                <UserCheck className="w-8 h-8 mx-auto text-[#B8A99A]" />
                <p className="font-serif font-bold text-base text-[#7A1526]">Select a Cadet to Inspect Performance</p>
                <p className="text-xs text-[#6B5B51] max-w-md mx-auto">
                  Choose a cadet above to load their subject marks, SGPA/CGPA, and published academic history from the backend.
                </p>
              </div>
            ) : wsLoading ? (
              <div className="h-32 rounded-lg bg-[#F1E9DD] animate-pulse" />
            ) : wsError ? (
              <EmptyState noun="cadet performance report" error={wsError} />
            ) : !wsPreview || wsPreview.rows.length === 0 ? (
              <EmptyState noun="performance records for this cadet" />
            ) : (
              <PreviewTable preview={wsPreview} />
            )}
          </div>
        </section>
      )}

      {/* TAB 3: SQUADRON MERIT STANDING */}
      {activeTab === "squadron-merit" && (
        <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8DDCE] bg-[#FAF7F2] flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block min-w-[240px]">
                <span className="block text-[12px] font-semibold text-[#5C4533] mb-1">Result Compilation Run *</span>
                <select
                  value={selectedRunId}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">
                    {runs.length === 0 ? "No result runs compiled yet" : "Select a result run..."}
                  </option>
                  {runs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.scopeLabel} ({r.state})
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSquadronMode("squadron-wise")}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold ${
                    squadronMode === "squadron-wise"
                      ? "bg-[#7A1526] text-white"
                      : "bg-white border border-[#D5C6B5] text-[#50131E]"
                  }`}
                >
                  Squadron-wise Performance
                </button>
                <button
                  type="button"
                  onClick={() => setSquadronMode("merit")}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold ${
                    squadronMode === "merit"
                      ? "bg-[#7A1526] text-white"
                      : "bg-white border border-[#D5C6B5] text-[#50131E]"
                  }`}
                >
                  Merit Standing
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={!selectedRunId || wsLoading || !!wsError}
                  onClick={() => handleFocusedExport(fmt)}
                  className={`${ghostBtn} !h-8 !text-xs`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{fmt}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-5">
            {!selectedRunId ? (
              <div className="py-12 text-center space-y-1.5">
                <Shield className="w-8 h-8 mx-auto text-[#B8A99A]" />
                <p className="font-serif font-bold text-base text-[#7A1526]">Select a Result Compilation Run</p>
                <p className="text-xs text-[#6B5B51] max-w-md mx-auto">
                  Squadron academic averages and merit standings are computed from compiled or published result runs.
                </p>
              </div>
            ) : wsLoading ? (
              <div className="h-32 rounded-lg bg-[#F1E9DD] animate-pulse" />
            ) : wsError ? (
              <EmptyState noun="squadron merit standing" error={wsError} />
            ) : !wsPreview || wsPreview.rows.length === 0 ? (
              <EmptyState noun="squadron standing records" />
            ) : (
              <PreviewTable preview={wsPreview} />
            )}
          </div>
        </section>
      )}

      {/* TAB 4: COURSE MASTER SUMMARY */}
      {activeTab === "course-summary" && (
        <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8DDCE] bg-[#FAF7F2] flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block min-w-[240px]">
                <span className="block text-[12px] font-semibold text-[#5C4533] mb-1">Result Compilation Run *</span>
                <select
                  value={selectedRunId}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">
                    {runs.length === 0 ? "No result runs compiled yet" : "Select a result run..."}
                  </option>
                  {runs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.scopeLabel} ({r.state})
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCourseMode("course-wise")}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold ${
                    courseMode === "course-wise"
                      ? "bg-[#7A1526] text-white"
                      : "bg-white border border-[#D5C6B5] text-[#50131E]"
                  }`}
                >
                  Course / Class Performance
                </button>
                <button
                  type="button"
                  onClick={() => setCourseMode("end-of-term")}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold ${
                    courseMode === "end-of-term"
                      ? "bg-[#7A1526] text-white"
                      : "bg-white border border-[#D5C6B5] text-[#50131E]"
                  }`}
                >
                  End-of-Term Result Sheet
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={!selectedRunId || wsLoading || !!wsError}
                  onClick={() => handleFocusedExport(fmt)}
                  className={`${ghostBtn} !h-8 !text-xs`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{fmt}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-5">
            {!selectedRunId ? (
              <div className="py-12 text-center space-y-1.5">
                <BookOpen className="w-8 h-8 mx-auto text-[#B8A99A]" />
                <p className="font-serif font-bold text-base text-[#7A1526]">Select a Result Compilation Run</p>
                <p className="text-xs text-[#6B5B51] max-w-md mx-auto">
                  Course master summaries and end-of-term result sheets require a compiled or published result run.
                </p>
              </div>
            ) : wsLoading ? (
              <div className="h-32 rounded-lg bg-[#F1E9DD] animate-pulse" />
            ) : wsError ? (
              <EmptyState noun="course master summary" error={wsError} />
            ) : !wsPreview || wsPreview.rows.length === 0 ? (
              <EmptyState noun="course summary records" />
            ) : (
              <PreviewTable preview={wsPreview} />
            )}
          </div>
        </section>
      )}

      {/* TAB 5: TORCH LIST (DIRECTIVE REVIEW) */}
      {activeTab === "torch-list" && (
        <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#231A17]">
                Torch List — Directive Review
              </h2>
              <p className="text-xs text-[#6B5B51] mt-0.5">
                Statutory Torch List generation is governed by official NDA Academic Council selection rules.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-sm">Policy Configuration Required (NDA Pending Decision #10)</p>
              <p>
                {torchDef?.blockedReason ||
                  "Torch List policy not supplied by NDA (pending decision #10). Generation and export remain disabled until the official eligibility criteria are configured in the backend."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap pt-1">
            {FORMATS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                disabled
                title="Disabled: Torch List policy not supplied by NDA"
                className={`${ghostBtn} !h-8 !text-xs`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Export {fmt}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </NdaPageShell>
  );
};

const PreviewTable: React.FC<{ preview: ReportPreviewData }> = ({ preview }) => (
  <div className="overflow-x-auto border border-[#E8DDCE] rounded-xl">
    <table className="w-full text-left border-collapse text-[13px]">
      <thead>
        <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
          {preview.columns.map((c) => (
            <th key={c.key} className="py-2.5 px-3 whitespace-nowrap">{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[#F0E6D8]">
        {preview.rows.map((row, idx) => (
          <tr key={idx} className={idx % 2 ? "bg-[#FCF9F5]" : "bg-white"}>
            {preview.columns.map((c) => (
              <td key={c.key} className="py-2.5 px-3 whitespace-nowrap">
                {row[c.key] == null || row[c.key] === "" ? "—" : String(row[c.key])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default ReportsAnalyticsPage;
