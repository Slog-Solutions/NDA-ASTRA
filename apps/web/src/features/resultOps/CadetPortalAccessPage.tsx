import React, { useCallback, useEffect, useState } from "react";
import { UserCheck } from "lucide-react";
import { NdaPageShell, NdaHero } from "../../components/NdaPageShell";
import { apiRequest, errorMessage } from "../../lib/api";

interface Row { cadetId: string; academyNumber: string; fullName: string; cadetStatus: string; state: "ACTIVE" | "DISABLED" | "NOT_ACTIVATED"; lastLoginAt: string | null; canActivate: boolean; unavailableReason: string | null }
interface Hist { id: string; at: string; action: string; actorUsername: string | null; reason: string | null }
const btn = "h-9 px-3 rounded-lg text-sm font-semibold disabled:opacity-50";
const primary = `${btn} bg-[#761C2C] text-white hover:bg-[#8A2134]`;
const ghost = `${btn} border border-[#D9CBB8] bg-white text-[#3D2C28] hover:bg-[#F6EFE4]`;
const TONE = { ACTIVE: "bg-emerald-100 text-emerald-800", DISABLED: "bg-red-100 text-red-800", NOT_ACTIVATED: "bg-stone-100 text-stone-600" } as const;

/** Portal activation for cadets: Academy Number + DOB sign-in. The Cadet record is the identity; no passwords are created or shown. */
export const CadetPortalAccessPage: React.FC = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [state, setState] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [hist, setHist] = useState<{ name: string; items: Hist[] } | null>(null);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ pageSize: "100" });
      if (q) qs.set("q", q);
      if (state) qs.set("state", state);
      const r = await apiRequest<{ items: Row[]; total: number }>(`/api/v1/cadets/portal/status?${qs}`);
      setRows(r.items); setTotal(r.total); setSel(new Set());
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [q, state]);
  useEffect(() => { void load(); }, [load]);

  const activate = async (ids: string[]) => {
    setBusy(true); setMsg(null);
    try {
      const r = await apiRequest<{ results: { cadetId: string; state: string; reason?: string }[]; activated: number }>("/api/v1/cadets/portal/activate", { method: "POST", body: JSON.stringify({ cadetIds: ids }) });
      const refused = r.results.filter((x) => x.state === "REFUSED");
      setMsg({ kind: refused.length ? "err" : "ok", text: `${r.activated} activated${refused.length ? `; ${refused.length} refused — ${refused[0]!.reason}` : ""}` });
      await load();
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } finally { setBusy(false); }
  };
  const deactivate = async (ids: string[]) => {
    const reason = window.prompt("Reason for deactivating portal access (required):");
    if (!reason || reason.trim().length < 3) return;
    setBusy(true);
    try { await apiRequest("/api/v1/cadets/portal/deactivate", { method: "POST", body: JSON.stringify({ cadetIds: ids, reason: reason.trim() }) }); setMsg({ kind: "ok", text: "Portal access deactivated" }); await load(); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } finally { setBusy(false); }
  };
  const showHistory = async (r: Row) => { try { setHist({ name: r.fullName, items: (await apiRequest<{ items: Hist[] }>(`/api/v1/cadets/portal/history/${r.cadetId}`)).items }); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } };

  return (
    <NdaPageShell crumbs={["Cadet Registry", "Portal Access"]}>
      <NdaHero icon={<UserCheck className="w-6 h-6 text-[#F0BE48]" />} title="Cadet Portal Access" subtitle="Cadets sign in with Academy Number and date of birth once activated here. Results additionally need a result access key." />
      {msg && <div role={msg.kind === "err" ? "alert" : "status"} className={`mb-3 rounded-lg border p-3 text-sm ${msg.kind === "err" ? "border-red-300 bg-red-50 text-red-800" : "border-emerald-300 bg-emerald-50 text-emerald-800"}`}>{msg.text}</div>}
      <div className="flex flex-wrap gap-2 mb-3">
        <input aria-label="Search cadets" placeholder="Search name or Academy No." value={q} onChange={(e) => setQ(e.target.value)} className="h-9 rounded-lg border border-[#D9CBB8] px-3 text-sm w-64" />
        <select aria-label="State filter" value={state} onChange={(e) => setState(e.target.value)} className="h-9 rounded-lg border border-[#D9CBB8] bg-white px-2 text-sm"><option value="">All</option><option value="NOT_ACTIVATED">Not activated</option><option value="ACTIVE">Active</option><option value="DISABLED">Deactivated</option></select>
        <button type="button" className={primary} disabled={busy || sel.size === 0} onClick={() => void activate([...sel])}>Activate selected ({sel.size})</button>
        <button type="button" className={ghost} disabled={busy || sel.size === 0} onClick={() => void deactivate([...sel])}>Deactivate selected</button>
        <span className="text-xs text-[#6E5B4E] self-center">{total} cadets</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[#F6EFE4] text-left text-[12px] uppercase tracking-wide text-[#6E5B4E]"><tr>
            <th className="px-3 py-2 w-10"><input type="checkbox" aria-label="Select all" checked={rows.length > 0 && rows.every((r) => sel.has(r.cadetId))} onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.cadetId)) : new Set())} /></th>
            <th className="px-3 py-2">Academy No.</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Portal</th><th className="px-3 py-2">Last sign-in</th><th className="px-3 py-2">Note</th><th className="px-3 py-2"></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.cadetId} className="border-t border-[#EFE6D8]">
                <td className="px-3 py-2"><input type="checkbox" aria-label={`Select ${r.academyNumber}`} checked={sel.has(r.cadetId)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(r.cadetId); else n.delete(r.cadetId); setSel(n); }} /></td>
                <td className="px-3 py-2 font-mono">{r.academyNumber}</td><td className="px-3 py-2">{r.fullName}</td>
                <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${TONE[r.state]}`}>{r.state.replace("_", " ")}</span></td>
                <td className="px-3 py-2">{r.lastLoginAt ? new Date(r.lastLoginAt).toLocaleString() : "—"}</td>
                <td className="px-3 py-2 text-xs text-amber-800 max-w-xs">{r.state !== "ACTIVE" && !r.canActivate ? r.unavailableReason : ""}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  {r.state === "ACTIVE" ? <button type="button" className={ghost} onClick={() => void deactivate([r.cadetId])}>Deactivate</button> : <button type="button" className={primary} disabled={busy || !r.canActivate} onClick={() => void activate([r.cadetId])}>{r.state === "DISABLED" ? "Reactivate" : "Activate"}</button>}{" "}
                  <button type="button" className={ghost} onClick={() => void showHistory(r)}>History</button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-[#7C6E65]">No cadets match.</td></tr>}
          </tbody>
        </table>
      </div>
      {hist && (
        <div role="dialog" aria-label="Activation history" className="mt-4 rounded-xl border border-[#E8DDCE] bg-white p-4">
          <div className="flex justify-between"><h2 className="font-serif font-bold">Activation history — {hist.name}</h2><button type="button" className={ghost} onClick={() => setHist(null)}>Close</button></div>
          <ul className="mt-2 text-sm space-y-1">{hist.items.map((h) => <li key={h.id}>{new Date(h.at).toLocaleString()} · {h.action.replace("cadet.portal_", "").replace(/_/g, " ")} · {h.actorUsername ?? "system"}{h.reason ? ` — ${h.reason}` : ""}</li>)}{hist.items.length === 0 && <li className="text-[#7C6E65]">No activation events.</li>}</ul>
        </div>
      )}
    </NdaPageShell>
  );
};
