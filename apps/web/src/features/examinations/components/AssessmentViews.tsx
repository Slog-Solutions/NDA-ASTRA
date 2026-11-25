import React, { useEffect, useMemo, useState } from "react";
import { Scale, BookOpen, SlidersHorizontal, Plus, Search, RotateCcw, Download, X, AlertCircle, SearchX } from "lucide-react";
import { ASSESSMENT_TRANSITIONS, type AssessmentRow, type AssessmentStatus, type ExamSnapshot } from "../types/examination.types";
import { amendAssessment, createAssessment, istDateTime, setAssessmentStatus } from "../services/examination.service";
import { errorMessage } from "../../../lib/api";
import { FieldLabel, NotConfigured, Overlay, Pager, downloadCsv, ghostBtn, inputCls, primaryBtn } from "../../../components/NdaUi";
import type { ViewProps } from "./ScheduleView";

/* ───────────── shared bits ───────────── */
interface Group {
  key: string;
  subjectId: string; subjectCode: string; subjectName: string;
  classGroupId: string | null; classCode: string | null; courseId: string | null; courseCode: string | null;
  streamId: string | null; streamName: string | null; semesterId: string | null; semesterLabel: string | null; academicYearId: string | null;
  assessments: AssessmentRow[];
  totalWeightage: number;
  totalMax: number;
}

const STATUS_CLS: Record<AssessmentStatus, string> = {
  PLANNED: "bg-[#E8EEF9] text-[#1E4E8C] border-[#D2DEF2]", OPEN: "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]",
  CLOSED: "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]", LOCKED: "bg-[#F1F1F1] text-[#555] border-[#DDD]", CANCELLED: "bg-[#FCE8E6] text-[#B3261E] border-[#FAD2CF]",
};
export const AssessmentStatusPill: React.FC<{ s: AssessmentStatus }> = ({ s }) => (
  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${STATUS_CLS[s]}`}>{s.charAt(0) + s.slice(1).toLowerCase()}</span>
);

const Balance: React.FC<{ total: number }> = ({ total }) => (
  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border tabular-nums ${total === 100 ? "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]" : total > 100 ? "bg-[#FCE8E6] text-[#B3261E] border-[#FAD2CF]" : "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]"}`}>
    {total}{total === 100 ? " · complete" : total > 100 ? " · over 100" : " · under 100"}
  </span>
);

const groupsOf = (snap: ExamSnapshot | null): Group[] => {
  if (!snap) return [];
  const m = new Map<string, Group>();
  for (const a of snap.assessments) {
    if (a.status === "CANCELLED") continue;
    const k = `${a.classGroupId}:${a.semesterId}:${a.subjectId}`;
    const g = m.get(k) ?? {
      key: k, subjectId: a.subjectId, subjectCode: a.subjectCode, subjectName: a.subjectName, classGroupId: a.classGroupId, classCode: a.classCode,
      courseId: a.courseId, courseCode: a.courseCode, streamId: a.streamId, streamName: a.streamName, semesterId: a.semesterId, semesterLabel: a.semesterLabel,
      academicYearId: a.academicYearId, assessments: [], totalWeightage: 0, totalMax: 0,
    };
    g.assessments.push(a);
    g.totalWeightage = Math.round((g.totalWeightage + a.weightage) * 100) / 100;
    g.totalMax += a.maxMarks;
    m.set(k, g);
  }
  return [...m.values()].sort((x, y) => (x.classCode ?? "").localeCompare(y.classCode ?? "") || x.subjectCode.localeCompare(y.subjectCode));
};

type Fx = { year: string; stream: string; course: string; semester: string; cls: string; subject: string; extra: string };
const F0: Fx = { year: "ALL", stream: "ALL", course: "ALL", semester: "ALL", cls: "ALL", subject: "ALL", extra: "ALL" };

