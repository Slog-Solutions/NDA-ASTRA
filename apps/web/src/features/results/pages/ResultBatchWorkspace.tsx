import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Award, ClipboardList, FileText, Gavel, History, Info, ListChecks, Scale, ShieldCheck, Users, BookOpen, X, CheckCircle2, CircleDashed, AlertTriangle } from "lucide-react";
import { NdaPageShell, NdaHero, ModuleNavigation, type ModuleTabItem } from "../../../components/NdaPageShell";
import { useAuth } from "../../../context/AuthContext";
import { apiRequest, errorMessage } from "../../../lib/api";
import {
  fetchCadets, fetchChain, fetchGradeSheet, fetchRunDetail, fetchRunValidation, fetchSubjects, fetchTimeline, recordStage,
  type CadetRow, type ChainView, type GradeSheet, type ReviewStage, type RunDetail, type SubjectRow, type TimelineEvent,
} from "../services/review.service";

type Tab = "overview" | "cadets" | "subjects" | "validation" | "policy" | "review" | "history";
const TABS: ModuleTabItem<Tab>[] = [
  { id: "overview", label: "Overview", crumb: "Overview", icon: ClipboardList },
  { id: "cadets", label: "Cadet-wise Results", crumb: "Cadet-wise Results", icon: Users },
  { id: "subjects", label: "Subject-wise Performance", crumb: "Subject-wise Performance", icon: BookOpen },
  { id: "validation", label: "Validation & Reconciliation", crumb: "Validation & Reconciliation", icon: ListChecks },
  { id: "policy", label: "Policy Snapshot", crumb: "Policy Snapshot", icon: Scale },
  { id: "review", label: "Moderation & Approvals", crumb: "Moderation & Approvals", icon: Gavel },
  { id: "history", label: "Publication & Version History", crumb: "Publication & Version History", icon: History },
];

const STATE_TEXT: Record<string, string> = {
  PENDING: "Pending", VALIDATING: "Validating", COMPILING: "Calculating", COMPILED: "Calculated — not yet sent for review", UNDER_REVIEW: "Under review",
  MODERATION_PENDING: "In moderation", APPROVED: "Approved — ready for publication", PUBLISHED: "Published", SUPERSEDED: "Superseded by a newer version",
  FAILED: "Compilation failed", VALIDATION_FAILED: "Validation blocked compilation",
};
const POSITION_TEXT: Record<string, string> = {
  AWAITING_REVIEW_SUBMISSION: "Calculated; waiting to be sent for review", AWAITING_VERIFICATION: "Awaiting result verification", AWAITING_PRINCIPAL: "Awaiting Principal review",
  AWAITING_DCCI: "Awaiting DCCI review", IN_MODERATION: "In moderation", APPROVED: "Approved; awaiting publication", PUBLISHED: "Published", OTHER: "—",
};
const card = "bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm";
const th = "py-2.5 px-3 text-left";
const num = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? "—" : v.toFixed(d));

function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await fn()); } catch (e) { setError(errorMessage(e)); setData(null); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void load(); }, [load]);
  return { data, error, loading, reload: load };
}

const Unavailable: React.FC<{ error: string; retry: () => void }> = ({ error, retry }) => (
  <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
    <span>This section could not be loaded: {error}</span>
    <button type="button" onClick={retry} className="rounded border border-red-400 px-3 py-1 font-semibold hover:bg-red-100">Retry</button>
  </div>
);

