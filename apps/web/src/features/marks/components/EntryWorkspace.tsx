import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Award, Download, Upload, Search, Save, Send, AlertTriangle, Lock, RotateCcw, Info } from "lucide-react";
import type { AssessmentLite, EntryStatus, MarksSnapshot, Roster, RosterRow } from "../types/marks.types";
import { fetchEntryStatus, fetchRoster, requestCorrection, saveDraft, submitMarks, type DraftEntry } from "../services/marks.service";
import { ApiException, errorMessage } from "../../../lib/api";
import { istDateTime } from "../../../lib/ist";
import { FieldLabel, NotConfigured, Overlay, Pager, downloadCsv, ghostBtn, inputCls, primaryBtn } from "../../../components/NdaUi";
import { CadetLikeAvatar } from "../../../components/NdaUi";
import { BulkMarksImportModal } from "./BulkMarksImportModal";

interface Props {
  snap: MarksSnapshot | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  canEnter: boolean;
  canSubmit: boolean;
  canCorrect: boolean;
  onDirtyChange: (dirty: boolean) => void;
}

interface Edit { marks: string; absent: boolean; atc: boolean }
const persisted = (r: RosterRow): Edit => ({ marks: r.entry?.marks == null ? "" : String(r.entry.marks), absent: !!r.entry?.isAbsent, atc: !!r.entry?.isAtc });
const same = (a: Edit, b: Edit) => a.marks.trim() === b.marks.trim() && a.absent === b.absent && a.atc === b.atc;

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
  NONE: ["Not entered", "bg-[#F1F1F1] text-[#555] border-[#DDD]"], DRAFT: ["Draft saved", "bg-[#E8EEF9] text-[#1E4E8C] border-[#D2DEF2]"],
  SUBMITTED: ["Submitted", "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]"], LOCKED: ["Locked", "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]"],
  ABSENT: ["Absent", "bg-[#FBF3DF] text-[#6B4E12] border-[#E6D3A6]"], ATC: ["ATC", "bg-[#F5E6EA] text-[#7A1526] border-[#E5C3CB]"],
};

type Fx = { year: string; stream: string; course: string; semester: string; exam: string; assessment: string; subject: string };
const F0: Fx = { year: "ALL", stream: "ALL", course: "ALL", semester: "ALL", exam: "ALL", assessment: "", subject: "ALL" };