/** Academic-context filter row shared by the three pages (stream narrows course; year narrows semester). */
const Filters: React.FC<{ snap: ExamSnapshot | null; f: Fx; set: (k: keyof Fx, v: string) => void; text: string; setText: (s: string) => void; reset: () => void; extra?: React.ReactNode; noun: string }> = ({ snap, f, set, text, setText, reset, extra, noun }) => (
  <div className="grid grid-cols-2 md:grid-cols-4 min-[1500px]:grid-cols-7 gap-3 items-end">
    <FieldLabel label="Academic year"><select className={inputCls} value={f.year} onChange={(e) => set("year", e.target.value)}><option value="ALL">All years</option>{snap?.years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select></FieldLabel>
    <FieldLabel label="Stream"><select className={inputCls} value={f.stream} onChange={(e) => set("stream", e.target.value)}><option value="ALL">All streams</option>{snap?.streams.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></FieldLabel>
    <FieldLabel label="Course"><select className={inputCls} value={f.course} onChange={(e) => set("course", e.target.value)}><option value="ALL">All courses</option>{snap?.courses.filter((c) => f.stream === "ALL" || c.streamId === f.stream).map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></FieldLabel>
    <FieldLabel label="Semester"><select className={inputCls} value={f.semester} onChange={(e) => set("semester", e.target.value)}><option value="ALL">All semesters</option>{snap?.semesters.filter((s) => f.year === "ALL" || s.academicYearId === f.year).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></FieldLabel>
    <FieldLabel label="Subject"><select className={inputCls} value={f.subject} onChange={(e) => set("subject", e.target.value)}><option value="ALL">All subjects</option>{snap?.subjects.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}</select></FieldLabel>
    {extra ?? <div />}
    <div className="col-span-2 md:col-span-4 min-[1500px]:col-span-1 flex gap-2 items-end">
      <div className="relative flex-1 min-w-0"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" /><input type="search" aria-label={`Search ${noun}`} placeholder="Search…" className={`${inputCls} pl-8`} value={text} onChange={(e) => setText(e.target.value)} /></div>
      <button type="button" className={`${ghostBtn} !px-2.5`} onClick={reset} aria-label="Reset filters" title="Reset filters"><RotateCcw className="w-3.5 h-3.5" /></button>
    </div>
  </div>
);

const useFx = () => {
  const [f, setF] = useState<Fx>(F0);
  const [text, setText] = useState("");
  const set = (k: keyof Fx, v: string) => setF((p) => { const n = { ...p, [k]: v }; if (k === "stream") n.course = "ALL"; if (k === "year") n.semester = "ALL"; return n; });
  const reset = () => { setF(F0); setText(""); };
  const filtered = text.trim() !== "" || Object.values(f).some((x) => x !== "ALL");
  return { f, set, text, setText, reset, filtered };
};

const ctxMatch = (f: Fx, x: { academicYearId: string | null; streamId: string | null; courseId: string | null; semesterId: string | null; subjectId: string | null; classGroupId?: string | null }) =>
  (f.year === "ALL" || x.academicYearId === f.year) && (f.stream === "ALL" || x.streamId === f.stream) && (f.course === "ALL" || x.courseId === f.course) &&
  (f.semester === "ALL" || x.semesterId === f.semester) && (f.subject === "ALL" || x.subjectId === f.subject) && (f.cls === "ALL" || x.classGroupId === f.cls);

const Shell: React.FC<{ icon: React.ReactNode; title: string; subtitle: string; actions?: React.ReactNode; filters: React.ReactNode; notice: string | null; dismiss: () => void; banner?: React.ReactNode; children: React.ReactNode }> = ({ icon, title, subtitle, actions, filters, notice, dismiss, banner, children }) => (
  <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
    <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">{icon}</div>
          <div><h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">{title}</h2><p className="text-[12.5px] text-[#6B5B51]">{subtitle}</p></div>
        </div>
        <div className="flex items-center gap-2">{actions}</div>
      </div>
      {filters}
      {banner}
    </div>
    {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={dismiss}><X className="w-3.5 h-3.5" /></button></div>}
    {children}
  </section>
);

const Empty: React.FC<{ error: string | null; onRetry: () => void; filtered: boolean; noun: string; pending?: string }> = ({ error, onRetry, filtered, noun, pending }) => (
  <div className="py-14 text-center">
    {error ? <AlertCircle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" /> : <SearchX className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" />}
    <p className="text-sm font-semibold">{error ? `Could not load ${noun}` : filtered ? `No ${noun} match the current filters` : pending ?? `No ${noun} configured yet`}</p>
    <p className="text-xs text-[#6B5B51] mt-1">{error ?? (filtered ? "Adjust or reset the filters." : "Nothing has been configured for this context.")}</p>
    {error && <button type="button" onClick={onRetry} className={`${primaryBtn} mt-3 !h-8`}>Try again</button>}
  </div>
);

const th = "py-3 px-3 first:pl-5";
const rowCls = (i: number) => `h-[54px] border-b border-[#F0E6D8] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`;

const useLocalPage = (len: number) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const totalPages = Math.max(1, Math.ceil(len / pageSize));
  const pg = Math.min(page, totalPages);
  useEffect(() => { setPage(1); }, [len]);
  return { pg, pageSize, totalPages, setPage, setPageSize, from: (pg - 1) * pageSize, to: pg * pageSize };
};

/* ───────────── Assessment & Weightage ───────────── */
const AssessmentForm: React.FC<{ snap: ExamSnapshot; onClose: () => void; onSaved: () => void }> = ({ snap, onClose, onSaved }) => {
  const [v, setV] = useState({ subjectId: "", classGroupId: "", examTypeId: "", title: "", category: "", maxMarks: "", weightage: "" });
  const [err, setErr] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((p) => ({ ...p, [k]: e.target.value }));
  const cls = snap.classes.find((c) => c.id === v.classGroupId);
  const semLabel = snap.semesters.find((s) => s.id === cls?.semesterId)?.label;
  const existing = snap.assessments.filter((a) => a.status !== "CANCELLED" && a.subjectId === v.subjectId && a.classGroupId === v.classGroupId && a.semesterId === cls?.semesterId).reduce((s, a) => s + a.weightage, 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const x: Record<string, string> = {};
    if (!v.subjectId) x.subjectId = "Choose a subject";
    if (!v.classGroupId) x.classGroupId = "Choose a class";
    else if (!cls?.semesterId) x.classGroupId = "This class has no semester, so an assessment cannot be created for it";
    if (!v.examTypeId) x.examTypeId = "Choose an examination type";
    if (!v.title.trim()) x.title = "Title is required";
    if (!(Number(v.maxMarks) > 0)) x.maxMarks = "Maximum marks must be greater than 0";
    if (!(Number(v.weightage) > 0)) x.weightage = "Weightage must be greater than 0";
    setFe(x);
    if (Object.keys(x).length) return;
    setBusy(true);
    try {
      await createAssessment({ subjectId: v.subjectId, classGroupId: v.classGroupId, semesterId: cls!.semesterId!, examTypeId: v.examTypeId, title: v.title.trim(), category: v.category.trim() || undefined, maxMarks: Number(v.maxMarks), weightage: Number(v.weightage) });
      onSaved();
    } catch (ex) { setErr(errorMessage(ex, "Could not create the assessment")); } finally { setBusy(false); }
  };
  return (
    <Overlay side wide title="Add Assessment" subtitle="One assessment = one component of a subject for a class" onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="submit" form="assess-form" disabled={busy} className={primaryBtn}>{busy ? "Saving…" : "Create assessment"}</button></>}>
      <form id="assess-form" onSubmit={submit} noValidate className="space-y-3">
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{err}</div>}
        <FieldLabel label="Class *" error={fe.classGroupId} hint={cls ? `Semester: ${semLabel ?? "not set"}` : undefined}><select className={inputCls} value={v.classGroupId} onChange={set("classGroupId")}><option value="">Select…</option>{snap.classes.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}</select></FieldLabel>
        <FieldLabel label="Subject *" error={fe.subjectId} hint="Must be in the confirmed curriculum for the class's stream and semester, when one exists."><select className={inputCls} value={v.subjectId} onChange={set("subjectId")}><option value="">Select…</option>{snap.subjects.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</select></FieldLabel>
        <FieldLabel label="Examination type *" error={fe.examTypeId} hint={snap.examTypes.length === 0 ? "No examination types are configured." : undefined}><select className={inputCls} value={v.examTypeId} onChange={set("examTypeId")}><option value="">Select…</option>{snap.examTypes.filter((t) => t.active).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></FieldLabel>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><FieldLabel label="Title *" error={fe.title}><input className={inputCls} maxLength={120} value={v.title} onChange={set("title")} /></FieldLabel></div>
          <FieldLabel label="Maximum marks *" error={fe.maxMarks}><input className={inputCls} type="number" min="0" step="any" value={v.maxMarks} onChange={set("maxMarks")} /></FieldLabel>
          <FieldLabel label="Weightage *" error={fe.weightage} hint={v.subjectId && v.classGroupId ? `Already allotted for this subject and class: ${existing}` : undefined}><input className={inputCls} type="number" min="0" step="any" value={v.weightage} onChange={set("weightage")} /></FieldLabel>
          <div className="col-span-2"><FieldLabel label="Category"><input className={inputCls} maxLength={60} value={v.category} onChange={set("category")} /></FieldLabel></div>
        </div>
        <p className="text-[11.5px] text-[#6B5B51]">No default values are supplied. The server refuses a subject/class total above 100; whether totals must equal exactly 100 is an NDA decision that is still pending.</p>
      </form>
    </Overlay>
  );
};

const AmendForm: React.FC<{ a: AssessmentRow; onClose: () => void; onSaved: (note?: string) => void }> = ({ a, onClose, onSaved }) => {
  const [max, setMax] = useState(String(a.maxMarks));
  const [w, setW] = useState(String(a.weightage));
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const changed = Number(max) !== a.maxMarks || Number(w) !== a.weightage;
  return (
    <Overlay title="Amend maximum marks / weightage" subtitle={`${a.title} · ${a.subjectCode} · ${a.classCode} (v${a.version})`} onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="button" disabled={busy || !changed || reason.trim().length < 10 || !(Number(max) > 0) || !(Number(w) > 0)} className={primaryBtn} onClick={async () => { setBusy(true); setErr(null); try { const r = await amendAssessment(a.id, { ...(Number(max) !== a.maxMarks ? { maxMarks: Number(max) } : {}), ...(Number(w) !== a.weightage ? { weightage: Number(w) } : {}), reason: reason.trim() }); onSaved(r.note); } catch (e) { setErr(errorMessage(e, "Amendment refused")); setBusy(false); } }}>{busy ? "Saving…" : "Record amendment"}</button></>}>
      <div className="space-y-3">
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
        <div className="grid grid-cols-2 gap-3">
          <FieldLabel label="Maximum marks"><input className={inputCls} type="number" step="any" value={max} onChange={(e) => setMax(e.target.value)} /></FieldLabel>
          <FieldLabel label="Weightage"><input className={inputCls} type="number" step="any" value={w} onChange={(e) => setW(e.target.value)} /></FieldLabel>
        </div>
        <FieldLabel label="Reason (kept with the before / after values) *" hint="At least 10 characters"><textarea className={`${inputCls} !h-20 py-2`} value={reason} onChange={(e) => setReason(e.target.value)} /></FieldLabel>
        <p className="text-[11.5px] text-[#6B5B51]">Result runs already compiled from the old values become stale and must be recompiled. A published result blocks the change.</p>
      </div>
    </Overlay>
  );
};

export const AssessmentWeightageView: React.FC<ViewProps> = ({ snap, loading, error, onRetry, onChanged, canManage }) => {
  const fx = useFx();
  const [balance, setBalance] = useState("ALL");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [amend, setAmend] = useState<AssessmentRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const groups = useMemo(() => groupsOf(snap), [snap]);
  const rows = useMemo(() => {
    const n = fx.text.trim().toLowerCase();
    return groups.filter((g) => ctxMatch(fx.f, g) && (balance === "ALL" || (balance === "COMPLETE" ? g.totalWeightage === 100 : balance === "UNDER" ? g.totalWeightage < 100 : g.totalWeightage > 100)) && (!n || `${g.subjectCode} ${g.subjectName} ${g.classCode}`.toLowerCase().includes(n)));
  }, [groups, fx.f, fx.text, balance]);
  const p = useLocalPage(rows.length);
  const openGroup = groups.find((g) => g.key === open);

  return (
    <Shell icon={<Scale />} title="Assessment & Weightage" subtitle="Configure assessment structures and applicable weightages for authorized academic programmes."
      actions={<>
        {canManage && <button type="button" className={primaryBtn} disabled={!snap} onClick={() => setAdding(true)}><Plus className="w-4 h-4" strokeWidth={2.4} />Add Assessment</button>}
        <button type="button" className={ghostBtn} disabled={rows.length === 0} onClick={() => downloadCsv("nda_assessment_weightage", ["Subject Code", "Subject", "Class", "Course", "Semester", "Assessments", "Total weightage"], rows.map((g) => [g.subjectCode, g.subjectName, g.classCode, g.courseCode, g.semesterLabel, g.assessments.map((a) => `${a.title} (${a.maxMarks} marks, ${a.weightage})`).join("; "), g.totalWeightage]))}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export</button>
      </>}
      filters={<Filters snap={snap} f={fx.f} set={fx.set} text={fx.text} setText={fx.setText} reset={() => { fx.reset(); setBalance("ALL"); }} noun="assessments" extra={<FieldLabel label="Weightage total"><select className={inputCls} value={balance} onChange={(e) => setBalance(e.target.value)}><option value="ALL">Any</option><option value="COMPLETE">Equals 100</option><option value="UNDER">Under 100</option><option value="OVER">Over 100</option></select></FieldLabel>} />}
      banner={<p className="mt-2 text-[11.5px] text-[#6B5B51]">The server refuses a subject/class total above 100. Whether totals must equal exactly 100 is an NDA decision that is still pending, so under-100 totals are shown but not blocked.</p>}
      notice={notice} dismiss={() => setNotice(null)}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-[13px] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className={th}>Subject code</th><th className={th}>Subject</th><th className={th}>Class</th><th className={th}>Course</th><th className={th}>Semester</th><th className={th}>Assessments</th><th className={th}>Total weightage</th></tr></thead>
          <tbody>
            {loading && !snap ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
              : error || rows.length === 0 ? <tr><td colSpan={7}><Empty error={error} onRetry={onRetry} filtered={fx.filtered || balance !== "ALL"} noun="assessments" pending="Assessment policy pending configuration" /></td></tr>
              : rows.slice(p.from, p.to).map((g, i) => (
                <tr key={g.key} className={`${rowCls(i)} cursor-pointer hover:bg-[#F8F0E2]`} onClick={() => setOpen(g.key)}>
                  <td className={`${th} font-mono font-semibold text-[#7A1526] whitespace-nowrap`}>{g.subjectCode}</td>
                  <td className="px-3 font-semibold">{g.subjectName}</td>
                  <td className="px-3 whitespace-nowrap">{g.classCode}</td>
                  <td className="px-3 whitespace-nowrap">{g.courseCode ?? <NotConfigured>—</NotConfigured>}</td>
                  <td className="px-3 whitespace-nowrap">{g.semesterLabel}</td>
                  <td className="px-3 max-w-[300px] truncate" title={g.assessments.map((a) => `${a.title}: ${a.maxMarks} marks, weight ${a.weightage}`).join("\n")}>{g.assessments.map((a) => `${a.title} (${a.maxMarks}/${a.weightage})`).join(", ")}</td>
                  <td className="px-3"><Balance total={g.totalWeightage} /></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Pager page={p.pg} pageSize={p.pageSize} total={rows.length} totalPages={p.totalPages} noun="subject configurations" onPage={p.setPage} onPageSize={(n) => { p.setPageSize(n); p.setPage(1); }} />
      {adding && snap && <AssessmentForm snap={snap} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setNotice("Assessment created."); onChanged(); }} />}
      {openGroup && !amend && (
        <Overlay side wide title={`${openGroup.subjectCode} · ${openGroup.subjectName}`} subtitle={`${openGroup.classCode} · ${openGroup.semesterLabel}`} onClose={() => setOpen(null)}>
          <div className="mb-3 flex items-center justify-between text-[13px]"><span>Total weightage</span><Balance total={openGroup.totalWeightage} /></div>
          <ul className="space-y-2">{openGroup.assessments.map((a) => (
            <li key={a.id} className="bg-[#FCF9F5] border border-[#E8DDCE] rounded-lg px-3 py-2 text-[13px] flex items-center justify-between gap-3">
              <span><strong>{a.title}</strong><span className="block text-[11.5px] text-[#6B5B51]">{a.examTypeName} · v{a.version} · <AssessmentStatusPill s={a.status} /></span></span>
              <span className="text-right whitespace-nowrap tabular-nums">{a.maxMarks} marks · weight {a.weightage}{canManage && a.status !== "CANCELLED" && <button type="button" className={`${ghostBtn} !h-7 !px-2 ml-2`} onClick={() => setAmend(a)}>Amend</button>}</span>
            </li>
          ))}</ul>
        </Overlay>
      )}
      {amend && <AmendForm a={amend} onClose={() => setAmend(null)} onSaved={(note) => { setAmend(null); setNotice(`Amendment recorded.${note ? ` ${note}` : ""}`); onChanged(); }} />}
    </Shell>
  );
};

/* ───────────── Subject Max Marks ───────────── */
export const SubjectMaxMarksView: React.FC<ViewProps> = ({ snap, loading, error, onRetry }) => {
  const fx = useFx();
  const [cfg, setCfg] = useState("ALL");
  const groups = useMemo(() => groupsOf(snap), [snap]);
  /** Active subjects with no assessment anywhere are listed too, so "not configured" is visible rather than hidden. */
  const unconfigured = useMemo(() => {
    if (!snap) return [] as Group[];
    const have = new Set(snap.assessments.filter((a) => a.status !== "CANCELLED").map((a) => a.subjectId));
    return snap.subjects.filter((s) => s.active && !have.has(s.id)).map((s): Group => ({ key: `none:${s.id}`, subjectId: s.id, subjectCode: s.code, subjectName: s.name, classGroupId: null, classCode: null, courseId: null, courseCode: null, streamId: null, streamName: null, semesterId: null, semesterLabel: null, academicYearId: null, assessments: [], totalWeightage: 0, totalMax: 0 }));
  }, [snap]);
  const rows = useMemo(() => {
    const n = fx.text.trim().toLowerCase();
    const anyCtx = fx.f.year !== "ALL" || fx.f.stream !== "ALL" || fx.f.course !== "ALL" || fx.f.semester !== "ALL" || fx.f.cls !== "ALL";
    const pool = [...groups, ...(anyCtx ? [] : unconfigured)];
    return pool.filter((g) => (g.classGroupId === null ? (fx.f.subject === "ALL" || g.subjectId === fx.f.subject) : ctxMatch(fx.f, g)) && (cfg === "ALL" || (cfg === "CONFIGURED" ? g.assessments.length > 0 : g.assessments.length === 0)) && (!n || `${g.subjectCode} ${g.subjectName}`.toLowerCase().includes(n)));
  }, [groups, unconfigured, fx.f, fx.text, cfg]);
  const p = useLocalPage(rows.length);
  return (
    <Shell icon={<BookOpen />} title="Subject Maximum Marks" subtitle="Review the maximum marks configured on subject-linked assessments."
      actions={<button type="button" className={ghostBtn} disabled={rows.length === 0} onClick={() => downloadCsv("nda_subject_max_marks", ["Subject Code", "Subject", "Class", "Semester", "Assessment maxima", "Sum of maxima"], rows.map((g) => [g.subjectCode, g.subjectName, g.classCode, g.semesterLabel, g.assessments.map((a) => `${a.title}: ${a.maxMarks}`).join("; "), g.assessments.length ? g.totalMax : "Not configured"]))}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export</button>}
      filters={<Filters snap={snap} f={fx.f} set={fx.set} text={fx.text} setText={fx.setText} reset={() => { fx.reset(); setCfg("ALL"); }} noun="subjects" extra={<FieldLabel label="Configuration"><select className={inputCls} value={cfg} onChange={(e) => setCfg(e.target.value)}><option value="ALL">All</option><option value="CONFIGURED">Configured</option><option value="NONE">Not configured</option></select></FieldLabel>} />}
      banner={<p className="mt-2 text-[11.5px] text-[#6B5B51]">Maximum marks are stored on each assessment, one value per assessment. Theory and practical maxima are not separate fields in the backend, so they are not shown. Change them under Assessment &amp; Weightage (amendment).</p>}
      notice={null} dismiss={() => undefined}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-[13px] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className={th}>Subject code</th><th className={th}>Subject</th><th className={th}>Class</th><th className={th}>Semester</th><th className={th}>Assessment maxima</th><th className={`${th} text-right`}>Sum of maxima</th><th className={th}>Configuration</th></tr></thead>
          <tbody>
            {loading && !snap ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
              : error || rows.length === 0 ? <tr><td colSpan={7}><Empty error={error} onRetry={onRetry} filtered={fx.filtered || cfg !== "ALL"} noun="subjects" /></td></tr>
              : rows.slice(p.from, p.to).map((g, i) => (
                <tr key={g.key} className={rowCls(i)}>
                  <td className={`${th} font-mono font-semibold text-[#7A1526] whitespace-nowrap`}>{g.subjectCode}</td>
                  <td className="px-3 font-semibold">{g.subjectName}</td>
                  <td className="px-3 whitespace-nowrap">{g.classCode ?? <NotConfigured>—</NotConfigured>}</td>
                  <td className="px-3 whitespace-nowrap">{g.semesterLabel ?? <NotConfigured>—</NotConfigured>}</td>
                  <td className="px-3">{g.assessments.length ? g.assessments.map((a) => `${a.title}: ${a.maxMarks}`).join(" · ") : <NotConfigured>No assessment</NotConfigured>}</td>
                  <td className="px-3 text-right tabular-nums font-semibold">{g.assessments.length ? g.totalMax : <NotConfigured>Not configured</NotConfigured>}</td>
                  <td className="px-3">{g.assessments.length ? <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]">Configured</span> : <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]">Not configured</span>}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Pager page={p.pg} pageSize={p.pageSize} total={rows.length} totalPages={p.totalPages} noun="subject rows" onPage={p.setPage} onPageSize={(n) => { p.setPageSize(n); p.setPage(1); }} />
    </Shell>
  );
};

/* ───────────── Exam Status & Control ───────────── */
export const ExamStatusView: React.FC<ViewProps> = ({ snap, loading, error, onRetry, onChanged, canManage }) => {
  const fx = useFx();
  const [status, setStatus] = useState("ALL");
  const [dlg, setDlg] = useState<{ a: AssessmentRow; to: AssessmentStatus } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const groupTotals = useMemo(() => new Map(groupsOf(snap).map((g) => [g.key, g.totalWeightage])), [snap]);
  const rows = useMemo(() => {
    const n = fx.text.trim().toLowerCase();
    return (snap?.assessments ?? []).filter((a) => ctxMatch(fx.f, a) && (status === "ALL" || a.status === status) && (!n || `${a.title} ${a.subjectCode} ${a.subjectName} ${a.classCode}`.toLowerCase().includes(n)));
  }, [snap, fx.f, fx.text, status]);
  const p = useLocalPage(rows.length);
  const run = async () => {
    if (!dlg) return;
    setBusy(true); setErr(null);
    try { await setAssessmentStatus(dlg.a.id, dlg.to, reason.trim() || undefined); setNotice(`${dlg.a.title} is now ${dlg.to.toLowerCase()}.`); setDlg(null); setReason(""); onChanged(); }
    catch (e) { setErr(errorMessage(e, "Status change refused")); }
    finally { setBusy(false); }
  };
  const label = (s: AssessmentStatus) => ({ OPEN: "Open entry", CLOSED: "Close entry", LOCKED: "Lock", CANCELLED: "Cancel", PLANNED: "Planned" }[s]);

  return (
    <Shell icon={<SlidersHorizontal />} title="Examination Status & Control" subtitle="Monitor assessment configuration and run the permitted lifecycle actions: Planned, Open, Closed, Locked or Cancelled."
      actions={<button type="button" className={ghostBtn} disabled={rows.length === 0} onClick={() => downloadCsv("nda_assessment_status", ["Assessment", "Subject", "Class", "Exam type", "Max marks", "Weightage", "Entry opens", "Entry closes", "Status"], rows.map((a) => [a.title, a.subjectCode, a.classCode, a.examTypeName, a.maxMarks, a.weightage, a.entryOpensAt ? istDateTime(a.entryOpensAt) : "", a.entryClosesAt ? istDateTime(a.entryClosesAt) : "", a.status]))}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export</button>}
      filters={<Filters snap={snap} f={fx.f} set={fx.set} text={fx.text} setText={fx.setText} reset={() => { fx.reset(); setStatus("ALL"); }} noun="assessments" extra={<FieldLabel label="Status"><select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}><option value="ALL">All</option>{(["PLANNED", "OPEN", "CLOSED", "LOCKED", "CANCELLED"] as const).map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}</select></FieldLabel>} />}
      banner={<p className="mt-2 text-[11.5px] text-[#6B5B51]">Transitions follow the server: Planned → Open → Closed → Locked (Closed can reopen; Locked and Cancelled are final). Cancelling is refused once marks exist. Every change is audited.</p>}
      notice={notice} dismiss={() => setNotice(null)}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-left text-[13px] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className={th}>Assessment</th><th className={th}>Subject</th><th className={th}>Class</th><th className={th}>Exam type</th><th className={th}>Entry window (IST)</th><th className={th}>Readiness</th><th className={th}>Status</th><th className={`${th} text-center`}>Actions</th></tr></thead>
          <tbody>
            {loading && !snap ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
              : error || rows.length === 0 ? <tr><td colSpan={8}><Empty error={error} onRetry={onRetry} filtered={fx.filtered || status !== "ALL"} noun="assessments" /></td></tr>
              : rows.slice(p.from, p.to).map((a, i) => {
                const tot = groupTotals.get(`${a.classGroupId}:${a.semesterId}:${a.subjectId}`) ?? 0;
                return (
                  <tr key={a.id} className={rowCls(i)}>
                    <td className={`${th} font-semibold`}>{a.title}<span className="block text-[11.5px] font-normal text-[#6B5B51]">{a.maxMarks} marks · weight {a.weightage}</span></td>
                    <td className="px-3"><span className="font-mono font-semibold text-[#7A1526]">{a.subjectCode}</span> <span className="text-[#4A3B32]">{a.subjectName}</span></td>
                    <td className="px-3 whitespace-nowrap">{a.classCode}</td>
                    <td className="px-3 whitespace-nowrap">{a.examTypeName}</td>
                    <td className="px-3 whitespace-nowrap text-[12px]">{a.entryOpensAt || a.entryClosesAt ? <>{a.entryOpensAt ? istDateTime(a.entryOpensAt) : "—"}<span className="block">{a.entryClosesAt ? istDateTime(a.entryClosesAt) : "—"}</span></> : <NotConfigured>No window set</NotConfigured>}</td>
                    <td className="px-3 whitespace-nowrap">{a.maxMarks > 0 && tot > 0 ? <Balance total={tot} /> : <NotConfigured>Incomplete</NotConfigured>}</td>
                    <td className="px-3"><AssessmentStatusPill s={a.status} /></td>
                    <td className="px-3 text-center whitespace-nowrap">
                      {canManage ? (ASSESSMENT_TRANSITIONS[a.status].length ? ASSESSMENT_TRANSITIONS[a.status].map((to) => <button key={to} type="button" className={`${ghostBtn} !h-7 !px-2 mr-1 last:mr-0`} onClick={() => { setReason(""); setErr(null); setDlg({ a, to }); }}>{label(to)}</button>) : <span className="text-[#8C7A6B]">Final</span>) : <span className="text-[#8C7A6B]">—</span>}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      <Pager page={p.pg} pageSize={p.pageSize} total={rows.length} totalPages={p.totalPages} noun="assessments" onPage={p.setPage} onPageSize={(n) => { p.setPageSize(n); p.setPage(1); }} />
      {dlg && (
        <Overlay title={`${label(dlg.to)}?`} subtitle={`${dlg.a.title} · ${dlg.a.subjectCode} · ${dlg.a.classCode}`} onClose={() => setDlg(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDlg(null)}>Cancel</button><button type="button" disabled={busy} className={primaryBtn} onClick={run}>{busy ? "Working…" : "Confirm"}</button></>}>
          {err && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
          <p className="text-[13px] mb-3">Status changes from <strong>{dlg.a.status}</strong> to <strong>{dlg.to}</strong>.{dlg.to === "LOCKED" || dlg.to === "CANCELLED" ? " This cannot be undone." : ""}</p>
          <FieldLabel label="Reason (optional, recorded in the audit log)"><textarea className={`${inputCls} !h-20 py-2`} value={reason} onChange={(e) => setReason(e.target.value)} /></FieldLabel>
        </Overlay>
      )}
    </Shell>
  );
};
