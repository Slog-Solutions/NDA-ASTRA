import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, FileEdit, Lock, History, Search, RotateCcw, Plus, X, AlertTriangle, SearchX, Download } from "lucide-react";
import type { AuditRow, CorrectionRow, LockRow, MarksSnapshot, StatusRow } from "../types/marks.types";
import { createLock, decideCorrection, fetchAudit, fetchCorrections, fetchLocks, fetchRoster, unlock } from "../services/marks.service";
import { errorMessage } from "../../../lib/api";
import { istDateTime, istInput } from "../../../lib/ist";
import { FieldLabel, NotConfigured, Overlay, Pager, downloadCsv, ghostBtn, inputCls, primaryBtn } from "../../../components/NdaUi";

const th = "py-3 px-3 first:pl-5";
const rowCls = (i: number) => `h-[52px] border-b border-[#F0E6D8] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`;

const Shell: React.FC<{ icon: React.ReactNode; title: string; subtitle: string; actions?: React.ReactNode; filters?: React.ReactNode; notice?: string | null; dismiss?: () => void; children: React.ReactNode }> = ({ icon, title, subtitle, actions, filters, notice, dismiss, children }) => (
  <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
    <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">{icon}</div>
          <div><h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">{title}</h2><p className="text-[12.5px] text-[#6B5B51]">{subtitle}</p></div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">{actions}</div>
      </div>
      {filters}
    </div>
    {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={dismiss}><X className="w-3.5 h-3.5" /></button></div>}
    {children}
  </section>
);

const Empty: React.FC<{ error?: string | null; onRetry?: () => void; filtered?: boolean; noun: string; hint?: string }> = ({ error, onRetry, filtered, noun, hint }) => (
  <div className="py-14 text-center">
    {error ? <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" /> : <SearchX className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" />}
    <p className="text-sm font-semibold">{error ? `Could not load ${noun}` : filtered ? `No ${noun} match the current filters` : `No ${noun} recorded`}</p>
    <p className="text-xs text-[#6B5B51] mt-1">{error ?? (filtered ? "Adjust or reset the filters." : hint ?? "Nothing to show here yet.")}</p>
    {error && onRetry && <button type="button" onClick={onRetry} className={`${primaryBtn} mt-3 !h-8`}>Try again</button>}
  </div>
);

const Skeleton: React.FC<{ cols: number }> = ({ cols }) => <>{Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={cols} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)}</>;

const usePage = (len: number) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const totalPages = Math.max(1, Math.ceil(len / pageSize));
  const pg = Math.min(page, totalPages);
  useEffect(() => { setPage(1); }, [len]);
  return { pg, pageSize, totalPages, setPage, setPageSize, from: (pg - 1) * pageSize, to: pg * pageSize };
};

const Search_: React.FC<{ value: string; onChange: (v: string) => void; label: string }> = ({ value, onChange, label }) => (
  <div className="relative flex-1 min-w-[180px]"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" /><input type="search" aria-label={label} placeholder="Search…" className={`${inputCls} pl-8`} value={value} onChange={(e) => onChange(e.target.value)} /></div>
);

