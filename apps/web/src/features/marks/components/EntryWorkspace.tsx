import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Award,
  Download,
  Upload,
  Search,
  Save,
  Send,
  AlertTriangle,
  Lock,
  Info,
  ArrowLeft,
  ChevronRight,
  Calendar,
} from "lucide-react";
import type {
  AssessmentLite,
  EntryStatus,
  MarksSnapshot,
  Roster,
  RosterRow,
  StatusRow,
} from "../types/marks.types";
import {
  fetchEntryStatus,
  fetchRoster,
  fetchStatusRows,
  requestCorrection,
  saveDraft,
  submitMarks,
  type DraftEntry,
} from "../services/marks.service";
import { ApiException, errorMessage } from "../../../lib/api";
import { istDate, istDateTime } from "../../../lib/ist";
import {
  CadetLikeAvatar,
  FieldLabel,
  NotConfigured,
  Overlay,
  Pager,
  downloadCsv,
  ghostBtn,
  inputCls,
  primaryBtn,
} from "../../../components/NdaUi";
import { WorklistFilterBar, type ActiveFilterChip, type QuickViewTab } from "../../../components/WorklistFilterBar";
import { BulkMarksImportModal } from "./BulkMarksImportModal";

interface Props {
  snap: MarksSnapshot | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  canEnter: boolean;
  canEnterAdmin?: boolean;
  canSubmit: boolean;
  canCorrect: boolean;
  onDirtyChange: (dirty: boolean) => void;
}

interface Edit {
  marks: string;
  absent: boolean;
  atc: boolean;
}
const persisted = (r: RosterRow): Edit => ({
  marks: r.entry?.marks == null ? "" : String(r.entry.marks),
  absent: !!r.entry?.isAbsent,
  atc: !!r.entry?.isAtc,
});
const same = (a: Edit, b: Edit) =>
  a.marks.trim() === b.marks.trim() && a.absent === b.absent && a.atc === b.atc;

const checkMarks = (e: Edit, max: number): string | null => {
  if (e.absent || e.atc) return e.marks.trim() ? "Marks must be blank for Absent / ATC" : null;
  const s = e.marks.trim();
  if (s === "") return null;
  if (!/^-?\d+(\.\d+)?$/.test(s)) return "Enter a number";
  const n = Number(s);
  if (n < 0) return "Cannot be negative";
  if (n > max) return `Above the maximum of ${max}`;
  return null;
};

type RowState = "LOCKED" | "SUBMITTED" | "ABSENT" | "ATC" | "DRAFT" | "NONE";
const rowState = (r: RosterRow): RowState => {
  const e = r.entry;
  if (!e) return "NONE";
  if (e.status === "LOCKED") return "LOCKED";
  if (e.status === "SUBMITTED") return "SUBMITTED";
  if (e.isAbsent) return "ABSENT";
  if (e.isAtc) return "ATC";
  return e.marks === null ? "NONE" : "DRAFT";
};
const PILL: Record<RowState, [string, string]> = {
  NONE: ["Not entered", "bg-[#F1F1F1] text-[#555] border-[#DDD]"],
  DRAFT: ["Draft saved", "bg-[#E8EEF9] text-[#1E4E8C] border-[#D2DEF2]"],
  SUBMITTED: ["Submitted", "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]"],
  LOCKED: ["Locked", "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]"],
  ABSENT: ["Absent", "bg-[#FBF3DF] text-[#6B4E12] border-[#E6D3A6]"],
  ATC: ["ATC", "bg-[#F5E6EA] text-[#7A1526] border-[#E5C3CB]"],
};

type QuickViewKey =
  | "needs_attention"
  | "concluded"
  | "open"
  | "in_progress"
  | "submitted"
  | "locked"
  | "all";

interface WorklistPrefs {
  quickView: QuickViewKey;
  search: string;
  year: string;
  stream: string;
  course: string;
  semester: string;
  exam: string;
  subject: string;
  page: number;
}

const PREF_KEY = "nda.marks.worklist.v1";
const DEFAULT_PREFS: WorklistPrefs = {
  quickView: "needs_attention",
  search: "",
  year: "ALL",
  stream: "ALL",
  course: "ALL",
  semester: "ALL",
  exam: "ALL",
  subject: "ALL",
  page: 1,
};

