import React, { useCallback, useEffect, useMemo, useState } from "react";
import { KeyRound, Copy, Download, Printer } from "lucide-react";
import { NdaPageShell, NdaHero } from "../../components/NdaPageShell";
import { apiRequest, errorMessage } from "../../lib/api";

interface Pub { runId: string; scopeLabel: string; version: number; publishedAt: string; class: { code: string; name: string } | null; course: { code: string; name: string } | null; semester: string | null; cadetCount: number }
interface Eligible { cadetId: string; academyNumber: string; fullName: string; portalActive: boolean; keyStatus: string; keyMode: string | null; keyExpiresAt: string | null; keyLastVerifiedAt: string | null }
interface KeyRow { id: string; mode: string; cadetId: string; academyNumber: string | null; fullName: string | null; issuedBy: string | null; issuedAt: string; issuedAtIst?: string; expiresAt: string | null; expiresAtIst?: string | null; usedAt: string | null; lastVerifiedAt: string | null; lastVerifiedAtIst?: string | null; useCount: number; revokedAt: string | null; revokedReason: string | null; status: string }
interface Issued { cadetId: string; academyNumber: string; fullName: string; key: string; mode: string; expiresAt: string | null; portalActive: boolean; replaced: boolean }
type KeyMode = "PERMANENT" | "REUSABLE" | "SINGLE_USE";
const MODE_LABEL: Record<string, string> = { PERMANENT: "Permanent (reusable, no expiry)", REUSABLE: "Time-limited (reusable until expiry)", SINGLE_USE: "Legacy single-use (consumed on first use)" };
const MODE_SHORT: Record<string, string> = { PERMANENT: "Permanent", REUSABLE: "Time-limited", SINGLE_USE: "Single-use" };

const btn = "h-9 px-3 rounded-lg text-sm font-semibold disabled:opacity-50";
const primary = `${btn} bg-[#761C2C] text-white hover:bg-[#8A2134]`;
const ghost = `${btn} border border-[#D9CBB8] bg-white text-[#3D2C28] hover:bg-[#F6EFE4]`;
const STATUS_TONE: Record<string, string> = { ACTIVE: "bg-emerald-100 text-emerald-800", REDEEMED: "bg-sky-100 text-sky-800", REVOKED: "bg-red-100 text-red-800", EXPIRED: "bg-amber-100 text-amber-800", NONE: "bg-stone-100 text-stone-600" };