/* ───────────────────────── Entry Status ───────────────────────── */
export const EntryStatusView: React.FC<{ rows: StatusRow[] | null; loading: boolean; error: string | null; onRetry: () => void }> = ({ rows, loading, error, onRetry }) => {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [st, setSt] = useState("ALL");
  const filtered = useMemo(() => (rows ?? []).filter((r) => {
    const n = q.trim().toLowerCase();
    if (n && !`${r.assessment.title} ${r.assessment.subjectCode} ${r.assessment.subjectName} ${r.assessment.classCode}`.toLowerCase().includes(n)) return false;
    const s = r.status;
    if (st === "PENDING") return !!s && s.entered === 0;
    if (st === "PROGRESS") return !!s && s.entered > 0 && s.submitted === 0 && !s.lock.locked;
    if (st === "SUBMITTED") return !!s && s.submitted > 0 && s.drafts === 0 && !s.lock.locked;
    if (st === "LOCKED") return !!s && s.lock.locked;
    if (st === "FAILED") return !s;
    return true;
  }), [rows, q, st]);
  const p = usePage(filtered.length);
  return (
    <Shell icon={<ClipboardList />} title="Entry Status" subtitle="Monitor entry, submission and lock state for every assessment you can see."
      actions={<button type="button" className={ghostBtn} disabled={filtered.length === 0} onClick={() => downloadCsv("nda_marks_entry_status", ["Assessment", "Subject", "Class", "Exam type", "Eligible", "Entered", "Missing", "Drafts", "Submitted", "Locked"], filtered.map((r) => [r.assessment.title, r.assessment.subjectCode, r.assessment.classCode, r.assessment.examTypeName, r.status?.rosterSize, r.status?.entered, r.status?.missing.length, r.status?.drafts, r.status?.submitted, r.status ? (r.status.lock.locked ? "Yes" : "No") : "Unavailable"]))}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export</button>}
      filters={<div className="flex flex-col sm:flex-row gap-2"><Search_ value={q} onChange={setQ} label="Search assessments" /><select aria-label="State" className={`${inputCls} sm:w-56`} value={st} onChange={(e) => setSt(e.target.value)}><option value="ALL">All states</option><option value="PENDING">Pending entry (no entries)</option><option value="PROGRESS">In progress</option><option value="SUBMITTED">Submitted</option><option value="LOCKED">Locked</option><option value="FAILED">Status unavailable</option></select><button type="button" className={ghostBtn} onClick={() => { setQ(""); setSt("ALL"); }}><RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" />Reset</button></div>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-left text-[13px] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className={th}>Assessment</th><th className={th}>Subject</th><th className={th}>Class</th><th className={th}>Exam type</th><th className={`${th} text-right`}>Eligible</th><th className={th}>Progress</th><th className={`${th} text-right`}>Pending</th><th className={th}>Submission</th><th className={th}>Lock</th><th className={th}>Deadline (IST)</th></tr></thead>
          <tbody aria-busy={loading}>
            {loading && !rows ? <Skeleton cols={10} /> : error || filtered.length === 0 ? <tr><td colSpan={10}><Empty error={error} onRetry={onRetry} filtered={q !== "" || st !== "ALL"} noun="assessments" /></td></tr>
              : filtered.slice(p.from, p.to).map((r, i) => {
                const s = r.status;
                const pct = s && s.rosterSize > 0 ? Math.round((s.entered / s.rosterSize) * 100) : 0;
                return (
                  <tr key={r.assessment.id} onClick={() => nav(`/marks/entry?assessment=${r.assessment.id}`)} className={`${rowCls(i)} cursor-pointer hover:bg-[#F8F0E2]`}>
                    <td className={`${th} font-semibold`}>{r.assessment.title}</td>
                    <td className="px-3"><span className="font-mono font-semibold text-[#7A1526]">{r.assessment.subjectCode}</span> {r.assessment.subjectName}</td>
                    <td className="px-3 whitespace-nowrap">{r.assessment.classCode}</td>
                    <td className="px-3 whitespace-nowrap">{r.assessment.examTypeName}</td>
                    {!s ? <td colSpan={5} className="px-3 text-[#B3261E] text-[12px]">Status unavailable: {r.error}</td> : <>
                      <td className="px-3 text-right tabular-nums">{s.rosterSize}</td>
                      <td className="px-3 min-w-[120px]"><div className="h-1.5 rounded-full bg-[#E8DDCE] overflow-hidden"><div className="h-full bg-gradient-to-r from-[#7A1526] to-[#C5A059]" style={{ width: `${pct}%` }} /></div><span className="text-[11px] text-[#6B5B51] tabular-nums">{s.entered}/{s.rosterSize}</span></td>
                      <td className="px-3 text-right tabular-nums">{s.missing.length}</td>
                      <td className="px-3 whitespace-nowrap">{s.submitted > 0 && s.drafts === 0 ? <span className="text-[#137333] font-semibold">Submitted</span> : s.submitted > 0 ? `${s.submitted} submitted, ${s.drafts} draft` : s.drafts > 0 ? `${s.drafts} draft` : <NotConfigured>Not started</NotConfigured>}</td>
                      <td className="px-3">{s.lock.locked ? <span className="text-[#8A5300] font-semibold">Locked</span> : "Open"}</td>
                    </>}
                    <td className="px-3 whitespace-nowrap text-[12px]">{r.assessment.entryClosesAt ? istDateTime(r.assessment.entryClosesAt) : <NotConfigured>None set</NotConfigured>}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      <Pager page={p.pg} pageSize={p.pageSize} total={filtered.length} totalPages={p.totalPages} noun="assessments" onPage={p.setPage} onPageSize={(n) => { p.setPageSize(n); p.setPage(1); }} />
    </Shell>
  );
};

/* ───────────────────────── Corrections ───────────────────────── */
export const CorrectionsView: React.FC<{ canApprove: boolean; canView: boolean }> = ({ canApprove, canView }) => {
  const [items, setItems] = useState<CorrectionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [st, setSt] = useState("ALL");
  const [open, setOpen] = useState<CorrectionRow | null>(null);
  const [decide, setDecide] = useState<{ c: CorrectionRow; approve: boolean } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const load = useCallback(async () => { try { setItems(await fetchCorrections()); setError(null); } catch (e) { setItems([]); setError(errorMessage(e, "Could not load corrections")); } }, []);
  useEffect(() => { if (canView) void load(); }, [load, canView]);
  const rows = useMemo(() => (items ?? []).filter((c) => (st === "ALL" || c.status === st) && (!q.trim() || `${c.cadetName} ${c.academyNumber} ${c.subjectCode} ${c.assessmentTitle}`.toLowerCase().includes(q.trim().toLowerCase()))), [items, q, st]);
  const p = usePage(rows.length);
  const val = (m: number | null, a: boolean) => (a ? "Absent" : m === null ? "blank" : String(m));
  if (!canView) return <Shell icon={<FileEdit />} title="Marks Correction" subtitle="Corrections to submitted or locked marks."><Empty noun="corrections" error="You do not have permission to view marks corrections." /></Shell>;
  return (
    <Shell icon={<FileEdit />} title="Marks Correction" subtitle="Corrections to submitted marks. The original value is never overwritten without a trail." notice={notice} dismiss={() => setNotice(null)}
      actions={<span className="text-[12px] text-[#6B5B51]">To request a correction, open the entry in Marks Entry and use Correct on its row.</span>}
      filters={<div className="flex flex-col sm:flex-row gap-2"><Search_ value={q} onChange={setQ} label="Search corrections" /><select aria-label="Status" className={`${inputCls} sm:w-48`} value={st} onChange={(e) => setSt(e.target.value)}><option value="ALL">All statuses</option><option value="PENDING">Pending</option><option value="APPLIED">Applied</option><option value="REJECTED">Rejected</option></select><button type="button" className={ghostBtn} onClick={() => { setQ(""); setSt("ALL"); }}><RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" />Reset</button></div>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] text-left text-[13px] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className={th}>Academy No.</th><th className={th}>Cadet</th><th className={th}>Subject</th><th className={th}>Assessment</th><th className={th}>Existing</th><th className={th}>Proposed</th><th className={th}>Status</th><th className={th}>Requested by</th><th className={th}>Requested (IST)</th><th className={`${th} text-center`}>Actions</th></tr></thead>
          <tbody>
            {items === null ? <Skeleton cols={10} /> : error || rows.length === 0 ? <tr><td colSpan={10}><Empty error={error} onRetry={load} filtered={q !== "" || st !== "ALL"} noun="corrections" hint="No marks corrections have been requested." /></td></tr>
              : rows.slice(p.from, p.to).map((c, i) => (
                <tr key={c.id} className={`${rowCls(i)} cursor-pointer hover:bg-[#F8F0E2]`} onClick={() => setOpen(c)}>
                  <td className={`${th} font-mono font-semibold text-[#7A1526]`}>{c.academyNumber}</td><td className="px-3 font-semibold">{c.cadetName}</td>
                  <td className="px-3 font-mono">{c.subjectCode}</td><td className="px-3">{c.assessmentTitle}</td>
                  <td className="px-3 tabular-nums">{val(c.previousMarks, c.previousAbsent)}</td><td className="px-3 tabular-nums font-semibold">{val(c.newMarks, c.newAbsent)}</td>
                  <td className="px-3"><span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${c.status === "APPLIED" ? "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]" : c.status === "PENDING" ? "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]" : "bg-[#FCE8E6] text-[#B3261E] border-[#FAD2CF]"}`}>{c.status.charAt(0) + c.status.slice(1).toLowerCase()}</span></td>
                  <td className="px-3">{c.requestedBy}</td><td className="px-3 whitespace-nowrap text-[12px]">{istDateTime(c.requestedAt)}</td>
                  <td className="px-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>{canApprove && c.status === "PENDING" ? <><button type="button" className={`${ghostBtn} !h-7 !px-2 mr-1`} onClick={() => { setNote(""); setErr(null); setDecide({ c, approve: true }); }}>Approve</button><button type="button" className={`${ghostBtn} !h-7 !px-2`} onClick={() => { setNote(""); setErr(null); setDecide({ c, approve: false }); }}>Reject</button></> : <span className="text-[#8C7A6B]">—</span>}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Pager page={p.pg} pageSize={p.pageSize} total={rows.length} totalPages={p.totalPages} noun="corrections" onPage={p.setPage} onPageSize={(n) => { p.setPageSize(n); p.setPage(1); }} />
      {open && !decide && (
        <Overlay side title="Correction details" subtitle={`${open.academyNumber} · ${open.cadetName}`} onClose={() => setOpen(null)}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5 text-[13px]">
            {([["Subject", open.subjectCode], ["Assessment", open.assessmentTitle], ["Existing", val(open.previousMarks, open.previousAbsent)], ["Proposed", val(open.newMarks, open.newAbsent)], ["Status", open.status], ["Requested by", open.requestedBy], ["Requested", istDateTime(open.requestedAt)], ["Decided by", open.approvedBy], ["Decided", open.decidedAt ? istDateTime(open.decidedAt) : null]] as [string, string | null][]).map(([l, v]) => <div key={l}><dt className="text-[10.5px] uppercase tracking-wider font-semibold text-[#8C7A6B]">{l}</dt><dd className="font-medium">{v || <NotConfigured>—</NotConfigured>}</dd></div>)}
          </dl>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[#7A1526]">Reason</p><p className="text-[13px] mt-1">{open.reason}</p>
          {open.decisionNote && <><p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[#7A1526]">Decision note</p><p className="text-[13px] mt-1">{open.decisionNote}</p></>}
        </Overlay>
      )}
      {decide && (
        <Overlay title={decide.approve ? "Approve correction" : "Reject correction"} subtitle={`${decide.c.academyNumber} · ${val(decide.c.previousMarks, decide.c.previousAbsent)} → ${val(decide.c.newMarks, decide.c.newAbsent)}`} onClose={() => setDecide(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDecide(null)}>Cancel</button><button type="button" className={primaryBtn} disabled={busy} onClick={async () => { setBusy(true); setErr(null); try { await decideCorrection(decide.c.id, decide.approve, note.trim() || undefined); setDecide(null); setNotice(decide.approve ? "Correction approved and applied." : "Correction rejected."); await load(); } catch (e) { setErr(errorMessage(e, "Decision refused")); } finally { setBusy(false); } }}>{busy ? "Saving…" : decide.approve ? "Approve" : "Reject"}</button></>}>
          {err && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
          <FieldLabel label="Note (optional)" hint="You cannot decide your own request; the server enforces separation of duties."><textarea className={`${inputCls} !h-20 py-2`} value={note} onChange={(e) => setNote(e.target.value)} /></FieldLabel>
        </Overlay>
      )}
    </Shell>
  );
};

/* ───────────────────────── Locking ───────────────────────── */
const SCOPES = [["ASSESSMENT", "Assessment"], ["CLASS_SUBJECT", "Class and subject"], ["CLASS", "Class"], ["SUBJECT", "Subject"], ["COURSE", "Course"], ["SEMESTER", "Semester"], ["ACADEMIC_YEAR", "Academic year"], ["GLOBAL", "Everything"]] as const;

export const LocksView: React.FC<{ snap: MarksSnapshot | null; canLock: boolean; canUnlock: boolean; canView: boolean; onChanged: () => void }> = ({ snap, canLock, canUnlock, canView, onChanged }) => {
  const [items, setItems] = useState<LockRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [act, setAct] = useState("ACTIVE");
  const [notice, setNotice] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [unl, setUnl] = useState<LockRow | null>(null);
  const [v, setV] = useState({ scope: "ASSESSMENT", assessmentId: "", classGroupId: "", subjectId: "", courseId: "", semesterId: "", academicYearId: "", effectiveFrom: "", approvalRef: "", reason: "" });
  const [reason, setReason] = useState(""); const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => { try { setItems(await fetchLocks()); setError(null); } catch (e) { setItems([]); setError(errorMessage(e, "Could not load locks")); } }, []);
  useEffect(() => { if (canView) void load(); }, [load, canView]);
  const rows = useMemo(() => (items ?? []).filter((l) => (act === "ALL" || l.active === (act === "ACTIVE")) && (!q.trim() || `${l.target} ${l.reason ?? ""} ${l.lockedBy}`.toLowerCase().includes(q.trim().toLowerCase()))), [items, q, act]);
  const p = usePage(rows.length);
  const need: Record<string, (keyof typeof v)[]> = { ASSESSMENT: ["assessmentId"], CLASS_SUBJECT: ["classGroupId", "subjectId"], CLASS: ["classGroupId"], SUBJECT: ["subjectId"], COURSE: ["courseId"], SEMESTER: ["semesterId"], ACADEMIC_YEAR: ["academicYearId"], GLOBAL: [] };
  const ready = (need[v.scope] ?? []).every((k) => v[k]) && v.reason.trim().length >= 3;
  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      await createLock({ scope: v.scope, reason: v.reason.trim(), ...Object.fromEntries((need[v.scope] ?? []).map((k) => [k, v[k]])), ...(v.effectiveFrom ? { effectiveFrom: v.effectiveFrom } : {}), ...(v.approvalRef.trim() ? { approvalRef: v.approvalRef.trim() } : {}) });
      setAdding(false); setNotice(v.effectiveFrom ? "Lock scheduled." : "Lock created. Marks in this scope are now read-only."); await load(); onChanged();
    } catch (e) { setErr(errorMessage(e, "Lock refused")); } finally { setBusy(false); }
  };
  if (!canView) return <Shell icon={<Lock />} title="Marks Locking" subtitle="Lock and unlock marks entry."><Empty noun="locks" error="You do not have permission to view marks locks." /></Shell>;
  const sel = (k: keyof typeof v, label: string, opts: { id: string; label: string }[]) => <FieldLabel label={`${label} *`}><select className={inputCls} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })}><option value="">Select…</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></FieldLabel>;
  return (
    <Shell icon={<Lock />} title="Marks Locking" subtitle="Lock marks by scope or at a scheduled time, and release locks with a recorded reason." notice={notice} dismiss={() => setNotice(null)}
      actions={canLock && <button type="button" className={primaryBtn} onClick={() => { setErr(null); setAdding(true); }}><Plus className="w-4 h-4" strokeWidth={2.4} />New Lock</button>}
      filters={<div className="flex flex-col sm:flex-row gap-2"><Search_ value={q} onChange={setQ} label="Search locks" /><select aria-label="State" className={`${inputCls} sm:w-44`} value={act} onChange={(e) => setAct(e.target.value)}><option value="ACTIVE">Active</option><option value="RELEASED">Released</option><option value="ALL">All</option></select><button type="button" className={ghostBtn} onClick={() => { setQ(""); setAct("ACTIVE"); }}><RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" />Reset</button></div>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-[13px] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className={th}>Scope</th><th className={th}>Target</th><th className={th}>Reason</th><th className={th}>Locked by</th><th className={th}>Locked (IST)</th><th className={th}>Effective from</th><th className={th}>State</th><th className={`${th} text-center`}>Actions</th></tr></thead>
          <tbody>
            {items === null ? <Skeleton cols={8} /> : error || rows.length === 0 ? <tr><td colSpan={8}><Empty error={error} onRetry={load} filtered={q !== "" || act !== "ACTIVE"} noun="locks" hint="No marks locks exist." /></td></tr>
              : rows.slice(p.from, p.to).map((l, i) => (
                <tr key={l.id} className={rowCls(i)}>
                  <td className={`${th} font-semibold whitespace-nowrap`}>{l.scope.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</td><td className="px-3">{l.target}</td>
                  <td className="px-3 max-w-[240px] truncate" title={l.reason ?? ""}>{l.reason ?? <NotConfigured>—</NotConfigured>}</td><td className="px-3 whitespace-nowrap">{l.lockedBy}</td>
                  <td className="px-3 whitespace-nowrap text-[12px]">{istDateTime(l.lockedAt)}</td><td className="px-3 whitespace-nowrap text-[12px]">{l.effectiveFrom ? istDateTime(l.effectiveFrom) : "Immediate"}</td>
                  <td className="px-3">{l.active ? <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]">Active</span> : <span title={l.unlockReason ?? ""} className="inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border bg-[#F1F1F1] text-[#555] border-[#DDD]">Released{l.unlockedAt ? ` ${istDateTime(l.unlockedAt)}` : ""}</span>}</td>
                  <td className="px-3 text-center">{canUnlock && l.active ? <button type="button" className={`${ghostBtn} !h-7 !px-2`} onClick={() => { setReason(""); setRef(""); setErr(null); setUnl(l); }}>Unlock</button> : <span className="text-[#8C7A6B]">—</span>}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Pager page={p.pg} pageSize={p.pageSize} total={rows.length} totalPages={p.totalPages} noun="locks" onPage={p.setPage} onPageSize={(n) => { p.setPageSize(n); p.setPage(1); }} />
      {adding && (
        <Overlay side title="New marks lock" subtitle="Locked marks become read-only for everyone in scope" onClose={() => setAdding(false)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setAdding(false)}>Cancel</button><button type="button" className={primaryBtn} disabled={busy || !ready} onClick={submit}>{busy ? "Saving…" : v.effectiveFrom ? "Schedule lock" : "Lock now"}</button></>}>
          <div className="space-y-3">
            {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
            <FieldLabel label="Scope *"><select className={inputCls} value={v.scope} onChange={(e) => setV({ ...v, scope: e.target.value })}>{SCOPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></FieldLabel>
            {need[v.scope]!.includes("assessmentId") && sel("assessmentId", "Assessment", (snap?.assessments ?? []).map((a) => ({ id: a.id, label: `${a.subjectCode} · ${a.title} · ${a.classCode}` })))}
            {need[v.scope]!.includes("classGroupId") && sel("classGroupId", "Class", snap?.classes.map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` })) ?? [])}
            {need[v.scope]!.includes("subjectId") && sel("subjectId", "Subject", snap?.subjects.map((s) => ({ id: s.id, label: `${s.code} · ${s.name}` })) ?? [])}
            {need[v.scope]!.includes("courseId") && sel("courseId", "Course", snap?.courses.map((c) => ({ id: c.id, label: c.code })) ?? [])}
            {need[v.scope]!.includes("semesterId") && sel("semesterId", "Semester", snap?.semesters.map((s) => ({ id: s.id, label: s.label })) ?? [])}
            {need[v.scope]!.includes("academicYearId") && sel("academicYearId", "Academic year", snap?.years.map((y) => ({ id: y.id, label: y.label })) ?? [])}
            <FieldLabel label="Effective from (IST, optional)" hint="Leave empty to lock immediately. A future time schedules the lock."><input className={inputCls} type="datetime-local" value={v.effectiveFrom} min={istInput(new Date().toISOString())} onChange={(e) => setV({ ...v, effectiveFrom: e.target.value })} /></FieldLabel>
            <FieldLabel label="Approval reference (optional)"><input className={inputCls} maxLength={100} value={v.approvalRef} onChange={(e) => setV({ ...v, approvalRef: e.target.value })} /></FieldLabel>
            <FieldLabel label="Reason *" hint="At least 3 characters"><textarea className={`${inputCls} !h-20 py-2`} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} /></FieldLabel>
          </div>
        </Overlay>
      )}
      {unl && (
        <Overlay title="Release lock" subtitle={`${unl.scope.replace(/_/g, " ").toLowerCase()} · ${unl.target}`} onClose={() => setUnl(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setUnl(null)}>Cancel</button><button type="button" className={primaryBtn} disabled={busy || reason.trim().length < 5} onClick={async () => { setBusy(true); setErr(null); try { await unlock(unl.id, reason.trim(), ref.trim() || undefined); setUnl(null); setNotice("Lock released."); await load(); onChanged(); } catch (e) { setErr(errorMessage(e, "Unlock refused")); } finally { setBusy(false); } }}>{busy ? "Releasing…" : "Release lock"}</button></>}>
          {err && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
          <div className="space-y-3"><FieldLabel label="Reason *" hint="At least 5 characters"><textarea className={`${inputCls} !h-20 py-2`} value={reason} onChange={(e) => setReason(e.target.value)} /></FieldLabel><FieldLabel label="Approval reference" hint="Required when this deployment is configured to demand one."><input className={inputCls} maxLength={100} value={ref} onChange={(e) => setRef(e.target.value)} /></FieldLabel></div>
        </Overlay>
      )}
    </Shell>
  );
};

/* ───────────────────────── Audit history ───────────────────────── */
const ACTIONS = ["DRAFT_CREATED", "MARKS_ENTERED", "MARKS_UPDATED", "SUBMITTED", "CORRECTION_REQUESTED", "CORRECTION_APPLIED", "ASSESSMENT_AMENDED"];
export const AuditView: React.FC<{ snap: MarksSnapshot | null }> = ({ snap }) => {
  const [aid, setAid] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [data, setData] = useState<{ items: AuditRow[]; total: number } | null>(null);
  const [cadets, setCadets] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<AuditRow | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!aid && snap?.assessments.length) setAid(snap.assessments[0]!.id);
  }, [aid, snap?.assessments]);
  useEffect(() => {
    if (!aid) { setData(null); return; }
    let live = true;
    setLoading(true);
    Promise.all([fetchAudit(aid, page, pageSize, action || undefined), fetchRoster(aid).catch(() => null)])
      .then(([d, r]) => { if (!live) return; setData(d); setCadets(new Map((r?.rows ?? []).map((x) => [x.cadetId, `${x.academyNumber} ${x.fullName}`]))); setError(null); })
      .catch((e) => { if (live) { setData(null); setError(errorMessage(e, "Could not load the audit history")); } })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [aid, action, page, pageSize]);
  const items = (data?.items ?? []).filter((r) => !q.trim() || `${r.actorUsername ?? ""} ${r.action} ${r.reason ?? ""} ${cadets.get(r.cadetId ?? "") ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));
  const flags = (f: string | null) => (f ? f.replace(/[{}"]/g, "").replace(/,/g, ", ") : "");
  return (
    <Shell icon={<History />} title="Entry Audit History" subtitle="Tamper-evident record of every marks change for an assessment."
      filters={<div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <FieldLabel label="Assessment *"><select className={inputCls} value={aid} onChange={(e) => { setAid(e.target.value); setPage(1); }}><option value="">Select an assessment…</option>{(snap?.assessments ?? []).map((a) => <option key={a.id} value={a.id}>{a.subjectCode} · {a.title} · {a.classCode}</option>)}</select></FieldLabel>
        <FieldLabel label="Action"><select className={inputCls} value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} disabled={!aid}><option value="">All actions</option>{ACTIONS.map((x) => <option key={x} value={x}>{x.replace(/_/g, " ").toLowerCase()}</option>)}</select></FieldLabel>
        <div className="flex gap-2 items-end"><Search_ value={q} onChange={setQ} label="Search this page" /><button type="button" className={ghostBtn} onClick={() => { setAid(""); setAction(""); setQ(""); setPage(1); }}><RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" />Reset</button></div>
      </div>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-[13px] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className={th}>Time (IST)</th><th className={th}>User</th><th className={th}>Action</th><th className={th}>Cadet</th><th className={`${th} text-right`}>Previous</th><th className={`${th} text-right`}>New</th><th className={th}>Reason</th></tr></thead>
          <tbody>
            {!aid ? <tr><td colSpan={7} className="py-14 text-center"><History className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" /><p className="font-semibold">Select an assessment to see its audit history</p><p className="text-xs text-[#6B5B51] mt-1">The server requires an assessment so history stays inside your authorized scope.</p></td></tr>
              : loading && !data ? <Skeleton cols={7} /> : error || items.length === 0 ? <tr><td colSpan={7}><Empty error={error} filtered={!!q || !!action} noun="audit records" hint="No marks changes have been recorded for this assessment." /></td></tr>
              : items.map((r, i) => (
                <tr key={r.id} onClick={() => setOpen(r)} className={`${rowCls(i)} cursor-pointer hover:bg-[#F8F0E2]`}>
                  <td className={`${th} whitespace-nowrap text-[12px]`}>{istDateTime(r.at)}</td><td className="px-3">{r.actorUsername ?? <NotConfigured>system</NotConfigured>}</td>
                  <td className="px-3 whitespace-nowrap font-semibold">{r.action.replace(/_/g, " ").toLowerCase()}</td>
                  <td className="px-3 whitespace-nowrap">{r.cadetId ? cadets.get(r.cadetId) ?? <NotConfigured>—</NotConfigured> : <NotConfigured>—</NotConfigured>}</td>
                  <td className="px-3 text-right tabular-nums">{r.previousMarks ?? flags(r.previousFlags) ?? "—"}</td><td className="px-3 text-right tabular-nums font-semibold">{r.newMarks ?? flags(r.newFlags) ?? "—"}</td>
                  <td className="px-3 max-w-[260px] truncate" title={r.reason ?? ""}>{r.reason ?? <NotConfigured>—</NotConfigured>}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {aid && <Pager page={page} pageSize={pageSize} total={data?.total ?? 0} totalPages={totalPages} noun="audit records" onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />}
      {open && (
        <Overlay side title="Audit record" subtitle={`#${open.seq} · ${open.action.replace(/_/g, " ").toLowerCase()}`} onClose={() => setOpen(null)}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5 text-[13px]">
            {([["Time (IST)", istDateTime(open.at)], ["User", open.actorUsername], ["Roles", open.actorRoles], ["Cadet", open.cadetId ? cadets.get(open.cadetId) ?? null : null], ["Previous marks", open.previousMarks === null ? null : String(open.previousMarks)], ["New marks", open.newMarks === null ? null : String(open.newMarks)], ["Previous flags", open.previousFlags], ["New flags", open.newFlags], ["Authority", open.authContext], ["Lock state", open.lockContext], ["Approval ref", open.approvalRef]] as [string, string | null][]).map(([l, v]) => <div key={l} className="min-w-0"><dt className="text-[10.5px] uppercase tracking-wider font-semibold text-[#8C7A6B]">{l}</dt><dd className="font-medium break-words">{v || <NotConfigured>—</NotConfigured>}</dd></div>)}
          </dl>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[#7A1526]">Reason</p><p className="text-[13px] mt-1">{open.reason ?? "No reason recorded."}</p>
        </Overlay>
      )}
    </Shell>
  );
};