function loadPrefs(): WorklistPrefs {
  try {
    const raw = sessionStorage.getItem(PREF_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const EntryWorkspace: React.FC<Props> = ({
  snap,
  loading,
  error,
  onRetry,
  onChanged,
  canEnter,
  canEnterAdmin = false,
  canSubmit,
  canCorrect,
  onDirtyChange,
}) => {
  const [params, setParams] = useSearchParams();
  const [assessmentId, setAssessmentId] = useState<string>(params.get("assessment") ?? "");
  const [prefs, setPrefs] = useState<WorklistPrefs>(loadPrefs);
  const [workPageSize, setWorkPageSize] = useState(15);
  const [statusRows, setStatusRows] = useState<Map<string, StatusRow>>(new Map());
  const [statusLoading, setStatusLoading] = useState(false);

  const [roster, setRoster] = useState<Roster | null>(null);
  const [status, setStatus] = useState<EntryStatus | null>(null);
  const [ctxError, setCtxError] = useState<string | null>(null);
  const [ctxLoading, setCtxLoading] = useState(false);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [rowErrs, setRowErrs] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitDlg, setSubmitDlg] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [corr, setCorr] = useState<RosterRow | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const seq = useRef(0);
  const inputs = useRef<Map<string, HTMLInputElement>>(new Map());

  useEffect(() => {
    try {
      sessionStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch {}
  }, [prefs]);

  useEffect(() => {
    const pId = params.get("assessment") ?? "";
    if (pId && pId !== assessmentId) setAssessmentId(pId);
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load live status rows for worklist completion & state indicators
  useEffect(() => {
    if (!snap || snap.assessments.length === 0) {
      setStatusRows(new Map());
      return;
    }
    let live = true;
    setStatusLoading(true);
    void fetchStatusRows(snap.assessments)
      .then((rows) => {
        if (!live) return;
        setStatusRows(new Map(rows.map((r) => [r.assessment.id, r])));
      })
      .finally(() => {
        if (live) setStatusLoading(false);
      });
    return () => {
      live = false;
    };
  }, [snap]);

  const dirty = Object.keys(edits).length > 0;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
  const guard = (fn: () => void) => {
    if (!dirty || window.confirm("You have unsaved marks. Discard them?")) {
      setEdits({});
      setRowErrs({});
      fn();
    }
  };

  const selectedAssessment: AssessmentLite | null = useMemo(
    () => snap?.assessments.find((a) => a.id === assessmentId) ?? null,
    [snap, assessmentId]
  );

  const loadContext = useCallback(async (id: string) => {
    const my = ++seq.current;
    setCtxLoading(true);
    setCtxError(null);
    try {
      const [r, s] = await Promise.all([fetchRoster(id), fetchEntryStatus(id)]);
      if (my !== seq.current) return;
      setRoster(r);
      setStatus(s);
    } catch (e) {
      if (my !== seq.current) return;
      setRoster(null);
      setStatus(null);
      setCtxError(errorMessage(e, "Could not load this assessment"));
    } finally {
      if (my === seq.current) setCtxLoading(false);
    }
  }, []);

  useEffect(() => {
    setRoster(null);
    setStatus(null);
    setEdits({});
    setRowErrs({});
    setSelected(new Set());
    setPage(1);
    setQ("");
    setNotice(null);
    if (assessmentId) void loadContext(assessmentId);
  }, [assessmentId, loadContext]);

  const consistent =
    !!roster &&
    !!selectedAssessment &&
    roster.assessment.id === selectedAssessment.id &&
    status?.assessmentId === selectedAssessment.id;

  const pickAssessment = (id: string) =>
    guard(() => {
      setAssessmentId(id);
      setParams(id ? { assessment: id } : {}, { replace: true });
    });

  const backToWorklist = () =>
    guard(() => {
      setAssessmentId("");
      setParams({}, { replace: true });
    });

  /* ───── Worklist classification & filtering ───── */
  const classifyAssessment = useCallback(
    (a: AssessmentLite) => {
      const sr = statusRows.get(a.id)?.status ?? null;
      const isLocked = sr?.lock.locked || a.status === "LOCKED";
      const isSubmitted = !!sr && (sr.submitted > 0 || !!sr.submittedAt) && !isLocked;
      const isInProgress =
        !isLocked &&
        !isSubmitted &&
        (sr ? sr.drafts > 0 || (sr.entered > 0 && sr.entered < sr.rosterSize) : a.marksCount > 0);
      const isConcluded = !!a.scheduleEndsAt && new Date(a.scheduleEndsAt).getTime() < Date.now();
      const isOpen = a.status === "OPEN" && !isLocked;
      const needsAttention = !isLocked && !isSubmitted && (isOpen || isInProgress || isConcluded || canEnter);

      return { sr, isLocked, isSubmitted, isInProgress, isConcluded, isOpen, needsAttention };
    },
    [statusRows, canEnter]
  );

  // Scope by universal search + academic year + optional filters (before quickView tab)
  const baseFiltered = useMemo(() => {
    const qNorm = prefs.search.trim().toLowerCase();
    return (snap?.assessments ?? []).filter((a) => {
      if (prefs.year !== "ALL" && a.academicYearId !== prefs.year) return false;
      if (prefs.stream !== "ALL" && a.streamId !== prefs.stream) return false;
      if (prefs.course !== "ALL" && a.courseId !== prefs.course) return false;
      if (prefs.semester !== "ALL" && a.semesterId !== prefs.semester) return false;
      if (prefs.exam !== "ALL" && a.examTypeId !== prefs.exam) return false;
      if (prefs.subject !== "ALL" && a.subjectId !== prefs.subject) return false;
      if (qNorm) {
        const hay = `${a.id} ${a.title} ${a.subjectCode} ${a.subjectName} ${a.courseCode ?? ""} ${a.classCode} ${a.className} ${a.examTypeName} ${a.streamName ?? ""}`.toLowerCase();
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }, [snap?.assessments, prefs]);

  const quickViewCounts = useMemo(() => {
    const counts: Record<QuickViewKey, number> = {
      needs_attention: 0,
      concluded: 0,
      open: 0,
      in_progress: 0,
      submitted: 0,
      locked: 0,
      all: baseFiltered.length,
    };
    for (const a of baseFiltered) {
      const c = classifyAssessment(a);
      if (c.needsAttention) counts.needs_attention++;
      if (c.isConcluded) counts.concluded++;
      if (c.isOpen) counts.open++;
      if (c.isInProgress) counts.in_progress++;
      if (c.isSubmitted) counts.submitted++;
      if (c.isLocked) counts.locked++;
    }
    return counts;
  }, [baseFiltered, classifyAssessment]);

  const worklistRows = useMemo(() => {
    const filtered = baseFiltered.filter((a) => {
      const c = classifyAssessment(a);
      switch (prefs.quickView) {
        case "needs_attention":
          return c.needsAttention;
        case "concluded":
          return c.isConcluded;
        case "open":
          return c.isOpen;
        case "in_progress":
          return c.isInProgress;
        case "submitted":
          return c.isSubmitted;
        case "locked":
          return c.isLocked;
        default:
          return true;
      }
    });
    // Prioritize: concluded with pending -> in progress -> open -> rest
    return [...filtered].sort((a, b) => {
      const ca = classifyAssessment(a);
      const cb = classifyAssessment(b);
      const score = (c: ReturnType<typeof classifyAssessment>) =>
        (c.isConcluded && !c.isSubmitted && !c.isLocked ? 0 : 10) +
        (c.isInProgress ? 0 : 5) +
        (c.isOpen ? 0 : 3) +
        (c.isLocked ? 20 : 0);
      return score(ca) - score(cb);
    });
  }, [baseFiltered, prefs.quickView, classifyAssessment]);

  const workTotalPages = Math.max(1, Math.ceil(worklistRows.length / workPageSize));
  const workPg = Math.min(prefs.page, workTotalPages);
  const workSlice = worklistRows.slice((workPg - 1) * workPageSize, workPg * workPageSize);

  const quickTabs: QuickViewTab<QuickViewKey>[] = [
    { key: "needs_attention", label: "Needs Attention", count: quickViewCounts.needs_attention },
    { key: "concluded", label: "Recently Concluded", count: quickViewCounts.concluded },
    { key: "open", label: "Open for Entry", count: quickViewCounts.open },
    { key: "in_progress", label: "In Progress", count: quickViewCounts.in_progress },
    { key: "submitted", label: "Submitted", count: quickViewCounts.submitted },
    { key: "locked", label: "Locked", count: quickViewCounts.locked },
    { key: "all", label: "All Assessments", count: quickViewCounts.all },
  ];

  const chips: ActiveFilterChip[] = useMemo(() => {
    const out: ActiveFilterChip[] = [];
    const setP = (k: keyof WorklistPrefs, val: string) =>
      setPrefs((p) => ({ ...p, [k]: val, page: 1 }));
    if (prefs.year !== "ALL") {
      const lbl = snap?.years.find((y) => y.id === prefs.year)?.label ?? prefs.year;
      out.push({ key: "year", label: "Year", valueLabel: lbl, onRemove: () => setP("year", "ALL") });
    }
    if (prefs.stream !== "ALL") {
      const lbl = snap?.streams.find((s) => s.id === prefs.stream)?.name ?? prefs.stream;
      out.push({ key: "stream", label: "Stream", valueLabel: lbl, onRemove: () => setP("stream", "ALL") });
    }
    if (prefs.course !== "ALL") {
      const lbl = snap?.courses.find((c) => c.id === prefs.course)?.code ?? prefs.course;
      out.push({ key: "course", label: "Course", valueLabel: lbl, onRemove: () => setP("course", "ALL") });
    }
    if (prefs.semester !== "ALL") {
      const lbl = snap?.semesters.find((s) => s.id === prefs.semester)?.label ?? prefs.semester;
      out.push({ key: "semester", label: "Semester", valueLabel: lbl, onRemove: () => setP("semester", "ALL") });
    }
    if (prefs.exam !== "ALL") {
      const lbl = snap?.assessments.find((a) => a.examTypeId === prefs.exam)?.examTypeName ?? prefs.exam;
      out.push({ key: "exam", label: "Exam Type", valueLabel: lbl, onRemove: () => setP("exam", "ALL") });
    }
    if (prefs.subject !== "ALL") {
      const s = snap?.subjects.find((x) => x.id === prefs.subject);
      out.push({
        key: "subject",
        label: "Subject",
        valueLabel: s ? s.code : prefs.subject,
        onRemove: () => setP("subject", "ALL"),
      });
    }
    return out;
  }, [prefs, snap]);

  const masters = snap?.mastersLoaded ?? false;
  const examTypeOpts = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of snap?.assessments ?? []) m.set(a.examTypeId, a.examTypeName);
    return [...m.entries()].map(([id, name]) => ({ id, name }));
  }, [snap?.assessments]);

  /* ───── Marks Entry Roster Rows ───── */
  const editable = consistent && roster!.canEnter && canEnter;
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (roster?.rows ?? []).filter(
      (r) => !n || `${r.academyNumber} ${r.fullName}`.toLowerCase().includes(n)
    );
  }, [roster, q]);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pg = Math.min(page, totalPages);
  const pageRows = rows.slice((pg - 1) * pageSize, pg * pageSize);
  const max = roster?.assessment.maxMarks ?? 0;
  const rowEditable = (r: RosterRow) => editable && (!r.entry || r.entry.status === "DRAFT");
  const cur = (r: RosterRow): Edit => edits[r.cadetId] ?? persisted(r);

  const setEdit = (r: RosterRow, patch: Partial<Edit>) => {
    const next = { ...cur(r), ...patch };
    if ((patch.absent || patch.atc) && !(patch.marks !== undefined)) next.marks = "";
    if (patch.absent) next.atc = false;
    if (patch.atc) next.absent = false;
    setEdits((p) => {
      const n = { ...p };
      if (same(next, persisted(r))) delete n[r.cadetId];
      else n[r.cadetId] = next;
      return n;
    });
    setRowErrs((p) => {
      if (!(r.cadetId in p)) return p;
      const n = { ...p };
      delete n[r.cadetId];
      return n;
    });
  };

  const invalid = useMemo(() => {
    const out: Record<string, string> = {};
    for (const r of roster?.rows ?? []) {
      const e = edits[r.cadetId];
      if (!e) continue;
      const m = checkMarks(e, max);
      if (m) out[r.cadetId] = m;
    }
    return out;
  }, [roster, edits, max]);

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const dir = e.key === "ArrowUp" ? -1 : 1;
    for (let i = idx + dir; i >= 0 && i < pageRows.length; i += dir) {
      const el = inputs.current.get(pageRows[i]!.cadetId);
      if (el && !el.disabled) {
        el.focus();
        el.select();
        return;
      }
    }
  };

  const doSave = async (): Promise<boolean> => {
    if (!consistent) return false;
    if (Object.keys(invalid).length) {
      setNotice({ kind: "err", text: `Fix ${Object.keys(invalid).length} invalid mark(s) before saving.` });
      setRowErrs(invalid);
      return false;
    }
    const entries: DraftEntry[] = [];
    for (const r of roster!.rows) {
      const e = edits[r.cadetId];
      if (!e) continue;
      const blank = e.marks.trim() === "" && !e.absent && !e.atc;
      if (blank && !r.entry) continue;
      entries.push({
        cadetId: r.cadetId,
        marks: e.marks.trim() === "" ? null : Number(e.marks),
        isAbsent: e.absent,
        isAtc: e.atc,
        ...(r.entry ? { expectedVersion: r.entry.version } : {}),
      });
    }
    if (entries.length === 0) {
      setEdits({});
      return true;
    }
    setSaving(true);
    setNotice(null);
    try {
      await saveDraft(roster!.assessment.id, entries);
      setEdits({});
      setRowErrs({});
      await loadContext(roster!.assessment.id);
      setNotice({
        kind: "ok",
        text: `Draft saved: ${entries.length} ${entries.length === 1 ? "entry" : "entries"} written.`,
      });
      onChanged();
      return true;
    } catch (ex) {
      if (ex instanceof ApiException && Array.isArray(ex.details)) {
        const m: Record<string, string> = {};
        for (const p of ex.details as { cadetId?: string; message?: string }[]) {
          if (p.cadetId) m[p.cadetId] = p.message ?? "Rejected";
        }
        setRowErrs(m);
      }
      setNotice({ kind: "err", text: `Nothing was saved. ${errorMessage(ex, "Save failed")}` });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const doSubmit = async () => {
    if (!roster) return;
    setSubmitBusy(true);
    setSubmitErr(null);
    try {
      const r = await submitMarks(roster.assessment.id);
      setSubmitDlg(false);
      await loadContext(roster.assessment.id);
      setNotice({ kind: "ok", text: `Submitted ${r.submission.entryCount} entries.` });
      onChanged();
    } catch (ex) {
      setSubmitErr(errorMessage(ex, "Submission refused"));
    } finally {
      setSubmitBusy(false);
    }
  };

  const exportCsv = () => {
    if (!roster) return;
    downloadCsv(
      `nda_marks_${roster.assessment.subject.code}_${roster.assessment.title.replace(/\W+/g, "_")}`,
      ["Academy No", "Cadet", "Marks", "Absent", "ATC", "Status"],
      roster.rows.map((r) => [
        r.academyNumber,
        r.fullName,
        r.entry?.marks ?? "",
        r.entry?.isAbsent ? "Yes" : "",
        r.entry?.isAtc ? "Yes" : "",
        PILL[rowState(r)][0],
      ])
    );
  };
  const downloadTemplate = () => {
    if (!roster) return;
    downloadCsv(
      `nda_marks_template_${roster.assessment.subject.code}`,
      ["Academy No", "Cadet", `Marks (0-${roster.assessment.maxMarks})`],
      roster.rows.map((r) => [r.academyNumber, r.fullName, ""])
    );
  };

  const a = roster?.assessment;
  const entryOpen = consistent && roster!.canEnter;
  const allSaved = !dirty;
  const counts = status;
  const pct = counts && counts.rosterSize > 0 ? Math.round((counts.entered / counts.rosterSize) * 100) : 0;
  const allSelectedEditable = pageRows.filter(rowEditable);
  const mismatchedConfig = !!assessmentId && !selectedAssessment && !!snap;

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            {assessmentId ? (
              <button
                type="button"
                onClick={backToWorklist}
                className={ghostBtn}
                title="Return to assessment worklist"
              >
                <ArrowLeft className="w-4 h-4 text-[#7A1526]" />
                <span>Back to Assessments</span>
              </button>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">
                {assessmentId && selectedAssessment
                  ? `${selectedAssessment.subjectCode} — ${selectedAssessment.title}`
                  : "Marks Entry Worklist"}
              </h2>
              <p className="text-[12.5px] text-[#6B5B51]">
                {assessmentId && selectedAssessment
                  ? `${selectedAssessment.classCode} · ${selectedAssessment.examTypeName} · ${selectedAssessment.semesterLabel ?? "—"}`
                  : "Select an assessment below to open its cadet roster and enter marks immediately."}
              </p>
            </div>
          </div>

          {assessmentId && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                className={ghostBtn}
                disabled={!consistent}
                onClick={downloadTemplate}
                title="CSV with the authorized roster and blank marks"
              >
                <Download className="w-3.5 h-3.5 text-[#7A1526]" />
                Download Template
              </button>
              <button type="button" className={ghostBtn} onClick={() => setImportOpen(true)}>
                <Upload className="w-3.5 h-3.5 text-[#7A1526]" />
                Bulk Upload (CSV)
              </button>
              <button type="button" className={ghostBtn} disabled={!consistent} onClick={exportCsv}>
                <Download className="w-3.5 h-3.5 text-[#7A1526]" />
                Export Marks
              </button>
            </div>
          )}
        </div>

        {/* Worklist Search & Optional Filters (only shown on worklist landing) */}
        {!assessmentId && (
          <WorklistFilterBar<QuickViewKey>
            search={prefs.search}
            onSearchChange={(val) => setPrefs((p) => ({ ...p, search: val, page: 1 }))}
            searchPlaceholder="Search by subject code (e.g. MAT101), assessment title, class, course, or exam type…"
            searchAriaLabel="Search assessments"
            academicYear={prefs.year}
            onAcademicYearChange={(val) => setPrefs((p) => ({ ...p, year: val, semester: "ALL", page: 1 }))}
            academicYears={masters ? snap!.years : undefined}
            quickViews={quickTabs}
            activeQuickView={prefs.quickView}
            onQuickViewChange={(k) => setPrefs((p) => ({ ...p, quickView: k, page: 1 }))}
            chips={chips}
            onClearAll={() => setPrefs(DEFAULT_PREFS)}
          >
            {masters && (
              <>
                <FieldLabel label="Stream">
                  <select
                    className={inputCls}
                    value={prefs.stream}
                    onChange={(e) => setPrefs((p) => ({ ...p, stream: e.target.value, course: "ALL", page: 1 }))}
                  >
                    <option value="ALL">All streams</option>
                    {snap!.streams.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </FieldLabel>
                <FieldLabel label="Course / Batch">
                  <select
                    className={inputCls}
                    value={prefs.course}
                    onChange={(e) => setPrefs((p) => ({ ...p, course: e.target.value, page: 1 }))}
                  >
                    <option value="ALL">All courses</option>
                    {snap!.courses
                      .filter((c) => prefs.stream === "ALL" || c.streamId === prefs.stream)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                  </select>
                </FieldLabel>
                <FieldLabel label="Semester">
                  <select
                    className={inputCls}
                    value={prefs.semester}
                    onChange={(e) => setPrefs((p) => ({ ...p, semester: e.target.value, page: 1 }))}
                  >
                    <option value="ALL">All semesters</option>
                    {snap!.semesters
                      .filter((s) => prefs.year === "ALL" || s.academicYearId === prefs.year)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                  </select>
                </FieldLabel>
              </>
            )}
            <FieldLabel label="Exam Type">
              <select
                className={inputCls}
                value={prefs.exam}
                onChange={(e) => setPrefs((p) => ({ ...p, exam: e.target.value, page: 1 }))}
              >
                <option value="ALL">All exam types</option>
                {examTypeOpts.map((et) => (
                  <option key={et.id} value={et.id}>
                    {et.name}
                  </option>
                ))}
              </select>
            </FieldLabel>
            {masters && (
              <FieldLabel label="Subject">
                <select
                  className={inputCls}
                  value={prefs.subject}
                  onChange={(e) => setPrefs((p) => ({ ...p, subject: e.target.value, page: 1 }))}
                >
                  <option value="ALL">All subjects</option>
                  {snap!.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
              </FieldLabel>
            )}
          </WorklistFilterBar>
        )}
      </div>

      {notice && (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={`px-5 py-2 text-[12.5px] ${
            notice.kind === "ok" ? "bg-[#E6F4EA] text-[#137333]" : "bg-[#FCE8E6] text-[#B3261E]"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Main Content */}
      {loading && !snap ? (
        <div className="p-5">
          <div className="h-40 rounded bg-[#F1E9DD] animate-pulse" />
        </div>
      ) : error ? (
        <div className="py-14 text-center">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" />
          <p className="font-semibold">Could not load assessments</p>
          <p className="text-xs text-[#6B5B51] mt-1">{error}</p>
          <button type="button" className={`${primaryBtn} mt-3 !h-8`} onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : snap && snap.assessments.length === 0 ? (
        <div className="py-14 text-center">
          <Info className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" />
          <p className="font-semibold">No assessments available to you</p>
          <p className="text-xs text-[#6B5B51] mt-1">
            Marks entry appears for assessments of the subjects and classes assigned to you.
          </p>
        </div>
      ) : !assessmentId ? (
        /* ───── Task-First Assessment Worklist Table ───── */
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-[13px] text-[#231A17] border-collapse">
              <thead>
                <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                  <th className="py-3 pl-5 pr-3">Assessment</th>
                  <th className="py-3 px-3">Subject</th>
                  <th className="py-3 px-3">Exam Type</th>
                  <th className="py-3 px-3">Course &amp; Stream</th>
                  <th className="py-3 px-3">Class &amp; Semester</th>
                  <th className="py-3 px-3">Exam Date</th>
                  <th className="py-3 px-3 text-right">Max</th>
                  <th className="py-3 px-3">Deadline</th>
                  <th className="py-3 px-3">Progress</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {workSlice.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-14 text-center">
                      <Info className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" />
                      <p className="font-semibold">No assessments in this view</p>
                      <p className="text-xs text-[#6B5B51] mt-1">
                        {prefs.quickView !== "all"
                          ? "Switch to All Assessments or clear your search/filters."
                          : "Adjust or clear your search and filters."}
                      </p>
                      {prefs.quickView !== "all" && (
                        <button
                          type="button"
                          onClick={() => setPrefs((p) => ({ ...p, quickView: "all", page: 1 }))}
                          className={`${ghostBtn} mt-3 !h-8`}
                        >
                          Show All Assessments ({quickViewCounts.all})
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  workSlice.map((item, i) => {
                    const clsInfo = classifyAssessment(item);
                    const sr = clsInfo.sr;
                    const progressPct =
                      sr && sr.rosterSize > 0 ? Math.round((sr.entered / sr.rosterSize) * 100) : 0;

                    let badgeLabel = "Planned";
                    let badgeCls = "bg-[#F1F1F1] text-[#555] border-[#DDD]";
                    if (clsInfo.isLocked) {
                      badgeLabel = "Locked";
                      badgeCls = "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]";
                    } else if (clsInfo.isSubmitted) {
                      badgeLabel = "Submitted";
                      badgeCls = "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]";
                    } else if (clsInfo.isInProgress) {
                      badgeLabel = "In Progress";
                      badgeCls = "bg-[#E8EEF9] text-[#1E4E8C] border-[#D2DEF2]";
                    } else if (clsInfo.isOpen) {
                      badgeLabel = "Open for Entry";
                      badgeCls = "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]";
                    }

                    const actionLabel =
                      clsInfo.isLocked || clsInfo.isSubmitted || !canEnter
                        ? "View Marks"
                        : clsInfo.isInProgress
                        ? "Continue Entry"
                        : "Enter Marks";

                    return (
                      <tr
                        key={item.id}
                        onClick={() => pickAssessment(item.id)}
                        className={`h-[54px] border-b border-[#F0E6D8] cursor-pointer transition-colors hover:bg-[#F8F0E2] ${
                          i % 2 ? "bg-[#FCF9F5]" : "bg-white"
                        }`}
                      >
                        <td className="py-2.5 pl-5 pr-3">
                          <span className="font-semibold text-[#231A17] block">{item.title}</span>
                          <span className="text-[11px] font-mono text-[#8C7A6B]">Ref: {item.id.slice(0, 8)}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-semibold text-[#7A1526]">{item.subjectCode}</span>
                          <span className="block text-[11.5px] text-[#6B5B51]">{item.subjectName}</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{item.examTypeName}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-medium">{item.courseCode ?? "—"}</span>
                          {item.streamName && (
                            <span className="block text-[11px] text-[#6B5B51]">{item.streamName}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">
                            {item.classCode}
                          </span>
                          {item.semesterLabel && (
                            <span className="block text-[11px] text-[#6B5B51] mt-0.5">{item.semesterLabel}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[12px]">
                          {item.scheduleStartsAt ? (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-[#7A1526]" />
                              {istDate(item.scheduleStartsAt)}
                              {clsInfo.isConcluded && (
                                <span className="ml-1 text-[10.5px] px-1.5 py-0.2 rounded bg-[#F3E9D8] text-[#50131E] font-semibold">
                                  Concluded
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[#8C7A6B]">Unscheduled</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{item.maxMarks}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[12px]">
                          {item.entryClosesAt ? (
                            istDateTime(item.entryClosesAt)
                          ) : (
                            <span className="text-[#8C7A6B]">No deadline</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {sr ? (
                            <div className="w-28">
                              <div className="flex justify-between text-[11px] tabular-nums mb-0.5">
                                <span>
                                  {sr.entered}/{sr.rosterSize}
                                </span>
                                <span>{progressPct}%</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#E8DDCE] overflow-hidden">
                                <div
                                  className="h-full bg-[#7A1526]"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            </div>
                          ) : statusLoading ? (
                            <span className="text-[11px] text-[#8C7A6B]">Loading…</span>
                          ) : (
                            <span className="text-[11px] text-[#8C7A6B]">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeCls}`}>
                            {badgeLabel}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 pr-5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => pickAssessment(item.id)}
                            className={
                              clsInfo.isLocked || clsInfo.isSubmitted || !canEnter
                                ? `${ghostBtn} !h-8 !px-3`
                                : `${primaryBtn} !h-8 !px-3`
                            }
                          >
                            <span>{actionLabel}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pager
            page={workPg}
            pageSize={workPageSize}
            total={worklistRows.length}
            totalPages={workTotalPages}
            noun="assessments"
            onPage={(p) => setPrefs((prev) => ({ ...prev, page: p }))}
            onPageSize={(n) => {
              setWorkPageSize(n);
              setPrefs((prev) => ({ ...prev, page: 1 }));
            }}
          />
        </>
      ) : mismatchedConfig ? (
        <div className="py-14 text-center">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" />
          <p className="font-semibold">That assessment is not available to you</p>
        </div>
      ) : ctxError ? (
        <div className="py-14 text-center">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" />
          <p className="font-semibold">Could not load this assessment</p>
          <p className="text-xs text-[#6B5B51] mt-1">{ctxError}</p>
          <button type="button" className={`${primaryBtn} mt-3 !h-8`} onClick={() => void loadContext(assessmentId)}>
            Try again
          </button>
        </div>
      ) : !consistent || ctxLoading ? (
        <div className="p-5">
          <div className="h-40 rounded bg-[#F1E9DD] animate-pulse" />
        </div>
      ) : (
        /* ───── Active Marks Entry Workspace ───── */
        <div className="grid grid-cols-1 min-[1500px]:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <div className="px-4 py-3 border-b border-[#F0E6D8] flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="min-w-0 mr-auto">
                <p className="font-semibold text-[14px]">
                  <span className="font-mono text-[#7A1526]">{a!.subject.code}</span> {a!.subject.name}{" "}
                  <span className="text-[#C5A059]">•</span> {a!.examType}{" "}
                  <span className="text-[#6B5B51]">({a!.title})</span> <span className="text-[#C5A059]">•</span>{" "}
                  <span className="text-[#7A1526]">Max marks: {a!.maxMarks}</span>
                </p>
                <p className="text-[11.5px] text-[#6B5B51]">
                  {a!.classGroup.code} · {a!.classGroup.name}
                  {selectedAssessment?.scheduleStartsAt
                    ? ` · Exam: ${istDate(selectedAssessment.scheduleStartsAt)}`
                    : ""}
                </p>
              </div>
              <span className={`text-[12px] font-semibold ${dirty ? "text-[#8A5300]" : "text-[#6B5B51]"}`} aria-live="polite">
                {dirty ? `Unsaved changes (${Object.keys(edits).length})` : allSaved ? "No unsaved changes" : ""}
              </span>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search cadets"
                  placeholder="Academy No. or name…"
                  className={`${inputCls} pl-8 !w-52`}
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              {canEnter && (
                <button
                  type="button"
                  className={ghostBtn}
                  disabled={!editable || !dirty || saving}
                  onClick={() => void doSave()}
                >
                  <Save className="w-3.5 h-3.5 text-[#7A1526]" />
                  {saving ? "Saving…" : "Save Draft"}
                </button>
              )}
              {canSubmit && (
                <button
                  type="button"
                  className={primaryBtn}
                  disabled={!entryOpen || saving}
                  onClick={() => {
                    setSubmitErr(null);
                    setSubmitDlg(true);
                  }}
                >
                  <Send className="w-3.5 h-3.5" />
                  Submit Marks
                </button>
              )}
            </div>

            {!entryOpen && (
              <div className="px-4 py-2 text-[12.5px] bg-[#FEF7E0] text-[#8A5300] flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                {roster!.lock.locked
                  ? `Entry is locked${roster!.lock.reason ? `: ${roster!.lock.reason}` : ""}. Marks are read-only.`
                  : !canEnter
                  ? "You can view these marks but your account cannot enter them."
                  : `Entry is not open for you right now (assessment status ${a!.status.toLowerCase()}, or outside the entry window, or you are not assigned to this subject and class).`}
              </div>
            )}

            {selected.size > 0 && editable && (
              <div className="px-4 py-2 bg-[#FAF6EE] border-b border-[#E8DDCE] text-[13px] flex items-center gap-3" role="status">
                <strong>{selected.size} selected</strong>
                <button
                  type="button"
                  className="text-[#7A1526] font-semibold hover:underline"
                  onClick={() =>
                    rows
                      .filter((r) => selected.has(r.cadetId) && rowEditable(r))
                      .forEach((r) => setEdit(r, { absent: true }))
                  }
                >
                  Mark absent
                </button>
                <button
                  type="button"
                  className="text-[#7A1526] font-semibold hover:underline"
                  onClick={() =>
                    rows
                      .filter((r) => selected.has(r.cadetId) && rowEditable(r))
                      .forEach((r) => setEdit(r, { marks: "", absent: false, atc: false }))
                  }
                >
                  Clear entries
                </button>
                <button type="button" className="ml-auto hover:underline" onClick={() => setSelected(new Set())}>
                  Clear selection
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px] border-collapse">
                <thead>
                  <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                    <th className="py-3 pl-4 pr-2 w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all editable rows on this page"
                        className="accent-[#C5A059]"
                        checked={
                          allSelectedEditable.length > 0 &&
                          allSelectedEditable.every((r) => selected.has(r.cadetId))
                        }
                        disabled={allSelectedEditable.length === 0}
                        onChange={(e) =>
                          setSelected((p) => {
                            const n = new Set(p);
                            allSelectedEditable.forEach((r) =>
                              e.target.checked ? n.add(r.cadetId) : n.delete(r.cadetId)
                            );
                            return n;
                          })
                        }
                      />
                    </th>
                    <th className="py-3 px-2 w-12">S. No.</th>
                    <th className="py-3 px-3">Academy No.</th>
                    <th className="py-3 px-3">Cadet name</th>
                    <th className="py-3 px-3 w-40">Marks (0 – {max})</th>
                    <th className="py-3 px-3 w-28">Absent / ATC</th>
                    <th className="py-3 px-3">Status</th>
                    {canCorrect && <th className="py-3 px-3 text-center">Correction</th>}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length === 0 ? (
                    <tr>
                      <td colSpan={canCorrect ? 8 : 7} className="py-12 text-center">
                        <p className="font-semibold">
                          {roster!.rows.length === 0 ? "No eligible cadets" : "No cadets match the search"}
                        </p>
                        <p className="text-xs text-[#6B5B51] mt-1">
                          {roster!.rows.length === 0
                            ? "No active cadets are currently allotted to this class."
                            : "Clear the search to see the roster."}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((r, i) => {
                      const e = cur(r),
                        ed = rowEditable(r),
                        changed = !!edits[r.cadetId];
                      const err = rowErrs[r.cadetId] ?? invalid[r.cadetId];
                      const st = rowState(r);
                      return (
                        <tr
                          key={r.cadetId}
                          className={`h-[52px] border-b border-[#F0E6D8] ${
                            changed ? "bg-[#FFF8E1]" : i % 2 ? "bg-[#FCF9F5]" : "bg-white"
                          } focus-within:bg-[#FBF1DC]`}
                        >
                          <td className="pl-4 pr-2">
                            <input
                              type="checkbox"
                              aria-label={`Select ${r.fullName}`}
                              className="accent-[#7A1526]"
                              disabled={!ed}
                              checked={selected.has(r.cadetId)}
                              onChange={() =>
                                setSelected((p) => {
                                  const n = new Set(p);
                                  if (n.has(r.cadetId)) n.delete(r.cadetId);
                                  else n.add(r.cadetId);
                                  return n;
                                })
                              }
                            />
                          </td>
                          <td className="px-2 tabular-nums text-[#6B5B51]">{(pg - 1) * pageSize + i + 1}</td>
                          <td className="px-3 font-mono font-semibold text-[#7A1526] whitespace-nowrap">
                            {r.academyNumber}
                          </td>
                          <td className="px-3">
                            <div className="flex items-center gap-2">
                              <CadetLikeAvatar name={r.fullName} size={28} />
                              <span className="font-semibold">{r.fullName}</span>
                            </div>
                          </td>
                          <td className="px-3">
                            <input
                              ref={(el) => {
                                if (el) inputs.current.set(r.cadetId, el);
                                else inputs.current.delete(r.cadetId);
                              }}
                              aria-label={`Marks for ${r.fullName}, ${r.academyNumber}`}
                              aria-invalid={!!err}
                              inputMode="decimal"
                              disabled={!ed || e.absent || e.atc}
                              value={e.absent ? "AB" : e.atc ? "ATC" : e.marks}
                              placeholder="—"
                              onChange={(ev) => setEdit(r, { marks: ev.target.value })}
                              onKeyDown={(ev) => onKey(ev, i)}
                              className={`h-9 w-28 rounded-lg border px-2 text-[14px] tabular-nums text-center focus:outline-none focus:ring-2 focus:ring-[#C5A059]/50 ${
                                err ? "border-[#B3261E] bg-[#FCE8E6]" : "border-[#D5C6B5] bg-white"
                              } disabled:bg-[#F6F1EA] disabled:text-[#6B5B51]`}
                            />
                            {err && (
                              <span role="alert" className="block text-[11px] text-[#B3261E] mt-0.5">
                                {err}
                              </span>
                            )}
                          </td>
                          <td className="px-3 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!ed}
                              aria-pressed={e.absent}
                              className={`h-7 px-2 rounded-l-md border text-[11.5px] font-semibold disabled:opacity-40 ${
                                e.absent ? "bg-[#7A1526] text-white border-[#7A1526]" : "bg-white border-[#D5C6B5]"
                              }`}
                              onClick={() => setEdit(r, { absent: !e.absent, marks: "" })}
                            >
                              AB
                            </button>
                            <button
                              type="button"
                              disabled={!ed}
                              aria-pressed={e.atc}
                              className={`h-7 px-2 rounded-r-md border border-l-0 text-[11.5px] font-semibold disabled:opacity-40 ${
                                e.atc ? "bg-[#7A1526] text-white border-[#7A1526]" : "bg-white border-[#D5C6B5]"
                              }`}
                              onClick={() => setEdit(r, { atc: !e.atc, marks: "" })}
                            >
                              ATC
                            </button>
                          </td>
                          <td className="px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${PILL[st][1]}`}
                            >
                              {PILL[st][0]}
                            </span>
                            {changed && <span className="ml-1.5 text-[11px] font-semibold text-[#8A5300]">unsaved</span>}
                          </td>
                          {canCorrect && (
                            <td className="px-3 text-center">
                              {r.entry && r.entry.status !== "DRAFT" ? (
                                <button type="button" className={`${ghostBtn} !h-7 !px-2`} onClick={() => setCorr(r)}>
                                  Correct
                                </button>
                              ) : (
                                <span className="text-[#8C7A6B]">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pager
              page={pg}
              pageSize={pageSize}
              total={rows.length}
              totalPages={totalPages}
              noun="cadets"
              onPage={setPage}
              onPageSize={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </div>

          <aside
            className="border-t min-[1500px]:border-t-0 min-[1500px]:border-l border-[#E8DDCE] bg-[#FCF9F5] p-4 space-y-4"
            aria-label="Entry details"
          >
            <h3 className="font-serif font-bold text-[15px] text-[#7A1526] flex items-center gap-2">
              <Info className="w-4 h-4" />
              Entry Details
            </h3>
            <dl className="grid grid-cols-[110px_1fr] gap-y-1.5 text-[13px]">
              <dt className="text-[#6B5B51]">Subject code</dt>
              <dd className="font-semibold font-mono">{a!.subject.code}</dd>
              <dt className="text-[#6B5B51]">Subject</dt>
              <dd className="font-semibold">{a!.subject.name}</dd>
              <dt className="text-[#6B5B51]">Exam type</dt>
              <dd className="font-semibold">{a!.examType}</dd>
              <dt className="text-[#6B5B51]">Assessment</dt>
              <dd className="font-semibold">{a!.title}</dd>
              <dt className="text-[#6B5B51]">Class</dt>
              <dd className="font-semibold">{a!.classGroup.code}</dd>
              <dt className="text-[#6B5B51]">Max marks</dt>
              <dd className="font-semibold">{a!.maxMarks}</dd>
              <dt className="text-[#6B5B51]">Entry window</dt>
              <dd className="font-semibold">
                {a!.entryClosesAt ? (
                  `Closes ${istDateTime(a!.entryClosesAt)}`
                ) : (
                  <NotConfigured>No closing time set</NotConfigured>
                )}
              </dd>
              <dt className="text-[#6B5B51]">Assessment status</dt>
              <dd className="font-semibold">{a!.status.charAt(0) + a!.status.slice(1).toLowerCase()}</dd>
              <dt className="text-[#6B5B51]">Marks lock</dt>
              <dd className="font-semibold">
                {roster!.lock.locked ? <span className="text-[#8A5300]">Locked</span> : "Not locked"}
              </dd>
              <dt className="text-[#6B5B51]">Your access</dt>
              <dd className="font-semibold">
                {!entryOpen ? (
                  "Read-only"
                ) : canEnterAdmin && a!.status !== "OPEN" ? (
                  <span
                    className="inline-flex items-center gap-1 text-[#7A1526]"
                    title="Administrators with marks.enter_admin permission can enter marks outside the normal assessment entry window, but cannot bypass active marks locks."
                  >
                    <span>Administrative override</span>
                    <Info className="w-3.5 h-3.5 shrink-0" aria-label="Administrators with marks.enter_admin permission can enter marks outside the normal assessment entry window, but cannot bypass active marks locks." />
                  </span>
                ) : (
                  "Entry open"
                )}
              </dd>
            </dl>
            <div>
              <div className="flex justify-between text-[12.5px] mb-1">
                <span className="font-semibold">Entry progress</span>
                <span className="tabular-nums">
                  {counts!.entered} of {counts!.rosterSize} ({pct}%)
                </span>
              </div>
              <div
                className="h-2 rounded-full bg-[#E8DDCE] overflow-hidden"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full bg-gradient-to-r from-[#7A1526] to-[#C5A059]" style={{ width: `${pct}%` }} />
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px]">
                <dt className="text-[#6B5B51]">Eligible cadets</dt>
                <dd className="text-right font-semibold tabular-nums">{counts!.rosterSize}</dd>
                <dt className="text-[#6B5B51]">Entries completed</dt>
                <dd className="text-right font-semibold tabular-nums">{counts!.entered}</dd>
                <dt className="text-[#6B5B51]">Missing entries</dt>
                <dd className="text-right font-semibold tabular-nums">{counts!.missing.length}</dd>
                <dt className="text-[#6B5B51]">Absent / ATC</dt>
                <dd className="text-right font-semibold tabular-nums">
                  {counts!.absent} / {counts!.atc}
                </dd>
                <dt className="text-[#6B5B51]">Drafts / submitted</dt>
                <dd className="text-right font-semibold tabular-nums">
                  {counts!.drafts} / {counts!.submitted}
                </dd>
                <dt className="text-[#6B5B51]">Validation errors</dt>
                <dd className={`text-right font-semibold tabular-nums ${Object.keys(invalid).length ? "text-[#B3261E]" : ""}`}>
                  {Object.keys(invalid).length}
                </dd>
              </dl>
              <p className="mt-2 text-[11.5px] text-[#6B5B51]">
                Counts are as last saved on the server{dirty ? "; unsaved edits are not included" : ""}. Absent and ATC
                entries count as entered, not as marks.
              </p>
              {counts!.unresolvedAbsentees > 0 && (
                <p className="mt-1 text-[11.5px] text-[#8A5300]">
                  {counts!.unresolvedAbsentees} absentee/ATC record(s) await treatment under an NDA policy that is not yet
                  configured.
                </p>
              )}
            </div>
          </aside>
        </div>
      )}

      {submitDlg && roster && counts && (
        <Overlay
          title="Submit marks"
          subtitle={`${a!.subject.code} · ${a!.title} · ${a!.classGroup.code}`}
          onClose={() => setSubmitDlg(false)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setSubmitDlg(false)}>
                Cancel
              </button>
              <button
                type="button"
                className={primaryBtn}
                disabled={submitBusy || dirty || counts.missing.length > 0}
                onClick={doSubmit}
              >
                {submitBusy ? "Submitting…" : "Confirm submission"}
              </button>
            </>
          }
        >
          {submitErr && (
            <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">
              {submitErr}
            </div>
          )}
          <dl className="grid grid-cols-2 gap-y-1.5 text-[13px] bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5">
            <dt className="text-[#6B5B51]">Subject</dt>
            <dd className="font-semibold">
              {a!.subject.code} {a!.subject.name}
            </dd>
            <dt className="text-[#6B5B51]">Assessment</dt>
            <dd className="font-semibold">
              {a!.title} ({a!.examType})
            </dd>
            <dt className="text-[#6B5B51]">Eligible cadets</dt>
            <dd className="font-semibold">{counts.rosterSize}</dd>
            <dt className="text-[#6B5B51]">Completed entries</dt>
            <dd className="font-semibold">{counts.entered}</dd>
            <dt className="text-[#6B5B51]">Missing entries</dt>
            <dd className={`font-semibold ${counts.missing.length ? "text-[#B3261E]" : ""}`}>{counts.missing.length}</dd>
            <dt className="text-[#6B5B51]">Special cases (AB / ATC)</dt>
            <dd className="font-semibold">
              {counts.absent} / {counts.atc}
            </dd>
            <dt className="text-[#6B5B51]">Blocking errors</dt>
            <dd className="font-semibold">{Object.keys(invalid).length}</dd>
          </dl>
          {dirty && (
            <p className="mt-3 text-[12.5px] text-[#8A5300]">
              You have unsaved marks. Save the draft first so the submission includes them.
            </p>
          )}
          {counts.missing.length > 0 && (
            <div className="mt-3 text-[12.5px]">
              <p className="font-semibold text-[#B3261E]">Marks are missing for:</p>
              <ul className="max-h-32 overflow-y-auto mt-1 space-y-0.5">
                {counts.missing.slice(0, 30).map((m) => (
                  <li key={m.cadetId}>
                    <span className="font-mono">{m.academyNumber}</span> {m.fullName}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-[12px] text-[#6B5B51]">
            After submission the entries become read-only; later changes go through the correction workflow.
          </p>
        </Overlay>
      )}
      {corr && roster && (
        <CorrectionForm
          row={corr}
          max={max}
          onClose={() => setCorr(null)}
          onDone={(m) => {
            setCorr(null);
            setNotice({ kind: "ok", text: m });
            void loadContext(roster.assessment.id);
            onChanged();
          }}
        />
      )}
      <BulkMarksImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        assessmentId={roster?.assessment.id ?? null}
        maxMarks={max}
        onSuccess={() => {
          if (roster) void loadContext(roster.assessment.id);
          onChanged();
        }}
      />
    </section>
  );
};

const CorrectionForm: React.FC<{ row: RosterRow; max: number; onClose: () => void; onDone: (m: string) => void }> = ({
  row,
  max,
  onClose,
  onDone,
}) => {
  const [marks, setMarks] = useState(row.entry?.marks == null ? "" : String(row.entry.marks));
  const [absent, setAbsent] = useState(!!row.entry?.isAbsent);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bad = checkMarks({ marks, absent, atc: false }, max);
  const unchanged =
    marks.trim() === (row.entry?.marks == null ? "" : String(row.entry.marks)) && absent === !!row.entry?.isAbsent;
  return (
    <Overlay
      title="Request marks correction"
      subtitle={`${row.academyNumber} · ${row.fullName}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={ghostBtn} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !!bad || unchanged || reason.trim().length < 10}
            className={primaryBtn}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                const r = await requestCorrection({
                  marksEntryId: row.entry!.id,
                  newMarks: marks.trim() === "" ? null : Number(marks),
                  newAbsent: absent,
                  reason: reason.trim(),
                });
                onDone(
                  `Correction recorded (${r.correction.status.toLowerCase()}). The original value stays in the audit trail.`
                );
              } catch (e) {
                setErr(errorMessage(e, "Correction refused"));
                setBusy(false);
              }
            }}
          >
            {busy ? "Submitting…" : "Submit correction"}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {err && (
          <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">
            {err}
          </div>
        )}
        <p className="text-[13px]">
          Current: <strong>{row.entry?.isAbsent ? "Absent" : row.entry?.marks ?? "blank"}</strong> (
          {row.entry?.status.toLowerCase()})
        </p>
        <FieldLabel label={`New marks (0 – ${max})`} error={bad}>
          <input
            className={inputCls}
            inputMode="decimal"
            disabled={absent}
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
          />
        </FieldLabel>
        <label className="flex items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            className="accent-[#7A1526]"
            checked={absent}
            onChange={(e) => {
              setAbsent(e.target.checked);
              if (e.target.checked) setMarks("");
            }}
          />{" "}
          Mark absent
        </label>
        <FieldLabel label="Reason (kept in the audit trail) *" hint="At least 10 characters">
          <textarea
            className={`${inputCls} !h-20 py-2`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </FieldLabel>
        <p className="text-[11.5px] text-[#6B5B51]">
          Depending on this deployment&apos;s setting the correction is applied immediately or waits for a second person
          to approve it. A published result blocks it.
        </p>
      </div>
    </Overlay>
  );
};
