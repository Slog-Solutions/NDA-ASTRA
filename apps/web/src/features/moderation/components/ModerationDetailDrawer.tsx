import React, { useCallback, useEffect, useMemo, useState } from "react";
import { X, KeyRound, AlertTriangle, CheckCircle2 } from "lucide-react";
import { apiRequest, errorMessage } from "../../../lib/api";
import { useAuth } from "../../../context/AuthContext";

interface Adjustment {
  id: string; status: "PROPOSED" | "APPROVED" | "REJECTED" | "APPLIED" | "WITHDRAWN";
  cadetId: string; cadet: { academyNumber: string; fullName: string } | null; subjectId: string; subject: { code: string; name: string } | null;
  originalPercent: number | null; originalGrade: string | null; proposedPercent: number; appliedGrade: string | null; reason: string; policyRef: string; decisionNote: string | null;
  proposedById: string; proposedByName: string | null; decidedByName: string | null; appliedByName: string | null;
}
interface Detail {
  id: string; status: string; rationale: string | null; createdAt: string; requestedById: string; requestedByName: string | null;
  run: { id: string; scopeLabel: string; state: string; version: number; snapshotHash: string | null };
  decisions: { id: string; decision: string; detail: string | null; deciderName: string | null; decidedAt: string }[];
  adjustments: Adjustment[];
  results: { cadetId: string; academyNumber: string; cadetName: string; subjectId: string; subjectCode: string; subjectName: string; percent: number | null; grade: string | null; incomplete: boolean }[];
}
interface Policy { configured: boolean; authority: string | null; note?: string }

const btn = "h-8 px-3 rounded-lg text-xs font-semibold disabled:opacity-50";
const primary = `${btn} bg-[#7A1526] hover:bg-[#8C1B2E] text-white`;
const ghost = `${btn} border border-[#D5C6AF] bg-white text-[#5C4533] hover:bg-[#F6EFE4]`;
const field = "h-8 rounded-lg border border-[#D5C6AF] bg-white px-2 text-xs";
const TONE: Record<string, string> = { PROPOSED: "bg-amber-100 text-amber-800", APPROVED: "bg-sky-100 text-sky-800", APPLIED: "bg-emerald-100 text-emerald-800", REJECTED: "bg-red-100 text-red-800", WITHDRAWN: "bg-stone-200 text-stone-600" };
const DECISIONS = [
  { v: "NO_CHANGE", label: "No change required" }, { v: "ADJUSTED", label: "Adjusted (all adjustments reviewed and applied)" },
  { v: "REFER_BACK", label: "Refer back for recompilation" }, { v: "REJECT_REQUEST", label: "Reject this request" },
];

interface Props { isOpen: boolean; onClose: () => void; requestId: string | null; onChanged: () => void }