export const ResultKeysPage: React.FC = () => {
  const [tab, setTab] = useState<"issue" | "history">("issue");
  const [pubs, setPubs] = useState<Pub[] | null>(null);
  const [runId, setRunId] = useState("");
  const [q, setQ] = useState("");
  const [eligible, setEligible] = useState<Eligible[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [keyMode, setKeyMode] = useState<KeyMode>("PERMANENT");
  const [validDays, setValidDays] = useState(30);
  const [replaceTarget, setReplaceTarget] = useState<Eligible | null>(null);
  const [replaceReason, setReplaceReason] = useState("");
  const [issued, setIssued] = useState<Issued[] | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<KeyRow[]>([]);
  const [hStatus, setHStatus] = useState("");
  const [hQ, setHQ] = useState("");
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => {
    apiRequest<{ items: Pub[] }>("/api/v1/result-access/publications").then((r) => { setPubs(r.items); if (r.items[0]) setRunId(r.items[0].runId); }).catch((e) => setMsg({ kind: "err", text: errorMessage(e) }));
  }, []);

  const loadEligible = useCallback(async () => {
    if (!runId) { setEligible([]); return; }
    try { setEligible((await apiRequest<{ items: Eligible[] }>(`/api/v1/result-access/eligible?runId=${encodeURIComponent(runId)}${q ? `&q=${encodeURIComponent(q)}` : ""}`)).items); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [runId, q]);
  useEffect(() => { setSelected(new Set()); void loadEligible(); }, [loadEligible]);

  const loadHistory = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ pageSize: "100" });
      if (hStatus) qs.set("status", hStatus);
      if (hQ) qs.set("q", hQ);
      setHistory((await apiRequest<{ items: KeyRow[] }>(`/api/v1/result-access/keys?${qs}`)).items);
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [hStatus, hQ]);
  useEffect(() => { if (tab === "history") void loadHistory(); }, [tab, loadHistory]);

  /** Plain issuance never replaces: cadets who already hold an active key are skipped. Replacement is a separate, confirmed action with a reason. */
  const issue = async (body: { cadetIds?: string[]; runId?: string }, replace?: { reason: string }) => {
    setBusy(true); setMsg(null);
    try {
      const payload = { ...body, mode: keyMode, ...(keyMode !== "PERMANENT" ? { validDays: keyMode === "SINGLE_USE" ? Math.min(validDays, 60) : validDays } : {}), ...(replace ? { replaceExisting: true, reason: replace.reason } : {}) };
      const r = await apiRequest<{ issued: Issued[]; skipped: { academyNumber: string }[]; failed: { academyNumber: string; reason: string }[]; counts: { created: number; replaced: number; skipped: number; failed: number } }>("/api/v1/result-access/keys", { method: "POST", body: JSON.stringify(payload) });
      setIssued(r.issued.length ? r.issued : null); setSelected(new Set()); setConfirmAll(false); setReplaceTarget(null); setReplaceReason("");
      setMsg({ kind: r.counts.failed ? "err" : "ok", text: `Created ${r.counts.created} · Replaced ${r.counts.replaced} · Skipped ${r.counts.skipped}${r.counts.skipped ? " (already hold an active key)" : ""} · Failed ${r.counts.failed}${r.failed.length ? ` (${r.failed.map((f) => f.academyNumber).join(", ")})` : ""}` });
      await loadEligible();
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e, "Keys could not be issued") }); } finally { setBusy(false); }
  };
  const revoke = async (id: string) => {
    const reason = window.prompt("Reason for revoking this key (recorded in the audit trail, at least 5 characters):");
    if (!reason || reason.trim().length < 5) return;
    try { await apiRequest(`/api/v1/result-access/keys/${id}/revoke`, { method: "POST", body: JSON.stringify({ reason: reason.trim() }) }); setMsg({ kind: "ok", text: "Key revoked" }); await loadHistory(); await loadEligible(); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  };

  const pub = pubs?.find((p) => p.runId === runId);
  const allChecked = eligible.length > 0 && eligible.every((e) => selected.has(e.cadetId));
  const fmtExp = (d: string | null) => (d ? new Date(d).toLocaleDateString() : "Permanent (no expiry)");
  const fmtI = (ist: string | null | undefined, raw: string | null) => ist ?? (raw ? new Date(raw).toLocaleString() : "—");
  const sheet = useMemo(() => (issued ?? []).map((i) => `${i.academyNumber}\t${i.fullName}\t${i.key}\t${i.mode === "SINGLE_USE" ? "Single-use, " : ""}${fmtExp(i.expiresAt)}`).join("\n"), [issued]);
  const downloadCsv = () => {
    const csv = ["Academy Number,Name,Access Key,Validity", ...(issued ?? []).map((i) => `"${i.academyNumber}","${i.fullName.replace(/"/g, '""')}",${i.key},"${i.expiresAt ? new Date(i.expiresAt).toISOString().slice(0, 10) : "Permanent"}"`)].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "result-access-keys.csv"; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <NdaPageShell crumbs={["Result Access Keys"]}>
      <NdaHero icon={<KeyRound className="w-6 h-6 text-[#F0BE48]" />} title="Result Access Keys" subtitle="Issue and manage cadet Result Access Keys: permanent reusable (valid until revoked or replaced), time-limited reusable, or legacy single-use" />
      {msg && <div role={msg.kind === "err" ? "alert" : "status"} className={`mb-3 rounded-lg border p-3 text-sm ${msg.kind === "err" ? "border-red-300 bg-red-50 text-red-800" : "border-emerald-300 bg-emerald-50 text-emerald-800"}`}>{msg.text}</div>}

      {issued && (
        <section aria-label="Newly issued keys" className="mb-4 rounded-xl border-2 border-[#C5A059] bg-[#FFF9EA] p-4 print:border-0">
          <h2 className="font-serif font-bold text-[#3D2C28]">New keys — shown once</h2>
          <p className="text-xs text-[#7C6E65] mb-2">Copy, print or download now. Keys are stored only as hashes and cannot be shown again; a lost or compromised key can only be replaced with a new one (explicit replacement). The CSV contains only the Academy Number, name, key and validity.</p>
          {issued.some((i) => !i.portalActive) && <p className="text-xs text-amber-800 mb-2">Some of these cadets have no activated portal access yet (Cadet Registry → Portal Access); a key alone does not let them sign in.</p>}
          <div className="overflow-x-auto max-h-72"><table className="w-full text-sm"><thead><tr className="text-left text-[12px] text-[#6E5B4E]"><th className="py-1 pr-3">Academy No.</th><th className="pr-3">Name</th><th className="pr-3">Key</th><th>Validity</th></tr></thead><tbody>
            {issued.map((i) => <tr key={i.cadetId} className="border-t border-[#EADFC8]"><td className="py-1 pr-3 font-mono">{i.academyNumber}</td><td className="pr-3">{i.fullName}</td><td className="pr-3 font-mono font-bold tracking-wider">{i.key}</td><td>{fmtExp(i.expiresAt)}</td></tr>)}
          </tbody></table></div>
          <div className="flex gap-2 mt-3 print:hidden">
            <button type="button" className={ghost} onClick={() => void navigator.clipboard?.writeText(sheet)}><Copy className="inline w-4 h-4 mr-1" />Copy</button>
            <button type="button" className={ghost} onClick={downloadCsv}><Download className="inline w-4 h-4 mr-1" />CSV</button>
            <button type="button" className={ghost} onClick={() => window.print()}><Printer className="inline w-4 h-4 mr-1" />Print</button>
            <button type="button" className={primary} onClick={() => setIssued(null)}>I have recorded the keys — close</button>
          </div>
        </section>
      )}

      <div role="tablist" className="flex gap-2 mb-3">
        {(["issue", "history"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`${btn} ${tab === t ? "bg-[#761C2C] text-white" : "border border-[#D9CBB8] bg-white"}`}>{t === "issue" ? "Issue keys" : "Issuance & redemption history"}</button>)}
      </div>

      {tab === "issue" ? (
        <div className="space-y-3">
          {pubs && pubs.length === 0 && <div className="rounded-xl border border-[#E8DDCE] bg-white p-6 text-sm text-[#7C6E65]">No results are published yet. Keys can only be issued for cadets whose result has been published (withheld and unpublished results are excluded).</div>}
          {pubs && pubs.length > 0 && (
            <>
              <div className="flex flex-wrap gap-3 items-end">
                <label className="text-sm">Published result
                  <select aria-label="Published result" value={runId} onChange={(e) => setRunId(e.target.value)} className="block h-9 mt-1 rounded-lg border border-[#D9CBB8] bg-white px-2 min-w-[18rem]">
                    {pubs.map((p) => <option key={p.runId} value={p.runId}>{p.scopeLabel} — v{p.version}</option>)}
                  </select>
                </label>
                <div className="text-xs text-[#6E5B4E]">{pub?.course ? `Course ${pub.course.code}` : ""} {pub?.semester ? `· ${pub.semester}` : ""} {pub?.class ? `· Class ${pub.class.code}` : ""} · {pub?.cadetCount ?? 0} cadets · published {pub ? new Date(pub.publishedAt).toLocaleDateString() : ""}</div>
                <label className="text-sm">Key type
                  <select aria-label="Key type" value={keyMode} onChange={(e) => setKeyMode(e.target.value as KeyMode)} className="block h-9 mt-1 rounded-lg border border-[#D9CBB8] bg-white px-2">
                    {(Object.keys(MODE_LABEL) as KeyMode[]).map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
                  </select>
                </label>
                {keyMode !== "PERMANENT" && (
                  <label className="text-sm">Valid for (days)
                    <input type="number" min={1} max={keyMode === "SINGLE_USE" ? 60 : 3650} value={validDays} onChange={(e) => setValidDays(Math.max(1, Math.min(keyMode === "SINGLE_USE" ? 60 : 3650, Number(e.target.value) || 1)))} className="block h-9 mt-1 w-24 rounded-lg border border-[#D9CBB8] px-2" />
                  </label>
                )}
                <input aria-label="Search cadets" placeholder="Search name or Academy No." value={q} onChange={(e) => setQ(e.target.value)} className="h-9 rounded-lg border border-[#D9CBB8] px-3 text-sm w-64" />
              </div>
              <div className="flex gap-2">
                <button type="button" className={primary} disabled={busy || selected.size === 0} onClick={() => void issue({ runId, cadetIds: [...selected] })}>Issue to selected ({selected.size})</button>
                <button type="button" className={ghost} disabled={busy || eligible.length === 0} onClick={() => setConfirmAll(true)}>Issue to all without an active key ({pub?.cadetCount ?? 0} in scope)</button>
              </div>
              {confirmAll && (
                <div role="alertdialog" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
                  Issue a {(MODE_SHORT[keyMode] ?? "").toLowerCase()} key to <strong>every</strong> eligible cadet of “{pub?.scopeLabel}” who does not already hold an active key? Cadets who already hold an active key are skipped, not replaced.
                  <div className="mt-2 flex gap-2"><button type="button" className={primary} disabled={busy} onClick={() => void issue({ runId })}>Yes, issue to all</button><button type="button" className={ghost} onClick={() => setConfirmAll(false)}>Cancel</button></div>
                </div>
              )}
              {replaceTarget && (
                <div role="alertdialog" aria-label="Confirm key replacement" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm space-y-2">
                  <div>Replace the active key of <strong>{replaceTarget.academyNumber} {replaceTarget.fullName}</strong>? The current key stops working immediately (also in any open session) and a new {(MODE_SHORT[keyMode] ?? "").toLowerCase()} key is created. Earlier keys stay in the history.</div>
                  <label className="block text-xs font-semibold">Reason (required, recorded in the audit trail)
                    <input aria-label="Replacement reason" value={replaceReason} onChange={(e) => setReplaceReason(e.target.value)} className="block mt-1 h-9 w-full rounded-lg border border-[#D9CBB8] px-2 text-sm font-normal" />
                  </label>
                  <div className="flex gap-2"><button type="button" className={primary} disabled={busy || replaceReason.trim().length < 5} onClick={() => void issue({ runId, cadetIds: [replaceTarget.cadetId] }, { reason: replaceReason.trim() })}>Confirm replacement</button><button type="button" className={ghost} onClick={() => setReplaceTarget(null)}>Cancel</button></div>
                </div>
              )}
              <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-[#F6EFE4] text-left text-[12px] uppercase tracking-wide text-[#6E5B4E]"><tr>
                    <th className="px-3 py-2 w-10"><input type="checkbox" aria-label="Select all" checked={allChecked} onChange={(e) => setSelected(e.target.checked ? new Set(eligible.map((x) => x.cadetId)) : new Set())} /></th>
                    <th className="px-3 py-2">Academy No.</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Portal access</th><th className="px-3 py-2">Key status</th><th className="px-3 py-2">Key type</th><th className="px-3 py-2"></th></tr></thead>
                  <tbody>
                    {eligible.map((e) => (
                      <tr key={e.cadetId} className="border-t border-[#EFE6D8]">
                        <td className="px-3 py-2"><input type="checkbox" aria-label={`Select ${e.academyNumber}`} checked={selected.has(e.cadetId)} onChange={(ev) => { const n = new Set(selected); if (ev.target.checked) n.add(e.cadetId); else n.delete(e.cadetId); setSelected(n); }} /></td>
                        <td className="px-3 py-2 font-mono">{e.academyNumber}</td><td className="px-3 py-2">{e.fullName}</td>
                        <td className="px-3 py-2">{e.portalActive ? "Activated" : <span className="text-amber-700">Not activated</span>}</td>
                        <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS_TONE[e.keyStatus] ?? ""}`}>{e.keyStatus}</span></td>
                        <td className="px-3 py-2 text-xs">{e.keyMode ? MODE_SHORT[e.keyMode] : "—"}</td>
                        <td className="px-3 py-2 text-right">{e.keyStatus === "ACTIVE" ? <button type="button" className={ghost} disabled={busy} onClick={() => { setReplaceTarget(e); setReplaceReason(""); }}>Replace…</button> : <button type="button" className={ghost} disabled={busy} onClick={() => void issue({ runId, cadetIds: [e.cadetId] })}>Issue</button>}</td>
                      </tr>
                    ))}
                    {eligible.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-[#7C6E65]">No eligible cadets match.</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input aria-label="Search history" placeholder="Search name or Academy No." value={hQ} onChange={(e) => setHQ(e.target.value)} className="h-9 rounded-lg border border-[#D9CBB8] px-3 text-sm w-64" />
            <select aria-label="Status filter" value={hStatus} onChange={(e) => setHStatus(e.target.value)} className="h-9 rounded-lg border border-[#D9CBB8] bg-white px-2 text-sm"><option value="">All statuses</option>{["ACTIVE", "REDEEMED", "REVOKED", "EXPIRED"].map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] bg-white">
            <table className="w-full text-sm">
              <thead className="bg-[#F6EFE4] text-left text-[12px] uppercase tracking-wide text-[#6E5B4E]"><tr><th className="px-3 py-2">Cadet</th><th className="px-3 py-2">Issued</th><th className="px-3 py-2">By</th><th className="px-3 py-2">Type / validity</th><th className="px-3 py-2">Last verified (uses)</th><th className="px-3 py-2">Status</th><th className="px-3 py-2"></th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-t border-[#EFE6D8]">
                    <td className="px-3 py-2"><span className="font-mono">{h.academyNumber}</span> {h.fullName}</td>
                    <td className="px-3 py-2">{fmtI(h.issuedAtIst, h.issuedAt)}</td><td className="px-3 py-2">{h.issuedBy ?? "—"}</td>
                    <td className="px-3 py-2">{MODE_SHORT[h.mode] ?? h.mode} · {h.expiresAt ? fmtI(h.expiresAtIst, h.expiresAt) : "no expiry"}</td><td className="px-3 py-2">{h.lastVerifiedAt ? `${fmtI(h.lastVerifiedAtIst, h.lastVerifiedAt)} (${h.useCount})` : "—"}</td>
                    <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS_TONE[h.status] ?? ""}`}>{h.status}</span>{h.revokedReason && <div className="text-[11px] text-[#7C6E65]">{h.revokedReason}</div>}</td>
                    <td className="px-3 py-2 text-right">{h.status === "ACTIVE" && <button type="button" className={ghost} onClick={() => void revoke(h.id)}>Revoke</button>}</td>
                  </tr>
                ))}
                {history.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-[#7C6E65]">No keys match.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </NdaPageShell>
  );
};