export const EntryWorkspace: React.FC<Props> = ({ snap, loading, error, onRetry, onChanged, canEnter, canSubmit, canCorrect, onDirtyChange }) => {
  const [params, setParams] = useSearchParams();
  const [f, setF] = useState<Fx>({ ...F0, assessment: params.get("assessment") ?? "" });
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

  const dirty = Object.keys(edits).length > 0;
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
  const guard = (fn: () => void) => { if (!dirty || window.confirm("You have unsaved marks. Discard them?")) { setEdits({}); setRowErrs({}); fn(); } };

  /* ───── the ONE selected assessment; everything below derives from it ───── */
  const selectedAssessment: AssessmentLite | null = useMemo(() => snap?.assessments.find((a) => a.id === f.assessment) ?? null, [snap, f.assessment]);

  const loadContext = useCallback(async (id: string) => {
    const my = ++seq.current;
    setCtxLoading(true);
    setCtxError(null);
    try {
      const [r, s] = await Promise.all([fetchRoster(id), fetchEntryStatus(id)]);
      if (my !== seq.current) return;
      setRoster(r); setStatus(s);
    } catch (e) {
      if (my !== seq.current) return;
      setRoster(null); setStatus(null); setCtxError(errorMessage(e, "Could not load this assessment"));
    } finally { if (my === seq.current) setCtxLoading(false); }
  }, []);

  useEffect(() => {
    setRoster(null); setStatus(null); setEdits({}); setRowErrs({}); setSelected(new Set()); setPage(1); setQ(""); setNotice(null);
    if (f.assessment) void loadContext(f.assessment);
  }, [f.assessment, loadContext]);

  // the roster must belong to the chosen assessment: reject any response that does not (defence against stale context)
  const consistent = !!roster && !!selectedAssessment && roster.assessment.id === selectedAssessment.id && status?.assessmentId === selectedAssessment.id;

  /* ───── dependent filters ───── */
  const upTo = (stop: keyof Fx) => {
    const order: (keyof Fx)[] = ["year", "stream", "course", "semester", "exam", "subject", "assessment"];
    return (snap?.assessments ?? []).filter((a) => {
      for (const k of order) {
        if (k === stop) break;
        const v = f[k];
        if (!v || v === "ALL") continue;
        if (k === "year" && a.academicYearId !== v) return false;
        if (k === "stream" && a.streamId !== v) return false;
        if (k === "course" && a.courseId !== v) return false;
        if (k === "semester" && a.semesterId !== v) return false;
        if (k === "exam" && a.examTypeId !== v) return false;
        if (k === "subject" && a.subjectId !== v) return false;
      }
      return true;
    });
  };
  const masters = snap?.mastersLoaded ?? false;
  const uniq = <T,>(xs: (T | null)[]) => [...new Set(xs.filter((x): x is T => x !== null))];
  const yearOpts = masters ? snap!.years.filter((y) => uniq(upTo("year").map((a) => a.academicYearId)).includes(y.id)) : [];
  const streamOpts = masters ? snap!.streams.filter((s) => uniq(upTo("stream").map((a) => a.streamId)).includes(s.id)) : [];
  const courseOpts = masters ? snap!.courses.filter((c) => uniq(upTo("course").map((a) => a.courseId)).includes(c.id)) : [];
  const semOpts = masters ? snap!.semesters.filter((s) => uniq(upTo("semester").map((a) => a.semesterId)).includes(s.id)) : [];
  const examOpts = uniq(upTo("exam").map((a) => a.examTypeId)).map((id) => ({ id, name: snap!.assessments.find((a) => a.examTypeId === id)!.examTypeName }));
  const subjOpts = uniq(upTo("subject").map((a) => a.subjectId)).map((id) => { const a = snap!.assessments.find((x) => x.subjectId === id)!; return { id, label: `${a.subjectCode} · ${a.subjectName}` }; });
  const assessOpts = upTo("assessment");

  /** Changing an upstream filter clears everything downstream, including the selected assessment. */
  const setFilter = (k: keyof Fx, v: string) => guard(() => setF((p) => {
    const order: (keyof Fx)[] = ["year", "stream", "course", "semester", "exam", "subject", "assessment"];
    const n: Fx = { ...p, [k]: v };
    for (const d of order.slice(order.indexOf(k) + 1)) n[d] = d === "assessment" ? "" : "ALL";
    return n;
  }));
  const pickAssessment = (id: string) => guard(() => {
    const a = snap?.assessments.find((x) => x.id === id);
    setF((p) => ({ ...p, assessment: id, subject: a ? a.subjectId : p.subject }));
    setParams({}, { replace: true });
  });
  const resetAll = () => guard(() => { setF(F0); setParams({}, { replace: true }); });

  /* ───── rows ───── */
  const editable = consistent && roster!.canEnter && canEnter;
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (roster?.rows ?? []).filter((r) => !n || `${r.academyNumber} ${r.fullName}`.toLowerCase().includes(n));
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
      if (same(next, persisted(r))) delete n[r.cadetId]; else n[r.cadetId] = next;
      return n;
    });
    setRowErrs((p) => { if (!(r.cadetId in p)) return p; const n = { ...p }; delete n[r.cadetId]; return n; });
  };

  const invalid = useMemo(() => {
    const out: Record<string, string> = {};
    for (const r of roster?.rows ?? []) { const e = edits[r.cadetId]; if (!e) continue; const m = checkMarks(e, max); if (m) out[r.cadetId] = m; }
    return out;
  }, [roster, edits, max]);

  /* ───── keyboard: Enter moves to the next editable marks input ───── */
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const dir = e.key === "ArrowUp" ? -1 : 1;
    for (let i = idx + dir; i >= 0 && i < pageRows.length; i += dir) {
      const el = inputs.current.get(pageRows[i]!.cadetId);
      if (el && !el.disabled) { el.focus(); el.select(); return; }
    }
  };

  /* ───── save / submit ───── */
  const doSave = async (): Promise<boolean> => {
    if (!consistent) return false;
    if (Object.keys(invalid).length) { setNotice({ kind: "err", text: `Fix ${Object.keys(invalid).length} invalid mark(s) before saving.` }); setRowErrs(invalid); return false; }
    const entries: DraftEntry[] = [];
    for (const r of roster!.rows) {
      const e = edits[r.cadetId];
      if (!e) continue;
      const blank = e.marks.trim() === "" && !e.absent && !e.atc;
      if (blank && !r.entry) continue; // nothing to record; a blank is "not entered", never zero
      entries.push({ cadetId: r.cadetId, marks: e.marks.trim() === "" ? null : Number(e.marks), isAbsent: e.absent, isAtc: e.atc, ...(r.entry ? { expectedVersion: r.entry.version } : {}) });
    }
    if (entries.length === 0) { setEdits({}); return true; }
    setSaving(true); setNotice(null);
    try {
      await saveDraft(roster!.assessment.id, entries);
      setEdits({}); setRowErrs({});
      await loadContext(roster!.assessment.id);
      setNotice({ kind: "ok", text: `Draft saved: ${entries.length} ${entries.length === 1 ? "entry" : "entries"} written.` });
      onChanged();
      return true;
    } catch (ex) {
      if (ex instanceof ApiException && Array.isArray(ex.details)) {
        const m: Record<string, string> = {};
        for (const p of ex.details as { cadetId?: string; message?: string }[]) if (p.cadetId) m[p.cadetId] = p.message ?? "Rejected";
        setRowErrs(m);
      }
      setNotice({ kind: "err", text: `Nothing was saved. ${errorMessage(ex, "Save failed")}` });
      return false;
    } finally { setSaving(false); }
  };

  const doSubmit = async () => {
    if (!roster) return;
    setSubmitBusy(true); setSubmitErr(null);
    try {
      const r = await submitMarks(roster.assessment.id);
      setSubmitDlg(false);
      await loadContext(roster.assessment.id);
      setNotice({ kind: "ok", text: `Submitted ${r.submission.entryCount} entries.` });
      onChanged();
    } catch (ex) { setSubmitErr(errorMessage(ex, "Submission refused")); }
    finally { setSubmitBusy(false); }
  };

  const exportCsv = () => {
    if (!roster) return;
    downloadCsv(`nda_marks_${roster.assessment.subject.code}_${roster.assessment.title.replace(/\W+/g, "_")}`, ["Academy No", "Cadet", "Marks", "Absent", "ATC", "Status"],
      roster.rows.map((r) => [r.academyNumber, r.fullName, r.entry?.marks ?? "", r.entry?.isAbsent ? "Yes" : "", r.entry?.isAtc ? "Yes" : "", PILL[rowState(r)][0]]));
  };
  const downloadTemplate = () => {
    if (!roster) return;
    downloadCsv(`nda_marks_template_${roster.assessment.subject.code}`, ["Academy No", "Cadet", `Marks (0-${roster.assessment.maxMarks})`], roster.rows.map((r) => [r.academyNumber, r.fullName, ""]));
  };

  const a = roster?.assessment;
  const entryOpen = consistent && roster!.canEnter;
  const allSaved = !dirty;
  const counts = status;
  const pct = counts && counts.rosterSize > 0 ? Math.round((counts.entered / counts.rosterSize) * 100) : 0;
  const allSelectedEditable = pageRows.filter(rowEditable);
  const mismatchedConfig = !!f.assessment && !selectedAssessment && !!snap;

  const sel = (label: string, value: string, onChange: (v: string) => void, opts: { id: string; label: string }[], all: string, disabled?: boolean) => (
    <FieldLabel label={label}><select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}><option value={label === "Assessment" ? "" : "ALL"}>{all}</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></FieldLabel>
  );

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0"><Award className="w-5 h-5" /></div>
            <div><h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">Marks Entry</h2><p className="text-[12.5px] text-[#6B5B51]">Enter and submit cadet marks for the selected examination and assessment.</p></div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" className={ghostBtn} disabled={!consistent} onClick={downloadTemplate} title="CSV with the authorized roster and blank marks"><Download className="w-3.5 h-3.5 text-[#7A1526]" />Download Template</button>
            <button type="button" className={ghostBtn} onClick={() => setImportOpen(true)}><Upload className="w-3.5 h-3.5 text-[#7A1526]" />Bulk Upload (CSV)</button>
            <button type="button" className={ghostBtn} disabled={!consistent} onClick={exportCsv}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export Marks</button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 min-[1500px]:grid-cols-7 gap-3 items-end">
          {sel("Academic year", f.year, (v) => setFilter("year", v), yearOpts.map((y) => ({ id: y.id, label: y.label })), "All years", !masters)}
          {sel("Stream", f.stream, (v) => setFilter("stream", v), streamOpts.map((s) => ({ id: s.id, label: s.name })), "All streams", !masters)}
          {sel("Course / batch", f.course, (v) => setFilter("course", v), courseOpts.map((c) => ({ id: c.id, label: c.code })), "All courses", !masters)}
          {sel("Semester", f.semester, (v) => setFilter("semester", v), semOpts.map((s) => ({ id: s.id, label: s.label })), "All semesters", !masters)}
          {sel("Examination", f.exam, (v) => setFilter("exam", v), examOpts.map((e) => ({ id: e.id, label: e.name })), "All examinations")}
          {sel("Assessment", f.assessment, pickAssessment, assessOpts.map((x) => ({ id: x.id, label: `${x.title} · ${x.subjectCode} · ${x.classCode}` })), `Select assessment (${assessOpts.length})`)}
          {sel("Subject", f.subject, (v) => setFilter("subject", v), subjOpts, "All subjects")}
        </div>
        {snap && !masters && <p className="mt-2 text-[11.5px] text-[#8A5300]">Academic masters are not readable with your permissions, so only Examination, Assessment and Subject filters are available.</p>}
        <div className="mt-2 flex items-center justify-between text-[11.5px] text-[#6B5B51]">
          <span>The selected assessment decides the subject, maximum marks, roster and status shown below. The sidebar academic year is informational and does not scope this page.</span>
          <button type="button" className="underline inline-flex items-center gap-1" onClick={resetAll}><RotateCcw className="w-3 h-3" />Reset</button>
        </div>
      </div>

      {notice && <div role={notice.kind === "err" ? "alert" : "status"} className={`px-5 py-2 text-[12.5px] ${notice.kind === "ok" ? "bg-[#E6F4EA] text-[#137333]" : "bg-[#FCE8E6] text-[#B3261E]"}`}>{notice.text}</div>}

      {/* states without a selected assessment */}
      {loading && !snap ? <div className="p-5"><div className="h-40 rounded bg-[#F1E9DD] animate-pulse" /></div>
        : error ? <div className="py-14 text-center"><AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" /><p className="font-semibold">Could not load assessments</p><p className="text-xs text-[#6B5B51] mt-1">{error}</p><button type="button" className={`${primaryBtn} mt-3 !h-8`} onClick={onRetry}>Try again</button></div>
        : snap && snap.assessments.length === 0 ? <div className="py-14 text-center"><Info className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" /><p className="font-semibold">No assessments available to you</p><p className="text-xs text-[#6B5B51] mt-1">Marks entry appears for assessments of the subjects and classes assigned to you.</p></div>
        : mismatchedConfig ? <div className="py-14 text-center"><AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" /><p className="font-semibold">That assessment is not available to you</p></div>
        : !f.assessment ? <div className="py-14 text-center"><Info className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" /><p className="font-semibold">Select an assessment to begin</p><p className="text-xs text-[#6B5B51] mt-1">Narrow with the filters above, then choose the assessment. Nothing is selected automatically.</p></div>
        : ctxError ? <div className="py-14 text-center"><AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" /><p className="font-semibold">Could not load this assessment</p><p className="text-xs text-[#6B5B51] mt-1">{ctxError}</p><button type="button" className={`${primaryBtn} mt-3 !h-8`} onClick={() => void loadContext(f.assessment)}>Try again</button></div>
        : !consistent || ctxLoading ? <div className="p-5"><div className="h-40 rounded bg-[#F1E9DD] animate-pulse" /></div>
        : (
          <div className="grid grid-cols-1 min-[1500px]:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <div className="px-4 py-3 border-b border-[#F0E6D8] flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="min-w-0 mr-auto">
                  <p className="font-semibold text-[14px]"><span className="font-mono text-[#7A1526]">{a!.subject.code}</span> {a!.subject.name} <span className="text-[#C5A059]">•</span> {a!.examType} <span className="text-[#6B5B51]">({a!.title})</span> <span className="text-[#C5A059]">•</span> <span className="text-[#7A1526]">Max marks: {a!.maxMarks}</span></p>
                  <p className="text-[11.5px] text-[#6B5B51]">{a!.classGroup.code} · {a!.classGroup.name}</p>
                </div>
                <span className={`text-[12px] font-semibold ${dirty ? "text-[#8A5300]" : "text-[#6B5B51]"}`} aria-live="polite">{dirty ? `Unsaved changes (${Object.keys(edits).length})` : allSaved ? "No unsaved changes" : ""}</span>
                <div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" /><input type="search" aria-label="Search cadets" placeholder="Academy No. or name…" className={`${inputCls} pl-8 !w-52`} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
                {canEnter && <button type="button" className={ghostBtn} disabled={!editable || !dirty || saving} onClick={() => void doSave()}><Save className="w-3.5 h-3.5 text-[#7A1526]" />{saving ? "Saving…" : "Save Draft"}</button>}
                {canSubmit && <button type="button" className={primaryBtn} disabled={!entryOpen || saving} onClick={() => { setSubmitErr(null); setSubmitDlg(true); }}><Send className="w-3.5 h-3.5" />Submit Marks</button>}
              </div>
              {!entryOpen && (
                <div className="px-4 py-2 text-[12.5px] bg-[#FEF7E0] text-[#8A5300] flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  {roster!.lock.locked ? `Entry is locked${roster!.lock.reason ? `: ${roster!.lock.reason}` : ""}. Marks are read-only.` : !canEnter ? "You can view these marks but your account cannot enter them." : `Entry is not open for you right now (assessment status ${a!.status.toLowerCase()}, or outside the entry window, or you are not assigned to this subject and class).`}
                </div>
              )}
              {selected.size > 0 && editable && (
                <div className="px-4 py-2 bg-[#FAF6EE] border-b border-[#E8DDCE] text-[13px] flex items-center gap-3" role="status">
                  <strong>{selected.size} selected</strong>
                  <button type="button" className="text-[#7A1526] font-semibold hover:underline" onClick={() => rows.filter((r) => selected.has(r.cadetId) && rowEditable(r)).forEach((r) => setEdit(r, { absent: true }))}>Mark absent</button>
                  <button type="button" className="text-[#7A1526] font-semibold hover:underline" onClick={() => rows.filter((r) => selected.has(r.cadetId) && rowEditable(r)).forEach((r) => setEdit(r, { marks: "", absent: false, atc: false }))}>Clear entries</button>
                  <button type="button" className="ml-auto hover:underline" onClick={() => setSelected(new Set())}>Clear selection</button>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[13px] border-collapse">
                  <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                    <th className="py-3 pl-4 pr-2 w-10"><input type="checkbox" aria-label="Select all editable rows on this page" className="accent-[#C5A059]" checked={allSelectedEditable.length > 0 && allSelectedEditable.every((r) => selected.has(r.cadetId))} disabled={allSelectedEditable.length === 0} onChange={(e) => setSelected((p) => { const n = new Set(p); allSelectedEditable.forEach((r) => (e.target.checked ? n.add(r.cadetId) : n.delete(r.cadetId))); return n; })} /></th>
                    <th className="py-3 px-2 w-12">S. No.</th><th className="py-3 px-3">Academy No.</th><th className="py-3 px-3">Cadet name</th>
                    <th className="py-3 px-3 w-40">Marks (0 – {max})</th><th className="py-3 px-3 w-28">Absent / ATC</th><th className="py-3 px-3">Status</th>{canCorrect && <th className="py-3 px-3 text-center">Correction</th>}
                  </tr></thead>
                  <tbody>
                    {pageRows.length === 0 ? <tr><td colSpan={canCorrect ? 8 : 7} className="py-12 text-center"><p className="font-semibold">{roster!.rows.length === 0 ? "No eligible cadets" : "No cadets match the search"}</p><p className="text-xs text-[#6B5B51] mt-1">{roster!.rows.length === 0 ? "No active cadets are currently allotted to this class." : "Clear the search to see the roster."}</p></td></tr>
                      : pageRows.map((r, i) => {
                        const e = cur(r), ed = rowEditable(r), changed = !!edits[r.cadetId];
                        const err = rowErrs[r.cadetId] ?? invalid[r.cadetId];
                        const st = rowState(r);
                        return (
                          <tr key={r.cadetId} className={`h-[52px] border-b border-[#F0E6D8] ${changed ? "bg-[#FFF8E1]" : i % 2 ? "bg-[#FCF9F5]" : "bg-white"} focus-within:bg-[#FBF1DC]`}>
                            <td className="pl-4 pr-2"><input type="checkbox" aria-label={`Select ${r.fullName}`} className="accent-[#7A1526]" disabled={!ed} checked={selected.has(r.cadetId)} onChange={() => setSelected((p) => { const n = new Set(p); if (n.has(r.cadetId)) n.delete(r.cadetId); else n.add(r.cadetId); return n; })} /></td>
                            <td className="px-2 tabular-nums text-[#6B5B51]">{(pg - 1) * pageSize + i + 1}</td>
                            <td className="px-3 font-mono font-semibold text-[#7A1526] whitespace-nowrap">{r.academyNumber}</td>
                            <td className="px-3"><div className="flex items-center gap-2"><CadetLikeAvatar name={r.fullName} size={28} /><span className="font-semibold">{r.fullName}</span></div></td>
                            <td className="px-3">
                              <input
                                ref={(el) => { if (el) inputs.current.set(r.cadetId, el); else inputs.current.delete(r.cadetId); }}
                                aria-label={`Marks for ${r.fullName}, ${r.academyNumber}`} aria-invalid={!!err}
                                inputMode="decimal" disabled={!ed || e.absent || e.atc} value={e.absent ? "AB" : e.atc ? "ATC" : e.marks}
                                placeholder="—" onChange={(ev) => setEdit(r, { marks: ev.target.value })} onKeyDown={(ev) => onKey(ev, i)}
                                className={`h-9 w-28 rounded-lg border px-2 text-[14px] tabular-nums text-center focus:outline-none focus:ring-2 focus:ring-[#C5A059]/50 ${err ? "border-[#B3261E] bg-[#FCE8E6]" : "border-[#D5C6B5] bg-white"} disabled:bg-[#F6F1EA] disabled:text-[#6B5B51]`}
                              />
                              {err && <span role="alert" className="block text-[11px] text-[#B3261E] mt-0.5">{err}</span>}
                            </td>
                            <td className="px-3 whitespace-nowrap">
                              <button type="button" disabled={!ed} aria-pressed={e.absent} className={`h-7 px-2 rounded-l-md border text-[11.5px] font-semibold disabled:opacity-40 ${e.absent ? "bg-[#7A1526] text-white border-[#7A1526]" : "bg-white border-[#D5C6B5]"}`} onClick={() => setEdit(r, { absent: !e.absent, marks: "" })}>AB</button>
                              <button type="button" disabled={!ed} aria-pressed={e.atc} className={`h-7 px-2 rounded-r-md border border-l-0 text-[11.5px] font-semibold disabled:opacity-40 ${e.atc ? "bg-[#7A1526] text-white border-[#7A1526]" : "bg-white border-[#D5C6B5]"}`} onClick={() => setEdit(r, { atc: !e.atc, marks: "" })}>ATC</button>
                            </td>
                            <td className="px-3 whitespace-nowrap"><span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${PILL[st][1]}`}>{PILL[st][0]}</span>{changed && <span className="ml-1.5 text-[11px] font-semibold text-[#8A5300]">unsaved</span>}</td>
                            {canCorrect && <td className="px-3 text-center">{r.entry && r.entry.status !== "DRAFT" ? <button type="button" className={`${ghostBtn} !h-7 !px-2`} onClick={() => setCorr(r)}>Correct</button> : <span className="text-[#8C7A6B]">—</span>}</td>}
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              <Pager page={pg} pageSize={pageSize} total={rows.length} totalPages={totalPages} noun="cadets" onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />
            </div>

            <aside className="border-t min-[1500px]:border-t-0 min-[1500px]:border-l border-[#E8DDCE] bg-[#FCF9F5] p-4 space-y-4" aria-label="Entry details">
              <h3 className="font-serif font-bold text-[15px] text-[#7A1526] flex items-center gap-2"><Info className="w-4 h-4" />Entry Details</h3>
              <dl className="grid grid-cols-[110px_1fr] gap-y-1.5 text-[13px]">
                <dt className="text-[#6B5B51]">Subject code</dt><dd className="font-semibold font-mono">{a!.subject.code}</dd>
                <dt className="text-[#6B5B51]">Subject</dt><dd className="font-semibold">{a!.subject.name}</dd>
                <dt className="text-[#6B5B51]">Exam type</dt><dd className="font-semibold">{a!.examType}</dd>
                <dt className="text-[#6B5B51]">Assessment</dt><dd className="font-semibold">{a!.title}</dd>
                <dt className="text-[#6B5B51]">Class</dt><dd className="font-semibold">{a!.classGroup.code}</dd>
                <dt className="text-[#6B5B51]">Max marks</dt><dd className="font-semibold">{a!.maxMarks}</dd>
                <dt className="text-[#6B5B51]">Entry window</dt><dd className="font-semibold">{a!.entryClosesAt ? `Closes ${istDateTime(a!.entryClosesAt)}` : <NotConfigured>No closing time set</NotConfigured>}</dd>
                <dt className="text-[#6B5B51]">Assessment status</dt><dd className="font-semibold">{a!.status.charAt(0) + a!.status.slice(1).toLowerCase()}</dd>
                <dt className="text-[#6B5B51]">Lock</dt><dd className="font-semibold">{roster!.lock.locked ? <span className="text-[#8A5300]">Locked</span> : "Not locked"}</dd>
                <dt className="text-[#6B5B51]">Your access</dt><dd className="font-semibold">{entryOpen ? "Entry open" : "Read-only"}</dd>
              </dl>
              <div>
                <div className="flex justify-between text-[12.5px] mb-1"><span className="font-semibold">Entry progress</span><span className="tabular-nums">{counts!.entered} of {counts!.rosterSize} ({pct}%)</span></div>
                <div className="h-2 rounded-full bg-[#E8DDCE] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-gradient-to-r from-[#7A1526] to-[#C5A059]" style={{ width: `${pct}%` }} /></div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px]">
                  <dt className="text-[#6B5B51]">Eligible cadets</dt><dd className="text-right font-semibold tabular-nums">{counts!.rosterSize}</dd>
                  <dt className="text-[#6B5B51]">Entries completed</dt><dd className="text-right font-semibold tabular-nums">{counts!.entered}</dd>
                  <dt className="text-[#6B5B51]">Missing entries</dt><dd className="text-right font-semibold tabular-nums">{counts!.missing.length}</dd>
                  <dt className="text-[#6B5B51]">Absent / ATC</dt><dd className="text-right font-semibold tabular-nums">{counts!.absent} / {counts!.atc}</dd>
                  <dt className="text-[#6B5B51]">Drafts / submitted</dt><dd className="text-right font-semibold tabular-nums">{counts!.drafts} / {counts!.submitted}</dd>
                  <dt className="text-[#6B5B51]">Validation errors</dt><dd className={`text-right font-semibold tabular-nums ${Object.keys(invalid).length ? "text-[#B3261E]" : ""}`}>{Object.keys(invalid).length}</dd>
                </dl>
                <p className="mt-2 text-[11.5px] text-[#6B5B51]">Counts are as last saved on the server{dirty ? "; unsaved edits are not included" : ""}. Absent and ATC entries count as entered, not as marks.</p>
                {counts!.unresolvedAbsentees > 0 && <p className="mt-1 text-[11.5px] text-[#8A5300]">{counts!.unresolvedAbsentees} absentee/ATC record(s) await treatment under an NDA policy that is not yet configured.</p>}
              </div>
            </aside>
          </div>
        )}

      {submitDlg && roster && counts && (
        <Overlay title="Submit marks" subtitle={`${a!.subject.code} · ${a!.title} · ${a!.classGroup.code}`} onClose={() => setSubmitDlg(false)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setSubmitDlg(false)}>Cancel</button><button type="button" className={primaryBtn} disabled={submitBusy || dirty || counts.missing.length > 0} onClick={doSubmit}>{submitBusy ? "Submitting…" : "Confirm submission"}</button></>}>
          {submitErr && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{submitErr}</div>}
          <dl className="grid grid-cols-2 gap-y-1.5 text-[13px] bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5">
            <dt className="text-[#6B5B51]">Subject</dt><dd className="font-semibold">{a!.subject.code} {a!.subject.name}</dd>
            <dt className="text-[#6B5B51]">Assessment</dt><dd className="font-semibold">{a!.title} ({a!.examType})</dd>
            <dt className="text-[#6B5B51]">Eligible cadets</dt><dd className="font-semibold">{counts.rosterSize}</dd>
            <dt className="text-[#6B5B51]">Completed entries</dt><dd className="font-semibold">{counts.entered}</dd>
            <dt className="text-[#6B5B51]">Missing entries</dt><dd className={`font-semibold ${counts.missing.length ? "text-[#B3261E]" : ""}`}>{counts.missing.length}</dd>
            <dt className="text-[#6B5B51]">Special cases (AB / ATC)</dt><dd className="font-semibold">{counts.absent} / {counts.atc}</dd>
            <dt className="text-[#6B5B51]">Blocking errors</dt><dd className="font-semibold">{Object.keys(invalid).length}</dd>
          </dl>
          {dirty && <p className="mt-3 text-[12.5px] text-[#8A5300]">You have unsaved marks. Save the draft first so the submission includes them.</p>}
          {counts.missing.length > 0 && <div className="mt-3 text-[12.5px]"><p className="font-semibold text-[#B3261E]">Marks are missing for:</p><ul className="max-h-32 overflow-y-auto mt-1 space-y-0.5">{counts.missing.slice(0, 30).map((m) => <li key={m.cadetId}><span className="font-mono">{m.academyNumber}</span> {m.fullName}</li>)}</ul></div>}
          <p className="mt-3 text-[12px] text-[#6B5B51]">After submission the entries become read-only; later changes go through the correction workflow.</p>
        </Overlay>
      )}
      {corr && roster && <CorrectionForm row={corr} max={max} onClose={() => setCorr(null)} onDone={(m) => { setCorr(null); setNotice({ kind: "ok", text: m }); void loadContext(roster.assessment.id); onChanged(); }} />}
      <BulkMarksImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} assessmentId={roster?.assessment.id ?? null} maxMarks={max} onSuccess={() => { if (roster) void loadContext(roster.assessment.id); onChanged(); }} />
    </section>
  );
};

const CorrectionForm: React.FC<{ row: RosterRow; max: number; onClose: () => void; onDone: (m: string) => void }> = ({ row, max, onClose, onDone }) => {
  const [marks, setMarks] = useState(row.entry?.marks == null ? "" : String(row.entry.marks));
  const [absent, setAbsent] = useState(!!row.entry?.isAbsent);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bad = checkMarks({ marks, absent, atc: false }, max);
  const unchanged = (marks.trim() === (row.entry?.marks == null ? "" : String(row.entry.marks))) && absent === !!row.entry?.isAbsent;
  return (
    <Overlay title="Request marks correction" subtitle={`${row.academyNumber} · ${row.fullName}`} onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="button" disabled={busy || !!bad || unchanged || reason.trim().length < 10} className={primaryBtn} onClick={async () => { setBusy(true); setErr(null); try { const r = await requestCorrection({ marksEntryId: row.entry!.id, newMarks: marks.trim() === "" ? null : Number(marks), newAbsent: absent, reason: reason.trim() }); onDone(`Correction recorded (${r.correction.status.toLowerCase()}). The original value stays in the audit trail.`); } catch (e) { setErr(errorMessage(e, "Correction refused")); setBusy(false); } }}>{busy ? "Submitting…" : "Submit correction"}</button></>}>
      <div className="space-y-3">
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
        <p className="text-[13px]">Current: <strong>{row.entry?.isAbsent ? "Absent" : row.entry?.marks ?? "blank"}</strong> ({row.entry?.status.toLowerCase()})</p>
        <FieldLabel label={`New marks (0 – ${max})`} error={bad}><input className={inputCls} inputMode="decimal" disabled={absent} value={marks} onChange={(e) => setMarks(e.target.value)} /></FieldLabel>
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="accent-[#7A1526]" checked={absent} onChange={(e) => { setAbsent(e.target.checked); if (e.target.checked) setMarks(""); }} /> Mark absent</label>
        <FieldLabel label="Reason (kept in the audit trail) *" hint="At least 10 characters"><textarea className={`${inputCls} !h-20 py-2`} value={reason} onChange={(e) => setReason(e.target.value)} /></FieldLabel>
        <p className="text-[11.5px] text-[#6B5B51]">Depending on this deployment's setting the correction is applied immediately or waits for a second person to approve it. A published result blocks it.</p>
      </div>
    </Overlay>
  );
};