/** Moderation request workspace: every action maps to a real, server-enforced endpoint. No moderation formula is invented — an adjustment records a proposed percentage; applying it needs a recorded authority. */
export const ModerationDetailDrawer: React.FC<Props> = ({ isOpen, onClose, requestId, onChanged }) => {
  const { permissions, user } = useAuth();
  const can = (p: string) => permissions.includes(p);
  const [d, setD] = useState<Detail | null>(null);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [pick, setPick] = useState(""); const [pct, setPct] = useState(""); const [why, setWhy] = useState("");
  const [decision, setDecision] = useState("NO_CHANGE"); const [detail, setDetail] = useState("");
  const [authority, setAuthority] = useState("");

  const load = useCallback(async () => {
    if (!requestId) return;
    try {
      setD(await apiRequest<Detail>(`/api/v1/moderation/requests/${requestId}`));
      setPolicy(await apiRequest<Policy>("/api/v1/moderation/policy").catch(() => null));
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); }
  }, [requestId]);
  useEffect(() => { if (isOpen) { setMsg(null); setNote(""); setD(null); void load(); } }, [isOpen, load]);

  const act = async (path: string, method: string, body: object, okText: string) => {
    setBusy(true); setMsg(null);
    try { await apiRequest(path, { method, body: JSON.stringify(body) }); setMsg({ ok: true, text: okText }); await load(); onChanged(); return true; }
    catch (e) { setMsg({ ok: false, text: errorMessage(e) }); return false; } finally { setBusy(false); }
  };

  const open = d ? ["REQUESTED", "UNDER_REVIEW"].includes(d.status) : false;
  const mine = (id: string) => id === user?.id;
  const options = useMemo(() => (d?.results ?? []).filter((r) => !r.incomplete && r.percent !== null), [d]);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 animate-in fade-in duration-200">
      <div role="dialog" aria-label="Moderation request" className="bg-[#FCF9F5] w-full max-w-3xl h-full shadow-2xl flex flex-col border-l border-[#D5C6AF] overflow-hidden">
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div>
            <span className="text-[10px] font-mono font-semibold text-[#E5C378] uppercase tracking-wider">MOD-{(requestId ?? "").slice(0, 8).toUpperCase()}</span>
            <h2 className="text-base font-serif font-bold text-[#F7EFE4]">Moderation request — {d?.run.scopeLabel ?? "…"}</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-1 rounded-lg hover:bg-white/10"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-[#2A1810]">
          {msg && <div role={msg.ok ? "status" : "alert"} className={`rounded-lg border p-3 ${msg.ok ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-300 bg-red-50 text-red-800"}`}>{msg.text}</div>}
          {!d && !msg && <p>Loading…</p>}
          {d && (<>
            <section className="rounded-xl border border-[#E8DEC8] bg-white p-4 space-y-1">
              <div><span className="text-[#7A6451]">Result run:</span> <b>{d.run.scopeLabel}</b> · v{d.run.version} · state <b>{d.run.state.replace("_", " ")}</b></div>
              <div><span className="text-[#7A6451]">Raised by:</span> <b>{d.requestedByName ?? "—"}</b> on {new Date(d.createdAt).toLocaleString()} · request status <b>{d.status}</b></div>
              <div><span className="text-[#7A6451]">Rationale:</span> {d.rationale}</div>
            </section>

            <section className="rounded-xl border border-[#E8DEC8] bg-white p-4 space-y-2">
              <h3 className="font-serif font-bold text-sm text-[#7A1526]">Moderation policy authority</h3>
              {policy?.configured ? <p>Recorded authority: <b>{policy.authority}</b>. Approved adjustments may be applied.</p> : <p className="text-amber-800">No moderation policy authority has been recorded. Adjustments can be proposed and reviewed but cannot be applied until an authorised official records the NDA order or reference. This system defines no moderation formula.</p>}
              {can("moderation.configure") && (
                <div className="flex gap-2 items-center"><input aria-label="Moderation authority reference" value={authority} onChange={(e) => setAuthority(e.target.value)} placeholder="NDA order / reference authorising moderation" className={`${field} flex-1`} />
                  <button type="button" className={ghost} disabled={busy || authority.trim().length < 5} onClick={async () => { if (await act("/api/v1/moderation/policy", "PUT", { authority: authority.trim(), reason: "Authority recorded from the moderation workspace" }, "Authority recorded")) setAuthority(""); }}>Record authority</button></div>
              )}
            </section>

            <section className="rounded-xl border border-[#E8DEC8] bg-white p-4 space-y-3">
              <h3 className="font-serif font-bold text-sm text-[#7A1526]">Adjustments ({d.adjustments.length})</h3>
              {d.adjustments.length === 0 && <p className="text-[#7A6451]">No adjustments proposed. If none are needed, record “No change required” below.</p>}
              {d.adjustments.length > 0 && (
                <table className="w-full"><thead><tr className="text-left text-[11px] uppercase text-[#6E5B4E]"><th className="py-1">Cadet</th><th>Subject</th><th>Original</th><th>Proposed</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>{d.adjustments.map((a) => (
                    <React.Fragment key={a.id}>
                      <tr className="border-t border-[#EFE6D8] align-top">
                        <td className="py-1.5">{a.cadet?.fullName ?? "—"}<div className="font-mono text-[10px] text-[#7A6451]">{a.cadet?.academyNumber}</div></td>
                        <td>{a.subject?.code}</td>
                        <td>{a.originalPercent ?? "—"}% {a.originalGrade ?? ""}</td>
                        <td><b>{a.proposedPercent}%</b>{a.appliedGrade ? ` → ${a.appliedGrade}` : ""}</td>
                        <td><span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${TONE[a.status]}`}>{a.status}</span></td>
                        <td className="space-x-1 whitespace-nowrap">
                          {open && a.status === "PROPOSED" && can("results.moderate") && !mine(a.proposedById) && (<>
                            <button type="button" className={primary} disabled={busy || note.trim().length < 5} title="Enter a review note first" onClick={() => void act(`/api/v1/moderation/adjustments/${a.id}/decide`, "POST", { approve: true, note: note.trim() }, "Adjustment approved")}>Approve</button>
                            <button type="button" className={ghost} disabled={busy || note.trim().length < 5} onClick={() => void act(`/api/v1/moderation/adjustments/${a.id}/decide`, "POST", { approve: false, note: note.trim() }, "Adjustment rejected")}>Reject</button></>)}
                          {open && a.status === "APPROVED" && can("moderation.apply") && !mine(a.proposedById) && <button type="button" className={primary} disabled={busy} onClick={() => void act(`/api/v1/moderation/adjustments/${a.id}/apply`, "POST", {}, "Adjustment applied; the subject result was regraded under its confirmed policy")}>Apply</button>}
                          {open && ["PROPOSED", "APPROVED"].includes(a.status) && mine(a.proposedById) && <button type="button" className={ghost} disabled={busy || note.trim().length < 5} onClick={() => void act(`/api/v1/moderation/adjustments/${a.id}/withdraw`, "POST", { note: note.trim() }, "Adjustment withdrawn")}>Withdraw</button>}
                        </td>
                      </tr>
                      <tr><td colSpan={6} className="pb-2 text-[11px] text-[#6E5B4E]">Reason: {a.reason} · proposed by {a.proposedByName ?? "—"}{a.decidedByName ? ` · reviewed by ${a.decidedByName}` : ""}{a.appliedByName ? ` · applied by ${a.appliedByName}` : ""}{a.decisionNote ? ` · note: ${a.decisionNote}` : ""}</td></tr>
                    </React.Fragment>))}</tbody></table>
              )}
              {open && (can("results.moderate") || can("moderation.propose")) && <label className="block">Review / withdrawal note (min 5 characters)<input aria-label="Adjustment note" value={note} onChange={(e) => setNote(e.target.value)} className={`${field} w-full mt-1`} /></label>}

              {open && can("moderation.propose") && (
                <div className="border-t border-[#EFE6D8] pt-3 space-y-2">
                  <h4 className="font-semibold">Propose an adjustment</h4>
                  <div className="grid grid-cols-3 gap-2">
                    <select aria-label="Cadet and subject" value={pick} onChange={(e) => setPick(e.target.value)} className={`${field} col-span-2`}>
                      <option value="">Select cadet and subject…</option>
                      {options.map((r) => <option key={`${r.cadetId}|${r.subjectId}`} value={`${r.cadetId}|${r.subjectId}`}>{r.academyNumber} {r.cadetName} — {r.subjectCode} ({r.percent}%{r.grade ? `, ${r.grade}` : ""})</option>)}
                    </select>
                    <input aria-label="Proposed percentage" type="number" min={0} max={100} step="0.01" placeholder="Proposed %" value={pct} onChange={(e) => setPct(e.target.value)} className={field} />
                  </div>
                  <input aria-label="Adjustment reason" placeholder="Reason (min 10 characters; cite the Board / annexure reference)" value={why} onChange={(e) => setWhy(e.target.value)} className={`${field} w-full`} />
                  <button type="button" className={primary} disabled={busy || !pick || pct === "" || why.trim().length < 10} onClick={async () => { const [cadetId, subjectId] = pick.split("|"); if (await act(`/api/v1/moderation/requests/${d.id}/adjustments`, "POST", { cadetId, subjectId, proposedPercent: Number(pct), reason: why.trim() }, "Adjustment proposed")) { setPick(""); setPct(""); setWhy(""); } }}>Propose adjustment</button>
                </div>
              )}
            </section>

            {open && can("results.moderate") && (
              <section className="rounded-xl border border-[#E8DEC8] bg-white p-4 space-y-2">
                <h3 className="font-serif font-bold text-sm text-[#7A1526]">Record the decision on this request</h3>
                {mine(d.requestedById) ? <p className="text-amber-800">You raised this request; a different authorised person must decide it (separation of duties).</p> : (<>
                  <select aria-label="Decision" value={decision} onChange={(e) => setDecision(e.target.value)} className={`${field} w-full`}>{DECISIONS.map((x) => <option key={x.v} value={x.v}>{x.label}</option>)}</select>
                  <textarea aria-label="Decision detail" rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Formal reasons and Board minute reference (min 5 characters)" className="w-full rounded-lg border border-[#D5C6AF] p-2 text-xs" />
                  <button type="button" className={primary} disabled={busy || detail.trim().length < 5} onClick={() => void act(`/api/v1/moderation/requests/${d.id}/decide`, "POST", { decision, detail: detail.trim() }, "Decision recorded")}>Record decision</button></>)}
              </section>
            )}

            <section className="rounded-xl border border-[#E8DEC8] bg-white p-4 space-y-1">
              <h3 className="font-serif font-bold text-sm text-[#7A1526]">Decision history</h3>
              {d.decisions.length === 0 ? <p className="text-[#7A6451]">No decision recorded yet.</p> : d.decisions.map((x) => <p key={x.id}><CheckCircle2 className="inline w-3.5 h-3.5 text-emerald-700" /> <b>{x.decision.replace("_", " ")}</b> by {x.deciderName ?? "—"} on {new Date(x.decidedAt).toLocaleString()} — {x.detail}</p>)}
            </section>

            <section className="bg-[#FAF5EC] rounded-xl border border-[#D4AF37]/50 p-4 space-y-1">
              <div className="flex items-center gap-2 text-[#7A1526] font-semibold"><KeyRound className="w-4 h-4 text-[#D4AF37]" /><span>Institutional Certificate Key</span></div>
              <div className="flex items-center gap-1.5 text-amber-800 font-semibold"><AlertTriangle className="w-3.5 h-3.5" /><span>Blocked — mechanism not yet specified by NDA</span></div>
              <p className="text-[#7A6451]">Certificate Key verification is not simulated and is unrelated to the cadet Result Access Keys. It will be enabled only against an approved institutional specification.</p>
            </section>
          </>)}
        </div>
        <div className="p-4 border-t border-[#E8DEC8] bg-[#FAF6EE] flex justify-end shrink-0"><button type="button" className={ghost} onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
};
