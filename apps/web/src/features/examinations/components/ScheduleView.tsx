import React, { useEffect, useMemo, useState } from "react";
import { Calendar, Plus, Upload, Download, Search, RotateCcw, Eye, Edit2, X, Trash2, AlertCircle } from "lucide-react";
import type { ExamSnapshot, ScheduleRow } from "../types/examination.types";
import { createSchedule, deleteSchedule, duration, istDate, istDay, istInput, istTime, setSchedulePublished, updateSchedule } from "../services/examination.service";
import { errorMessage } from "../../../lib/api";
import { FieldLabel, NotConfigured, Overlay, Pager, downloadCsv, ghostBtn, iconBtn, inputCls, primaryBtn } from "../../../components/NdaUi";
import { BulkScheduleImportModal } from "./BulkScheduleImportModal";

export interface ViewProps {
  snap: ExamSnapshot | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  canManage: boolean;
  canSchedule: boolean;
}

export const PublishPill: React.FC<{ published: boolean }> = ({ published }) => (
  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${published ? "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]" : "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]"}`}>
    <span className={`w-1.5 h-1.5 rounded-full ${published ? "bg-[#137333]" : "bg-[#B06000]"}`} aria-hidden="true" />{published ? "Published" : "Draft"}
  </span>
);

const CalendarArt: React.FC = () => (
  <svg width="96" height="84" viewBox="0 0 96 84" fill="none" aria-hidden="true" className="mx-auto">
    <ellipse cx="48" cy="76" rx="34" ry="5" fill="#E8DDCE" />
    <rect x="16" y="14" width="64" height="58" rx="8" fill="#FCF9F5" stroke="#C5A059" strokeWidth="2" />
    <path d="M16 30h64" stroke="#C5A059" strokeWidth="2" />
    <rect x="16" y="14" width="64" height="16" rx="8" fill="#7A1526" />
    <rect x="30" y="8" width="5" height="14" rx="2.5" fill="#D4AF37" /><rect x="61" y="8" width="5" height="14" rx="2.5" fill="#D4AF37" />
    {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={25 + c * 12} y={38 + r * 10} width="7" height="6" rx="1.5" fill="#E8DDCE" />))}
    <circle cx="70" cy="64" r="11" fill="#FCF9F5" stroke="#B3261E" strokeWidth="2" /><path d="M65.5 59.5l9 9M74.5 59.5l-9 9" stroke="#B3261E" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/* ───────────── schedule form ───────────── */
const ScheduleForm: React.FC<{ snap: ExamSnapshot; row: ScheduleRow | null; onClose: () => void; onSaved: (m: string) => void }> = ({ snap, row, onClose, onSaved }) => {
  const [v, setV] = useState({
    title: row?.title ?? "", examTypeId: row?.examTypeId ?? "", classGroupId: row?.classGroupId ?? "", subjectId: row?.subjectId ?? "",
    assessmentId: row?.assessmentId ?? "", startsAt: row ? istInput(row.startsAt) : "", endsAt: row ? istInput(row.endsAt) : "",
    venue: row?.venue ?? "", notes: row?.notes ?? "", reason: "",
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV((p) => ({ ...p, [k]: e.target.value }));
  const cls = snap.classes.find((c) => c.id === v.classGroupId);
  const assessments = snap.assessments.filter((a) => a.status !== "CANCELLED" && (!v.classGroupId || a.classGroupId === v.classGroupId) && (!v.subjectId || a.subjectId === v.subjectId) && (!v.examTypeId || a.examTypeId === v.examTypeId));
  const needsReason = !!row?.published;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const fe: Record<string, string> = {};
    if (!v.title.trim()) fe.title = "Title is required";
    if (!v.examTypeId) fe.examTypeId = "Choose an examination type";
    if (!v.startsAt) fe.startsAt = "Start is required";
    if (!v.endsAt) fe.endsAt = "End is required";
    if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt) fe.endsAt = "End must be after the start";
    if (needsReason && v.reason.trim().length < 5) fe.reason = "A published schedule needs a reason (at least 5 characters)";
    setErrs(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    try {
      const body = {
        examTypeId: v.examTypeId, title: v.title.trim(), startsAt: v.startsAt, endsAt: v.endsAt,
        classGroupId: v.classGroupId || null, subjectId: v.subjectId || null, semesterId: cls?.semesterId ?? null, assessmentId: v.assessmentId || null,
        venue: v.venue.trim() || null, notes: v.notes.trim() || null,
      };
      if (row) await updateSchedule(row.id, { ...body, ...(needsReason ? { reason: v.reason.trim() } : {}) });
      else await createSchedule(body);
      onSaved(row ? "Schedule updated." : "Examination scheduled.");
    } catch (ex) { setErr(errorMessage(ex, "Could not save the schedule")); }
    finally { setBusy(false); }
  };

  return (
    <Overlay side wide title={row ? "Edit Examination Schedule" : "Schedule Exam"} subtitle="Times are Asia/Kolkata (IST)" onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="submit" form="sched-form" disabled={busy} className={primaryBtn}>{busy ? "Saving…" : row ? "Save changes" : "Schedule exam"}</button></>}>
      <form id="sched-form" onSubmit={submit} noValidate className="space-y-4">
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{err}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2"><FieldLabel label="Title *" error={errs.title}><input className={inputCls} maxLength={160} value={v.title} onChange={set("title")} /></FieldLabel></div>
          <FieldLabel label="Examination type *" error={errs.examTypeId} hint={snap.examTypes.length === 0 ? "No examination types are configured." : undefined}>
            <select className={inputCls} value={v.examTypeId} onChange={set("examTypeId")}><option value="">Select…</option>{snap.examTypes.filter((t) => t.active || t.id === row?.examTypeId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          </FieldLabel>
          <FieldLabel label="Class" hint={cls ? `Semester ${snap.semesters.find((s) => s.id === cls.semesterId)?.label ?? "not set"}` : "Optional"}>
            <select className={inputCls} value={v.classGroupId} onChange={set("classGroupId")}><option value="">No class</option>{snap.classes.filter((c) => c.active || c.id === row?.classGroupId).map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}</select>
          </FieldLabel>
          <FieldLabel label="Subject"><select className={inputCls} value={v.subjectId} onChange={set("subjectId")}><option value="">No subject</option>{snap.subjects.filter((s) => s.active || s.id === row?.subjectId).map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</select></FieldLabel>
          <FieldLabel label="Assessment" hint="Must match the chosen type, class and subject; it supplies the maximum marks.">
            <select className={inputCls} value={v.assessmentId} onChange={set("assessmentId")}><option value="">None</option>{assessments.map((a) => <option key={a.id} value={a.id}>{a.title} · {a.subjectCode} · {a.classCode} · {a.maxMarks} marks</option>)}</select>
          </FieldLabel>
          <FieldLabel label="Starts (IST) *" error={errs.startsAt}><input className={inputCls} type="datetime-local" value={v.startsAt} onChange={set("startsAt")} /></FieldLabel>
          <FieldLabel label="Ends (IST) *" error={errs.endsAt} hint={v.startsAt && v.endsAt && v.endsAt > v.startsAt ? `Duration ${duration(`${v.startsAt}+05:30`, `${v.endsAt}+05:30`)}` : undefined}><input className={inputCls} type="datetime-local" value={v.endsAt} onChange={set("endsAt")} /></FieldLabel>
          <div className="sm:col-span-2"><FieldLabel label="Venue"><input className={inputCls} maxLength={160} value={v.venue} onChange={set("venue")} /></FieldLabel></div>
          <div className="sm:col-span-2"><FieldLabel label="Notes"><textarea className={`${inputCls} !h-16 py-2`} maxLength={1000} value={v.notes} onChange={set("notes")} /></FieldLabel></div>
          {needsReason && <div className="sm:col-span-2"><FieldLabel label="Reason for changing a published schedule *" error={errs.reason}><textarea className={`${inputCls} !h-16 py-2`} value={v.reason} onChange={set("reason")} /></FieldLabel></div>}
        </div>
        <p className="text-[11.5px] text-[#6B5B51]">The server rejects a class with two papers at the same time, an inactive type or class, and an assessment that does not match.</p>
      </form>
    </Overlay>
  );
};

/* ───────────── workspace ───────────── */
export const ScheduleView: React.FC<ViewProps> = ({ snap, loading, error, onRetry, onChanged, canSchedule }) => {
  const [f, setF] = useState({ year: "ALL", type: "ALL", stream: "ALL", course: "ALL", semester: "ALL", status: "ALL" });
  const [q, setQ] = useState("");
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [form, setForm] = useState<{ row: ScheduleRow | null } | null>(null);
  const [view, setView] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "delete" | "publish" | "unpublish"; row: ScheduleRow } | null>(null);
  const [reason, setReason] = useState("");
  const [cErr, setCErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => { if (text.trim() === q) return; const t = setTimeout(() => { setQ(text.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [text, q]);
  const setFilter = (k: keyof typeof f, val: string) => {
    setF((p) => {
      const n = { ...p, [k]: val };
      if (k === "stream") n.course = "ALL";
      if (k === "year") n.semester = "ALL";
      return n;
    });
    setPage(1);
  };

  const rows = useMemo(() => {
    if (!snap) return [];
    const n = q.toLowerCase();
    return snap.schedules.filter((s) => {
      if (f.year !== "ALL" && s.academicYearId !== f.year) return false;
      if (f.type !== "ALL" && s.examTypeId !== f.type) return false;
      if (f.stream !== "ALL" && s.streamId !== f.stream) return false;
      if (f.course !== "ALL" && s.courseId !== f.course) return false;
      if (f.semester !== "ALL" && s.semesterId !== f.semester) return false;
      if (f.status !== "ALL" && s.published !== (f.status === "PUBLISHED")) return false;
      if (n && !`${s.title} ${s.subjectCode ?? ""} ${s.subjectName ?? ""} ${s.examTypeName}`.toLowerCase().includes(n)) return false;
      return true;
    });
  }, [snap, f, q]);
  useEffect(() => { setSelected(new Set()); }, [f, q, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pg = Math.min(page, totalPages);
  const pageRows = rows.slice((pg - 1) * pageSize, pg * pageSize);
  const filtered = !!q || Object.values(f).some((x) => x !== "ALL");
  const reset = () => { setF({ year: "ALL", type: "ALL", stream: "ALL", course: "ALL", semester: "ALL", status: "ALL" }); setText(""); setQ(""); setPage(1); };
  const viewing = snap?.schedules.find((s) => s.id === view) ?? null;
  const allChecked = pageRows.length > 0 && selected.size === pageRows.length;

  const exportCsv = () => {
    const src = selected.size ? rows.filter((r) => selected.has(r.id)) : rows;
    downloadCsv("nda_exam_schedule", ["Examination", "Subject Code", "Subject", "Type", "Class", "Date (IST)", "Day", "Start", "End", "Duration", "Max Marks", "Venue", "Status"],
      src.map((s) => [s.title, s.subjectCode, s.subjectName, s.examTypeName, s.classCode, istDate(s.startsAt), istDay(s.startsAt), istTime(s.startsAt), istTime(s.endsAt), duration(s.startsAt, s.endsAt), s.maxMarks, s.venue, s.published ? "Published" : "Draft"]));
  };

  const runConfirm = async () => {
    if (!confirm) return;
    setBusy(true); setCErr(null);
    try {
      if (confirm.kind === "delete") await deleteSchedule(confirm.row.id, reason.trim());
      else await setSchedulePublished(confirm.row.id, confirm.kind === "publish", reason.trim() || undefined);
      setNotice(confirm.kind === "delete" ? "Schedule removed." : confirm.kind === "publish" ? "Schedule published." : "Schedule unpublished.");
      setConfirm(null); setReason(""); setView(null); onChanged();
    } catch (e) { setCErr(errorMessage(e, "Request failed")); }
    finally { setBusy(false); }
  };

  const cols = 11;
  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0"><Calendar className="w-5 h-5" /></div>
            <div><h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">Examination Schedule</h2><p className="text-[12.5px] text-[#6B5B51]">Create and manage examination timetables for continuous assessments, practical examinations and semester examinations.</p></div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {canSchedule && <button type="button" className={primaryBtn} disabled={!snap} onClick={() => setForm({ row: null })}><Plus className="w-4 h-4" strokeWidth={2.4} />Schedule Exam</button>}
            {canSchedule && <button type="button" className={ghostBtn} onClick={() => setImportOpen(true)}><Upload className="w-3.5 h-3.5 text-[#7A1526]" />Import</button>}
            <button type="button" className={ghostBtn} onClick={exportCsv} disabled={rows.length === 0}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export</button>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 min-[1500px]:grid-cols-7 gap-3 items-end">
          <FieldLabel label="Academic year"><select className={inputCls} value={f.year} onChange={(e) => setFilter("year", e.target.value)}><option value="ALL">All years</option>{snap?.years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select></FieldLabel>
          <FieldLabel label="Exam type"><select className={inputCls} value={f.type} onChange={(e) => setFilter("type", e.target.value)}><option value="ALL">All types</option>{snap?.examTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></FieldLabel>
          <FieldLabel label="Academic stream"><select className={inputCls} value={f.stream} onChange={(e) => setFilter("stream", e.target.value)}><option value="ALL">All streams</option>{snap?.streams.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></FieldLabel>
          <FieldLabel label="Course / batch"><select className={inputCls} value={f.course} onChange={(e) => setFilter("course", e.target.value)}><option value="ALL">All courses</option>{snap?.courses.filter((c) => f.stream === "ALL" || c.streamId === f.stream).map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></FieldLabel>
          <FieldLabel label="Semester"><select className={inputCls} value={f.semester} onChange={(e) => setFilter("semester", e.target.value)}><option value="ALL">All semesters</option>{snap?.semesters.filter((s) => f.year === "ALL" || s.academicYearId === f.year).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></FieldLabel>
          <FieldLabel label="Status"><select className={inputCls} value={f.status} onChange={(e) => setFilter("status", e.target.value)}><option value="ALL">All</option><option value="PUBLISHED">Published</option><option value="DRAFT">Draft</option></select></FieldLabel>
          <div className="col-span-2 md:col-span-4 min-[1500px]:col-span-1 flex gap-2 items-end">
            <div className="relative flex-1 min-w-0"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" /><input type="search" aria-label="Search schedules" placeholder="Subject, exam or title…" className={`${inputCls} pl-8`} value={text} onChange={(e) => setText(e.target.value)} /></div>
            <button type="button" className={`${ghostBtn} !px-2.5`} onClick={reset} aria-label="Reset filters" title="Reset filters"><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>
        </div>
        {snap?.schedulesTruncated && <p className="mt-2 text-[11.5px] text-[#8A5300]">The server returns at most 500 schedules; older or later ones may be missing from this list.</p>}
      </div>
      {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button></div>}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12.5px] text-[#231A17] border-collapse">
          <thead>
            <tr className="bg-[#50131E] text-[#FAF6EE] text-[11px] uppercase tracking-wider font-semibold">
              <th className="py-3 pl-3 pr-1.5 w-9"><input type="checkbox" aria-label="Select all rows" className="accent-[#C5A059]" checked={allChecked} disabled={!pageRows.length} onChange={() => setSelected(allChecked ? new Set() : new Set(pageRows.map((r) => r.id)))} /></th>
              {["Examination", "Subject code", "Subject name", "Exam type", "Class", "Date", "Time", "Max marks", "Status", "Actions"].map((h) => (
                <th
                  key={h}
                  className={`py-3 px-2 whitespace-nowrap ${h === "Actions"
                      ? "text-center pr-3 sticky right-0 bg-[#50131E] shadow-[-6px_0_10px_-6px_rgba(0,0,0,0.35)]"
                      : ""
                    }`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody aria-busy={loading}>
            {loading && !snap ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={cols} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
              : error ? <tr><td colSpan={cols} className="py-14 text-center"><AlertCircle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" /><p className="font-semibold">Could not load examination schedules</p><p className="text-xs text-[#6B5B51] mt-1">{error}</p><button type="button" className={`${primaryBtn} mt-3 !h-8`} onClick={onRetry}>Try again</button></td></tr>
                : pageRows.length === 0 ? (
                  <tr><td colSpan={cols} className="py-10 text-center">
                    <CalendarArt />
                    <p className="font-serif font-bold text-lg text-[#7A1526] mt-3">No Examination Schedules Found</p>
                    <p className="text-[13px] text-[#6B5B51] mt-1 max-w-md mx-auto">{filtered ? "No examination schedules match the current filters." : "No examination schedules have been configured for the selected academic context."}</p>
                    <div className="mt-4 flex justify-center gap-2">
                      {filtered && <button type="button" className={ghostBtn} onClick={reset}><RotateCcw className="w-3.5 h-3.5" />Clear filters</button>}
                      {canSchedule && <button type="button" className={primaryBtn} onClick={() => setForm({ row: null })}><Plus className="w-4 h-4" strokeWidth={2.4} />Schedule Examination</button>}
                    </div>
                  </td></tr>
                ) : pageRows.map((s, i) => (
                  <tr key={s.id} onClick={() => setView(s.id)} className={`group h-[54px] border-b border-[#F0E6D8] cursor-pointer hover:bg-[#F8F0E2] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`}>
                    <td className="pl-3 pr-1.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${s.title}`} className="accent-[#7A1526]" checked={selected.has(s.id)} onChange={() => setSelected((p) => { const n = new Set(p); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })} /></td>
                    <td className="px-2 font-semibold max-w-[150px] truncate" title={s.title}>{s.title}</td>
                    <td className="px-2 font-mono font-semibold text-[#7A1526] whitespace-nowrap">{s.subjectCode ?? <NotConfigured>—</NotConfigured>}</td>
                    <td className="px-2 max-w-[140px] truncate" title={s.subjectName ?? undefined}>{s.subjectName ?? <NotConfigured>—</NotConfigured>}</td>
                    <td className="px-2 whitespace-nowrap">{s.examTypeName}</td>
                    <td className="px-2 whitespace-nowrap">{s.classCode ? <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11px] font-semibold">{s.classCode}</span> : <NotConfigured>—</NotConfigured>}</td>
                    <td className="px-2 whitespace-nowrap tabular-nums">
                      <div>{istDate(s.startsAt)}</div>
                      <div className="text-[11px] text-[#6B5B51]">{istDay(s.startsAt)}</div>
                    </td>
                    <td className="px-2 whitespace-nowrap tabular-nums">
                      <div>{istTime(s.startsAt)}–{istTime(s.endsAt)}</div>
                      <div className="text-[11px] text-[#6B5B51]">{duration(s.startsAt, s.endsAt)}</div>
                    </td>
                    <td className="px-2 tabular-nums whitespace-nowrap">{s.maxMarks ?? <NotConfigured>No assessment</NotConfigured>}</td>
                    <td className="px-2 whitespace-nowrap"><PublishPill published={s.published} /></td>
                    <td
                      className={`px-2 pr-3 text-center whitespace-nowrap sticky right-0 shadow-[-6px_0_10px_-6px_rgba(61,13,25,0.12)] group-hover:bg-[#F8F0E2] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"
                        }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button type="button" className={iconBtn} title="View" aria-label={`View ${s.title}`} onClick={() => setView(s.id)}><Eye className="w-4 h-4" /></button>
                      {canSchedule && <button type="button" className={iconBtn} title="Edit" aria-label={`Edit ${s.title}`} onClick={() => setForm({ row: s })}><Edit2 className="w-4 h-4" /></button>}
                      {canSchedule && !s.published && <button type="button" className={iconBtn} title="Delete draft" aria-label={`Delete ${s.title}`} onClick={() => { setReason(""); setCErr(null); setConfirm({ kind: "delete", row: s }); }}><Trash2 className="w-4 h-4" /></button>}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <Pager page={pg} pageSize={pageSize} total={rows.length} totalPages={totalPages} noun="examination schedules" onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />

      {form && snap && <ScheduleForm snap={snap} row={form.row} onClose={() => setForm(null)} onSaved={(m) => { setForm(null); setNotice(m); onChanged(); }} />}
      {viewing && !form && !confirm && (
        <Overlay side wide title={viewing.title} subtitle={viewing.examTypeName} onClose={() => setView(null)}
          footer={<>
            {canSchedule && <button type="button" className={ghostBtn} onClick={() => { setReason(""); setCErr(null); setConfirm({ kind: viewing.published ? "unpublish" : "publish", row: viewing }); }}>{viewing.published ? "Unpublish" : "Publish"}</button>}
            {canSchedule && <button type="button" className={primaryBtn} onClick={() => { setForm({ row: viewing }); setView(null); }}><Edit2 className="w-3.5 h-3.5" />Edit</button>}
          </>}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5 text-[13px]">
            {([
              ["Status", <PublishPill key="s" published={viewing.published} />], ["Exam type", viewing.examTypeName],
              ["Date (IST)", istDate(viewing.startsAt)], ["Day", istDay(viewing.startsAt)],
              ["Time", `${istTime(viewing.startsAt)} – ${istTime(viewing.endsAt)}`], ["Duration", duration(viewing.startsAt, viewing.endsAt)],
              ["Subject", viewing.subjectCode ? `${viewing.subjectCode} ${viewing.subjectName ?? ""}` : null], ["Class", viewing.classCode],
              ["Stream", viewing.streamName], ["Course", viewing.courseCode],
              ["Semester", viewing.semesterLabel], ["Academic year", viewing.academicYearLabel],
              ["Maximum marks", viewing.maxMarks == null ? null : String(viewing.maxMarks)], ["Venue", viewing.venue],
              ["Notes", viewing.notes], ["Published at", viewing.publishedAt ? `${istDate(viewing.publishedAt)}, ${istTime(viewing.publishedAt)}` : null],
            ] as [string, React.ReactNode][]).map(([l, val]) => <div key={l} className="min-w-0"><dt className="text-[10.5px] uppercase tracking-wider font-semibold text-[#8C7A6B]">{l}</dt><dd className="font-medium break-words">{val || <NotConfigured>Not set</NotConfigured>}</dd></div>)}
          </dl>
          {viewing.maxMarks == null && <p className="mt-3 text-[12px] text-[#6B5B51]">Maximum marks come from a linked assessment; none is linked to this schedule.</p>}
        </Overlay>
      )}
      {confirm && (
        <Overlay title={confirm.kind === "delete" ? "Remove draft schedule" : confirm.kind === "publish" ? "Publish schedule" : "Unpublish schedule"} subtitle={confirm.row.title} onClose={() => setConfirm(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setConfirm(null)}>Cancel</button><button type="button" disabled={busy || (confirm.kind === "delete" && reason.trim().length < 5)} className={primaryBtn} onClick={runConfirm}>{busy ? "Working…" : confirm.kind === "delete" ? "Remove" : confirm.kind === "publish" ? "Publish" : "Unpublish"}</button></>}>
          {cErr && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{cErr}</div>}
          <p className="text-[13px] mb-3">{confirm.kind === "delete" ? "Only an unpublished draft can be removed. The removed record is kept in the audit log." : confirm.kind === "publish" ? "Published schedules are visible to everyone with examination access." : "The schedule goes back to draft and is hidden from non-managers."}</p>
          <FieldLabel label={confirm.kind === "delete" ? "Reason *" : "Reason (optional)"} hint={confirm.kind === "delete" ? "At least 5 characters" : undefined}><textarea className={`${inputCls} !h-20 py-2`} value={reason} onChange={(e) => setReason(e.target.value)} /></FieldLabel>
        </Overlay>
      )}
      <BulkScheduleImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} onSuccess={onChanged} />
    </section>
  );
};