export const ResultBatchWorkspace: React.FC = () => {
  const { runId = "" } = useParams<{ runId: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("overview");
  const [toast, setToast] = useState<string | null>(null);
  const run = useLoad(() => fetchRunDetail(runId), [runId]);
  const chain = useLoad(() => fetchChain(runId), [runId]);
  const [sheet, setSheet] = useState<{ cadetId: string } | null>(null);
  const notify = (m: string) => { setToast(m); setTimeout(() => setToast(null), 5000); };
  const refreshAll = () => { void run.reload(); void chain.reload(); };
  const r = run.data;

  return (
    <NdaPageShell crumbs={["Results & Grading", "Result Batch", TABS.find((t) => t.id === tab)!.crumb!]}>
      {toast && <div role="status" className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40">{toast}</div>}
      <NdaHero icon={<Award />} title={r ? `Result Batch — ${r.scopeLabel}` : "Result Batch"} subtitle="Review the stored result, record the verification, Principal and DCCI decisions, and follow the publication history. Nothing here is recalculated." />
      <div className="flex items-center justify-between text-xs">
        <button type="button" onClick={() => navigate("/results")} className="font-semibold text-[#7A1526] underline">← Back to Results Overview</button>
        {r && <span className="text-[#5C4533]">Version {r.version} · <b>{STATE_TEXT[r.state] ?? r.state}</b></span>}
      </div>
      {run.error && <Unavailable error={run.error} retry={run.reload} />}
      <ModuleNavigation tabs={TABS} activeTab={tab} onSelectTab={setTab} ariaLabel="Result batch sections" />
      {tab === "overview" && r && <OverviewTab run={r} chain={chain.data} />}
      {tab === "cadets" && <CadetsTab runId={runId} onOpen={(cadetId) => setSheet({ cadetId })} />}
      {tab === "subjects" && <SubjectsTab runId={runId} />}
      {tab === "validation" && <ValidationTab runId={runId} run={r} />}
      {tab === "policy" && r && <PolicyTab run={r} />}
      {tab === "review" && <ReviewTab runId={runId} chain={chain} run={r} notify={notify} onChanged={refreshAll} />}
      {tab === "history" && <HistoryTab runId={runId} run={r} notify={notify} onChanged={refreshAll} />}
      {sheet && <GradeSheetDrawer runId={runId} cadetId={sheet.cadetId} onClose={() => setSheet(null)} />}
    </NdaPageShell>
  );
};

const Stat: React.FC<{ label: string; value: React.ReactNode; hint?: string }> = ({ label, value, hint }) => (
  <div className="rounded-lg border border-[#E8DEC8] bg-white p-3"><div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A6451]">{label}</div><div className="text-xl font-serif font-bold text-[#2A1810]">{value}</div>{hint && <div className="text-[11px] text-[#8C735D]">{hint}</div>}</div>
);

const OverviewTab: React.FC<{ run: RunDetail; chain: ChainView | null }> = ({ run, chain }) => (
  <div className={`${card} p-4 sm:p-5 space-y-4`}>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Stat label="Lifecycle state" value={<span className="text-base">{STATE_TEXT[run.state] ?? run.state}</span>} />
      <Stat label="Review position" value={<span className="text-base">{chain ? POSITION_TEXT[chain.position] ?? chain.position : "—"}</span>} />
      <Stat label="Blocking issues" value={run.validation.blocking} hint="Must be zero to approve" />
      <Stat label="Warnings" value={run.validation.warning} />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#2A1810]">
      <div><span className="text-[#7A6451]">Compiled by:</span> {run.startedByName ?? chain?.compiledBy ?? "—"}</div>
      <div><span className="text-[#7A6451]">Compiled at:</span> {run.startedAtIst ?? "—"}</div>
      <div><span className="text-[#7A6451]">Policies used:</span> {run.policies.length ? run.policies.map((p) => `${p.name} v${p.version} (${p.status})`).join(", ") : "—"}</div>
      <div><span className="text-[#7A6451]">Policy status:</span> {run.allPoliciesConfirmed ? "All policies CONFIRMED" : <b className="text-amber-800">Not confirmed — this is a preview and cannot be approved or published</b>}</div>
    </div>
    {!run.allPoliciesConfirmed && <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><AlertTriangle className="w-4 h-4 shrink-0" /><span>Policy Configuration Required. Confirm the grading policy through its authorised process and recompile to proceed.</span></div>}
    <p className="text-[11px] text-[#7A6451]">Illustrative grading bands are shown exactly as stored in the policy snapshot; they are not presented as official NDA grading bands unless the policy itself is confirmed by the competent authority.</p>
  </div>
);

const STATUS_STYLE: Record<string, string> = { PASS: "bg-emerald-100 text-emerald-800", FAIL: "bg-red-100 text-red-800", INCOMPLETE: "bg-amber-100 text-amber-800", WITHHELD: "bg-stone-200 text-stone-800" };

const CadetsTab: React.FC<{ runId: string; onOpen: (cadetId: string) => void }> = ({ runId, onOpen }) => {
  const { data, error, loading, reload } = useLoad(() => fetchCadets(runId), [runId]);
  const [q, setQ] = useState(""); const [status, setStatus] = useState("");
  if (error) return <Unavailable error={error} retry={reload} />;
  const rows = (data?.items ?? []).filter((c) => (!status || c.status === status) && (!q || `${c.academyNumber} ${c.name} ${c.nameHindi ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="p-4 flex flex-wrap gap-2 items-center border-b border-[#E8DEC8]">
        <input aria-label="Search cadets" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Academy Number or name" className="border border-[#D5C6AF] rounded-lg px-3 py-1.5 text-xs bg-white min-w-[220px]" />
        <select aria-label="Filter by result status" value={status} onChange={(e) => setStatus(e.target.value)} className="border border-[#D5C6AF] rounded-lg px-2 py-1.5 text-xs bg-white">
          <option value="">All outcomes</option><option value="PASS">Pass</option><option value="FAIL">Fail</option><option value="INCOMPLETE">Incomplete</option><option value="WITHHELD">Withheld</option>
        </select>
        <span className="text-[11px] text-[#7A6451]">{loading ? "Loading…" : `${rows.length} of ${data?.total ?? 0} cadets`}</span>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-xs border-collapse">
        <thead><tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]"><th className={th}>Academy No.</th><th className={th}>Name</th><th className={th}>Squadron</th><th className={`${th} text-center`}>Credits (earned / attempted)</th><th className={`${th} text-center`}>SGPA</th><th className={`${th} text-center`}>CGPA</th><th className={`${th} text-center`}>Outcome</th><th className={th}>Reason</th><th className={th}></th></tr></thead>
        <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
          {!loading && rows.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-[#7A6451]">No cadets match the current filters.</td></tr>}
          {rows.map((c: CadetRow) => (
            <tr key={c.cadetId} className="hover:bg-[#F6EFE5]">
              <td className="px-3 py-2 font-mono font-bold text-[#7A1526]">{c.academyNumber}</td>
              <td className="px-3 py-2"><div className="font-semibold">{c.name}</div>{c.nameHindi && <div lang="hi" className="text-[11px] text-[#7A6451]">{c.nameHindi}</div>}</td>
              <td className="px-3 py-2">{c.squadron ?? "—"}</td>
              <td className="px-3 py-2 text-center">{c.creditsEarned} / {c.creditsAttempted}</td>
              <td className="px-3 py-2 text-center font-bold">{num(c.sgpa)}</td>
              <td className="px-3 py-2 text-center">{num(c.cgpa)}</td>
              <td className="px-3 py-2 text-center"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLE[c.status]}`}>{c.status}</span></td>
              <td className="px-3 py-2 text-[11px] text-[#5C4533]">{c.withheldReason ?? ([...c.failureReasons, ...c.incompleteReasons].join("; ") || "—")}</td>
              <td className="px-3 py-2"><button type="button" onClick={() => onOpen(c.cadetId)} className="text-[#7A1526] font-semibold underline">Grade sheet</button></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
};

const SubjectsTab: React.FC<{ runId: string }> = ({ runId }) => {
  const { data, error, loading, reload } = useLoad(() => fetchSubjects(runId), [runId]);
  if (error) return <Unavailable error={error} retry={reload} />;
  return (
    <div className={`${card} overflow-x-auto`}>
      <table className="w-full text-xs border-collapse">
        <thead><tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]"><th className={th}>Subject</th><th className={`${th} text-center`}>Credits</th><th className={`${th} text-center`}>Cadets</th><th className={`${th} text-center`}>Passed</th><th className={`${th} text-center`}>Failed</th><th className={`${th} text-center`}>Incomplete</th><th className={`${th} text-center`}>Average %</th><th className={`${th} text-center`}>Highest %</th><th className={`${th} text-center`}>Lowest %</th></tr></thead>
        <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
          {!loading && (data?.items.length ?? 0) === 0 && <tr><td colSpan={9} className="py-8 text-center text-[#7A6451]">No subject results are stored for this run.</td></tr>}
          {(data?.items ?? []).map((s: SubjectRow) => (
            <tr key={s.subjectCode}><td className="px-3 py-2"><span className="font-mono font-bold text-[#7A1526]">{s.subjectCode}</span> <span>{s.subjectName}</span></td><td className="px-3 py-2 text-center">{s.credits}</td><td className="px-3 py-2 text-center">{s.cadets}</td><td className="px-3 py-2 text-center text-emerald-700 font-semibold">{s.passed}</td><td className="px-3 py-2 text-center text-red-700 font-semibold">{s.failed}</td><td className="px-3 py-2 text-center text-amber-700 font-semibold">{s.incomplete}</td><td className="px-3 py-2 text-center">{num(s.averagePercent)}</td><td className="px-3 py-2 text-center">{num(s.highestPercent)}</td><td className="px-3 py-2 text-center">{num(s.lowestPercent)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const ValidationTab: React.FC<{ runId: string; run: RunDetail | null }> = ({ runId, run }) => {
  const { data, error, loading, reload } = useLoad(() => fetchRunValidation(runId), [runId]);
  if (error) return <Unavailable error={error} retry={reload} />;
  const issues = data?.report?.issues ?? [];
  return (
    <div className={`${card} p-4 space-y-3`}>
      <div className="text-xs text-[#5C4533]">Recorded at compilation: <b>{run?.validation.blocking ?? "—"}</b> blocking, <b>{run?.validation.warning ?? "—"}</b> warning. These are the stored findings of this version; they are not re-evaluated here.</div>
      {loading && <p className="text-xs text-[#7A6451]">Loading…</p>}
      {!loading && issues.length === 0 && <p className="text-xs text-emerald-800 font-semibold">No findings were recorded for this version.</p>}
      <ul className="space-y-2">
        {issues.map((i, k) => (
          <li key={`${i.code}-${k}`} className={`rounded-lg border p-3 text-xs ${i.severity === "BLOCKING" ? "border-red-200 bg-red-50/60" : i.severity === "WARNING" ? "border-amber-200 bg-amber-50/60" : "border-[#E8DEC8] bg-white"}`}>
            <div className="flex justify-between"><b className="font-mono">{i.code}</b><span className="font-bold uppercase text-[10px]">{i.severity}</span></div>
            <div className="mt-0.5">{i.message}{i.count ? ` (${i.count} record${i.count === 1 ? "" : "s"})` : ""}</div>
          </li>
        ))}
      </ul>
    </div>
  );
};

const PolicyTab: React.FC<{ run: RunDetail }> = ({ run }) => (
  <div className={`${card} p-4 space-y-3`}>
    <p className="text-xs text-[#5C4533]">The policy versions below were captured in this run's snapshot. Later changes to policies never alter this result.</p>
    {run.policies.length === 0 && <p className="text-xs text-[#7A6451]">No policy snapshot is available for this run.</p>}
    {run.policies.map((p) => (
      <div key={p.id} className="rounded-lg border border-[#E8DEC8] bg-white p-3 text-xs flex items-center justify-between">
        <div><b>{p.name}</b> · version {p.version}</div>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.status === "CONFIRMED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{p.status}</span>
      </div>
    ))}
    <Link to="/results/policies" className="text-xs underline text-[#7A1526] font-semibold">Open grading policy workspace</Link>
  </div>
);

const stageIcon = (s: string) => s === "APPROVED" ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <CircleDashed className="w-5 h-5 text-[#B8A58A]" />;

const ReviewTab: React.FC<{ runId: string; chain: { data: ChainView | null; error: string | null; loading: boolean; reload: () => void }; run: RunDetail | null; notify: (m: string) => void; onChanged: () => void }> = ({ runId, chain, run, notify, onChanged }) => {
  const { permissions, user } = useAuth();
  const roles: string[] = ((user as { roles?: string[] } | null)?.roles) ?? [];
  const can = (p: string) => permissions.includes(p);
  const [remarks, setRemarks] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const c = chain.data;
  if (chain.error) return <Unavailable error={chain.error} retry={chain.reload} />;
  if (!c) return <p className="text-xs text-[#7A6451]">Loading…</p>;
  const next = c.stages.find((s) => s.status === "PENDING");
  const canActNext = !!next && c.state === "UNDER_REVIEW" && can("results.review") && (!next.requiredRole || roles.includes(next.requiredRole));
  const act = async (stage: ReviewStage, decision: "APPROVE" | "REFER_BACK") => {
    setBusy(true); setErr(null);
    try { await recordStage(runId, stage, decision, remarks); notify(decision === "APPROVE" ? "Decision recorded." : "Result referred back."); setRemarks(""); onChanged(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  };
  const sendForReview = async () => {
    setBusy(true); setErr(null);
    try { await apiRequest(`/api/v1/results/${runId}/advance`, { method: "POST", body: JSON.stringify({ to: "UNDER_REVIEW" }) }); notify("Sent for review."); onChanged(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <div className={`${card} p-4`}>
        <h3 className="text-sm font-serif font-bold text-[#2A1810] mb-1">Required review chain</h3>
        <p className="text-xs text-[#7A6451] mb-3">Result verification → Principal moderation review → DCCI review and approval. Each stage is recorded by a different person; the compiler cannot take part, and the Principal and DCCI stages need those roles. A Super Admin cannot stand in for them.</p>
        <ol className="space-y-3">
          {c.stages.map((s, i) => (
            <li key={s.stage} className="flex gap-3 items-start rounded-lg border border-[#E8DEC8] bg-white p-3">
              {stageIcon(s.status)}
              <div className="flex-1 text-xs">
                <div className="font-bold text-[#2A1810]">{i + 1}. {s.label} <span className="font-normal text-[#7A6451]">{s.requiredRole ? `(${s.requiredRole} role)` : "(authorised reviewer, not the compiler)"}</span></div>
                {s.status === "APPROVED" ? (
                  <div className="text-[#5C4533] mt-0.5">Approved by <b>{s.actor?.name ?? "—"}</b>{s.roles?.length ? ` [${s.roles.join(", ")}]` : " (role at the time not recorded)"} on {s.atIst ?? "—"} · version {s.resultVersion}{s.remarks ? <> — “{s.remarks}”</> : null}</div>
                ) : <div className="text-[#7A6451] mt-0.5">Pending</div>}
              </div>
            </li>
          ))}
        </ol>
        {c.lastReferral && <p className="mt-3 text-[11px] text-amber-800">Last referred back by {c.lastReferral.by ?? "—"}: “{c.lastReferral.remarks}”. Earlier stage decisions no longer count and must be repeated.</p>}
      </div>

      {c.state === "COMPILED" && can("results.review") && (
        <div className={`${card} p-4 flex items-center justify-between gap-3`}>
          <span className="text-xs text-[#5C4533]">This version has been calculated but is not yet in review.</span>
          <button type="button" disabled={busy} onClick={() => void sendForReview()} className="px-4 py-2 rounded-lg bg-[#7A1526] text-white text-xs font-semibold disabled:opacity-50">Send for review</button>
        </div>
      )}
      {next && c.state === "UNDER_REVIEW" && (
        <div className={`${card} p-4 space-y-2`}>
          <h3 className="text-sm font-serif font-bold text-[#2A1810]">Record: {next.label}</h3>
          {!canActNext && <p className="text-xs text-[#7A6451]">{next.requiredRole ? `Only a person holding the ${next.requiredRole} role can record this stage.` : "You do not have permission to record this stage."}</p>}
          {canActNext && (<>
            {run && !run.allPoliciesConfirmed && <p className="text-xs text-amber-800">This run uses an unconfirmed policy; the server will refuse approval (Policy Configuration Required). You can still refer it back.</p>}
            <label className="block text-xs font-semibold text-[#5C4533]" htmlFor="stage-remarks">Remarks (required, at least 5 characters)</label>
            <textarea id="stage-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={3} className="w-full border border-[#D5C6AF] rounded-lg px-3 py-2 text-xs bg-white" />
            <div className="flex gap-2">
              <button type="button" disabled={busy || remarks.trim().length < 5} onClick={() => void act(next.stage, "APPROVE")} className="px-4 py-2 rounded-lg bg-[#7A1526] text-white text-xs font-semibold disabled:opacity-50"><ShieldCheck className="inline w-3.5 h-3.5 mr-1" />Approve this stage</button>
              <button type="button" disabled={busy || remarks.trim().length < 5} onClick={() => void act(next.stage, "REFER_BACK")} className="px-4 py-2 rounded-lg border border-[#7A1526] text-[#7A1526] text-xs font-semibold disabled:opacity-50">Refer back for correction</button>
            </div>
          </>)}
        </div>
      )}
      {err && <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">{err}</div>}
      <div className={`${card} p-4 text-xs`}>
        <h3 className="text-sm font-serif font-bold text-[#2A1810] mb-2">Decision history</h3>
        {c.history.length === 0 ? <p className="text-[#7A6451]">No review decision has been recorded for this version.</p> : (
          <ul className="space-y-1.5">{c.history.map((h) => <li key={h.id}><b>{h.legacy ? "Approval recorded before the review chain existed" : `${h.stage} — ${h.outcome}`}</b> by {h.actor ?? "—"}{h.roles?.length ? ` [${h.roles.join(", ")}]` : ""} · {h.atIst ?? "—"}{h.remarks ? ` — “${h.remarks}”` : ""}</li>)}</ul>
        )}
      </div>
      <p className="text-[11px] text-[#7A6451] flex gap-1"><Info className="w-3.5 h-3.5" />Moderation requests (marks adjustments) are managed in the <Link to="/moderation/queue" className="underline">moderation queue</Link>.</p>
    </div>
  );
};

const HistoryTab: React.FC<{ runId: string; run: RunDetail | null; notify: (m: string) => void; onChanged: () => void }> = ({ runId, run, notify, onChanged }) => {
  const { permissions } = useAuth();
  const { data, error, loading, reload } = useLoad(() => fetchTimeline(runId), [runId, run?.state]);
  const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const publish = async () => {
    setBusy(true); setErr(null);
    try { await apiRequest(`/api/v1/results/${runId}/advance`, { method: "POST", body: JSON.stringify({ to: "PUBLISHED", note: "Published from the result batch workspace" }) }); notify("Result published to the Cadet Portal."); setConfirm(false); onChanged(); void reload(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      {run?.state === "APPROVED" && permissions.includes("results.publish") && (
        <div className={`${card} p-4 flex items-center justify-between gap-3`}>
          <span className="text-xs text-[#5C4533]">The review chain is complete. Publishing releases this version to the restricted Cadet Result Portal and cannot be edited afterwards; corrections need a new version.</span>
          <button type="button" onClick={() => setConfirm(true)} className="px-4 py-2 rounded-lg bg-[#7A1526] text-white text-xs font-semibold">Publish…</button>
        </div>
      )}
      {run?.state === "PUBLISHED" && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">This version is published. Published results are not edited; an amendment is made by compiling a new version.</div>}
      {err && <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">{err}</div>}
      {error ? <Unavailable error={error} retry={reload} /> : (
        <div className={`${card} p-4`}>
          <h3 className="text-sm font-serif font-bold text-[#2A1810] mb-3"><FileText className="inline w-4 h-4 mr-1" />Lifecycle timeline</h3>
          {loading && <p className="text-xs text-[#7A6451]">Loading…</p>}
          <ol className="relative border-l border-[#E0D5C1] ml-2 space-y-3">
            {(data?.events ?? []).map((e: TimelineEvent, i) => (
              <li key={i} className="ml-4 text-xs">
                <span className="absolute -left-1.5 mt-1 w-3 h-3 rounded-full bg-[#7A1526]" />
                <div className="font-bold text-[#2A1810]">{e.title}</div>
                <div className="text-[#5C4533]">{e.atIst ?? e.at} · {e.actor ?? "System"}{e.roles?.length ? ` [${e.roles.join(", ")}]` : ""} · version {e.version}</div>
                {e.reason && <div className="text-[#7A6451]">“{e.reason}”</div>}
              </li>
            ))}
          </ol>
          {data?.note && <p className="mt-3 text-[11px] text-[#7A6451]">{data.note}</p>}
        </div>
      )}
      {confirm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Confirm publication">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl">
            <h3 className="font-serif font-bold text-[#2A1810]">Publish {run?.scopeLabel}?</h3>
            <p className="text-xs text-[#5C4533]">This releases version {run?.version} to the Cadet Result Portal for the cadets in this batch (withheld cadets are excluded). The action is recorded with your name and cannot be undone; later corrections require a new version.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirm(false)} className="px-3 py-1.5 rounded-lg border border-[#D5C6AF] text-xs font-semibold">Cancel</button>
              <button type="button" disabled={busy} onClick={() => void publish()} className="px-4 py-1.5 rounded-lg bg-[#7A1526] text-white text-xs font-semibold disabled:opacity-50">Confirm publication</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const GradeSheetDrawer: React.FC<{ runId: string; cadetId: string; onClose: () => void }> = ({ runId, cadetId, onClose }) => {
  const { data, error, loading, reload } = useLoad<GradeSheet>(() => fetchGradeSheet(runId, cadetId), [runId, cadetId]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" role="dialog" aria-modal="true" aria-label="Grade sheet">
      <div className="bg-white w-full max-w-2xl h-full overflow-y-auto p-5 space-y-4 shadow-2xl">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="font-serif font-bold text-lg text-[#2A1810]">{data ? data.cadet.name : "Grade sheet"}</h3>
            {data && <div className="text-xs text-[#5C4533]">{data.cadet.academyNumber}{data.cadet.nameHindi ? <> · <span lang="hi">{data.cadet.nameHindi}</span></> : null}{data.cadet.squadron ? ` · ${data.cadet.squadron}` : ""} · {data.run.scopeLabel} · version {data.run.version}</div>}
          </div>
          <button type="button" aria-label="Close grade sheet" onClick={onClose} className="p-1 rounded hover:bg-stone-100"><X className="w-5 h-5" /></button>
        </div>
        {loading && <p className="text-xs">Loading…</p>}
        {error && <Unavailable error={error} retry={reload} />}
        {data && (<>
          <table className="w-full text-xs border-collapse">
            <thead><tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]"><th className={th}>Subject</th><th className={`${th} text-center`}>Credits</th><th className={`${th} text-center`}>%</th><th className={`${th} text-center`}>Grade</th><th className={`${th} text-center`}>GP</th><th className={`${th} text-center`}>Result</th></tr></thead>
            <tbody className="divide-y divide-[#EFE5D4]">
              {data.subjects.map((s) => (
                <tr key={s.subjectCode}><td className="px-3 py-2"><b className="font-mono text-[#7A1526]">{s.subjectCode}</b> {s.subjectName}{s.reason && <div className="text-[11px] text-[#7A6451]">{s.reason}</div>}</td><td className="px-3 py-2 text-center">{s.credits}</td><td className="px-3 py-2 text-center">{num(s.percent)}</td><td className="px-3 py-2 text-center font-bold">{s.grade ?? "—"}</td><td className="px-3 py-2 text-center">{num(s.gradePoint)}</td><td className="px-3 py-2 text-center">{s.incomplete ? "Incomplete" : s.isPass ? "Pass" : s.isPass === false ? "Fail" : "—"}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="grid grid-cols-2 gap-3"><Stat label="SGPA" value={num(data.sgpa)} hint={data.sgpaIncomplete ? "Incomplete — not all subjects resolved" : undefined} /><Stat label="CGPA" value={num(data.cgpa)} hint={data.cgpa === null ? "Not available for this run" : undefined} /></div>
          {data.withheld && <div className="rounded-lg border border-stone-300 bg-stone-100 p-3 text-xs">Withheld: {data.withheld.reason}</div>}
          <div className="text-[11px] text-[#7A6451]">Policy snapshot: {data.policies.map((p) => `${p.name} v${p.version} (${p.status})`).join(", ") || "—"}. {data.note}</div>
        </>)}
      </div>
    </div>
  );
};

export default ResultBatchWorkspace;
