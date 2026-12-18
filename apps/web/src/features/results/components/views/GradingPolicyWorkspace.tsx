import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest, ApiException, errorMessage } from "../../../../lib/api";
import { useAuth } from "../../../../context/AuthContext";

type Status = "DRAFT" | "CONFIRMED" | "RETIRED" | "DEMO";
interface Band { grade: string; minPercent: number | string; maxPercent: number | string | null; gradePoint: number | string; isPass: boolean }
interface Version {
  id: string; version: number; status: Status; mode: "ABSOLUTE" | "RELATIVE"; roundingDecimals: number; roundingMode: "HALF_UP" | "HALF_EVEN" | "DOWN" | "UP";
  policy: { code: string; name: string; kind: string }; bands: Band[]; config?: { authority?: string } | null; confirmedBy?: string | null; confirmedAt?: string | null;
  usableForFinalResults?: boolean; _count?: { runs: number; assignments: number };
}
interface Problem { code: string; message: string; grade?: string; area?: string }
interface Check { errors: Problem[]; warnings: Problem[]; valid: boolean }
interface Assignment { id: string; policyVersionId: string; subjectId: string | null; streamId: string | null; semesterId: string | null; active: boolean; effectiveFrom: string; effectiveTo: string | null; policyVersion?: { version: number; policy?: { code: string } } }
interface Ref { id: string; code?: string; name?: string; label?: string }

const ROUNDING: { v: Version["roundingMode"]; label: string }[] = [
  { v: "HALF_UP", label: "Half up (0.5 rounds up)" }, { v: "HALF_EVEN", label: "Half even (banker's)" }, { v: "DOWN", label: "Down (floor)" }, { v: "UP", label: "Up (ceiling)" },
];
const TONE: Record<Status, string> = { DRAFT: "bg-amber-100 text-amber-800", CONFIRMED: "bg-emerald-100 text-emerald-800", RETIRED: "bg-stone-200 text-stone-600", DEMO: "bg-sky-100 text-sky-800" };
const btn = "h-9 px-3 rounded-lg text-sm font-semibold disabled:opacity-50";
const primary = `${btn} bg-[#761C2C] text-white hover:bg-[#8A2134]`;
const ghost = `${btn} border border-[#D9CBB8] bg-white text-[#3D2C28] hover:bg-[#F6EFE4]`;
const field = "h-9 rounded-lg border border-[#D9CBB8] bg-white px-2 text-sm";
const num = (v: number | string | null) => (v === null || v === "" ? null : Number(v));

interface Draft { id?: string; policyCode: string; name: string; authority: string; roundingDecimals: number; roundingMode: Version["roundingMode"]; bands: Band[] }
const emptyDraft = (): Draft => ({ policyCode: "", name: "", authority: "", roundingDecimals: 2, roundingMode: "HALF_UP", bands: [{ grade: "", minPercent: 0, maxPercent: null, gradePoint: 0, isPass: false }] });
/** Lowest passing band (by minimum percent) — the real pass threshold, not merely the first passing band listed. */
const passThreshold = (bands: Band[]) => { const p = bands.filter((b) => b.isPass).sort((a, b) => Number(a.minPercent) - Number(b.minPercent))[0]; return p ? `${p.grade} (from ${Number(p.minPercent)}%)` : "—"; };

export const GradingPolicyWorkspace: React.FC = () => {
  const { permissions } = useAuth();
  const canConfigure = permissions.includes("grading.configure");
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [sel, setSel] = useState<Version | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [check, setCheck] = useState<Check | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"" | Status>("");
  const [subjects, setSubjects] = useState<Ref[]>([]);
  const [streams, setStreams] = useState<Ref[]>([]);
  const [semesters, setSemesters] = useState<Ref[]>([]);
  const [asg, setAsg] = useState({ subjectId: "", streamId: "", semesterId: "", reason: "" });

  const load = useCallback(async () => {
    try {
      const [v, a] = await Promise.all([apiRequest<{ items: Version[] }>("/api/v1/grading-policies/versions"), apiRequest<{ items: Assignment[] }>("/api/v1/grading-policies/assignments?activeOnly=false")]);
      setVersions(v.items); setAssignments(a.items);
      setSel((cur) => (cur ? v.items.find((x) => x.id === cur.id) ?? null : null));
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e, "Policies could not be loaded") }); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    apiRequest<{ items: Ref[] }>("/api/v1/masters/subjects?pageSize=200").then((r) => setSubjects(r.items)).catch(() => undefined);
    apiRequest<{ items: Ref[] }>("/api/v1/masters/academic-streams?pageSize=100").then((r) => setStreams(r.items)).catch(() => undefined);
    apiRequest<{ items: Ref[] }>("/api/v1/masters/semesters?pageSize=100").then((r) => setSemesters(r.items)).catch(() => undefined);
  }, []);

  const history = useMemo(() => (sel ? (versions ?? []).filter((v) => v.policy.code === sel.policy.code).sort((a, b) => b.version - a.version) : []), [sel, versions]);
  const shown = (versions ?? []).filter((v) => !filter || v.status === filter);
  const body = (d: Draft) => ({ policyCode: d.policyCode.trim(), name: d.name.trim(), authority: d.authority.trim(), kind: "GRADING", mode: "ABSOLUTE", roundingDecimals: d.roundingDecimals, roundingMode: d.roundingMode, bands: d.bands.map((b) => ({ grade: b.grade.trim(), minPercent: Number(b.minPercent), maxPercent: num(b.maxPercent), gradePoint: Number(b.gradePoint), isPass: b.isPass })) });

  const fromApiError = (e: unknown) => {
    if (e instanceof ApiException && e.code === "POLICY_INVALID") { setCheck(e.details as Check); setMsg({ kind: "err", text: "The policy has validation errors — see the highlighted rows and the list below." }); return; }
    setMsg({ kind: "err", text: errorMessage(e) });
  };
  const save = async () => {
    if (!draft) return;
    setBusy(true); setMsg(null); setCheck(null);
    try {
      const saved = draft.id
        ? await apiRequest<Version>(`/api/v1/grading-policies/versions/${draft.id}`, { method: "PATCH", body: JSON.stringify({ ...body(draft), reason: "Draft edited" }) })
        : await apiRequest<Version & { validation?: Check }>("/api/v1/grading-policies/versions", { method: "POST", body: JSON.stringify(body(draft)) });
      setMsg({ kind: "ok", text: draft.id ? "Draft saved" : `Draft v${saved.version} created` }); setDraft(null);
      await load();
    } catch (e) { fromApiError(e); } finally { setBusy(false); }
  };
  const validate = async (v: Version) => {
    try { setCheck(await apiRequest<Check>(`/api/v1/grading-policies/versions/${v.id}/validate`, { method: "POST" })); setMsg(null); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  };
  const act = async (path: string, payload: object, ok: string) => {
    setBusy(true); setMsg(null);
    try { await apiRequest(path, { method: "POST", body: JSON.stringify(payload) }); setMsg({ kind: "ok", text: ok }); await load(); } catch (e) { fromApiError(e); } finally { setBusy(false); }
  };
  const confirm = (v: Version) => { const reason = window.prompt("Cite the NDA authority / reference for confirming this policy (min 10 characters). A confirmed policy can never be edited."); if (reason) void act(`/api/v1/grading-policies/versions/${v.id}/confirm`, { reason }, `Policy v${v.version} confirmed`); };
  const retire = (v: Version) => { const reason = window.prompt("Reason for retiring this policy version:"); if (reason) void act(`/api/v1/grading-policies/versions/${v.id}/retire`, { reason }, `Policy v${v.version} retired`); };
  const revise = (v: Version) => setDraft({ policyCode: v.policy.code, name: v.policy.name, authority: v.config?.authority ?? "", roundingDecimals: v.roundingDecimals, roundingMode: v.roundingMode, bands: v.bands.map((b) => ({ ...b })) });
  const editDraft = (v: Version) => setDraft({ id: v.id, policyCode: v.policy.code, name: v.policy.name, authority: v.config?.authority ?? "", roundingDecimals: v.roundingDecimals, roundingMode: v.roundingMode, bands: v.bands.map((b) => ({ ...b })) });
  const assign = async () => {
    if (!sel) return;
    await act("/api/v1/grading-policies/assignments", { policyVersionId: sel.id, ...(asg.subjectId ? { subjectId: asg.subjectId } : {}), ...(asg.streamId ? { streamId: asg.streamId } : {}), ...(asg.semesterId ? { semesterId: asg.semesterId } : {}), reason: asg.reason || "Assigned from Grading Policies" }, "Policy assigned");
  };

  const errFor = (grade: string) => (check?.errors ?? []).filter((e) => e.grade === grade);
  const setBand = (i: number, patch: Partial<Band>) => setDraft((d) => (d ? { ...d, bands: d.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) } : d));

  return (
    <div className="space-y-4">
      {msg && <div role={msg.kind === "err" ? "alert" : "status"} className={`rounded-lg border p-3 text-sm ${msg.kind === "err" ? "border-red-300 bg-red-50 text-red-800" : "border-emerald-300 bg-emerald-50 text-emerald-800"}`}>{msg.text}</div>}
      <div className="flex flex-wrap items-center gap-2">
        {canConfigure && <button type="button" className={primary} onClick={() => { setDraft(emptyDraft()); setCheck(null); setMsg(null); }}>Add Grading Policy</button>}
        <select aria-label="Status filter" value={filter} onChange={(e) => setFilter(e.target.value as "" | Status)} className={field}><option value="">All statuses</option>{(["DRAFT", "CONFIRMED", "RETIRED", "DEMO"] as Status[]).map((s) => <option key={s}>{s}</option>)}</select>
        <span className="text-xs text-[#7C6E65]">{versions ? `${shown.length} version${shown.length === 1 ? "" : "s"}` : "Loading…"}. Only CONFIRMED policies can govern final results; confirmed versions are immutable.</span>
      </div>

      {draft && (
        <section aria-label="Policy editor" className="rounded-xl border-2 border-[#C5A059] bg-white p-4 space-y-3">
          <h3 className="font-serif font-bold text-[#3D2C28]">{draft.id ? "Edit draft" : "New grading policy (draft)"}</h3>
          <div className="grid md:grid-cols-4 gap-3">
            <label className="text-sm">Policy code<input aria-label="Policy code" disabled={!!draft.id} value={draft.policyCode} onChange={(e) => setDraft({ ...draft, policyCode: e.target.value })} className={`${field} w-full mt-1`} /></label>
            <label className="text-sm md:col-span-2">Policy name<input aria-label="Policy name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={`${field} w-full mt-1`} /></label>
            <label className="text-sm">Decimal precision<input aria-label="Decimal precision" type="number" min={0} max={4} value={draft.roundingDecimals} onChange={(e) => setDraft({ ...draft, roundingDecimals: Number(e.target.value) })} className={`${field} w-full mt-1`} /></label>
            <label className="text-sm md:col-span-3">Authority reference (NDA order / document)<input aria-label="Authority reference" value={draft.authority} onChange={(e) => setDraft({ ...draft, authority: e.target.value })} className={`${field} w-full mt-1`} /></label>
            <label className="text-sm">Rounding mode<select aria-label="Rounding mode" value={draft.roundingMode} onChange={(e) => setDraft({ ...draft, roundingMode: e.target.value as Version["roundingMode"] })} className={`${field} w-full mt-1`}>{ROUNDING.map((r) => <option key={r.v} value={r.v}>{r.label}</option>)}</select></label>
          </div>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[12px] uppercase text-[#6E5B4E]"><th className="py-1 pr-2">Grade</th><th className="pr-2">Min %</th><th className="pr-2">Max % (optional)</th><th className="pr-2">Grade points</th><th className="pr-2">Pass?</th><th></th></tr></thead>
            <tbody>
              {draft.bands.map((b, i) => {
                const errs = errFor(b.grade.trim());
                return (
                  <React.Fragment key={i}>
                    <tr className={errs.length ? "bg-red-50" : ""}>
                      <td className="py-1 pr-2"><input aria-label={`Grade ${i + 1}`} value={b.grade} onChange={(e) => setBand(i, { grade: e.target.value })} className={`${field} w-20`} /></td>
                      <td className="pr-2"><input aria-label={`Min percent ${i + 1}`} type="number" step="0.01" value={b.minPercent} onChange={(e) => setBand(i, { minPercent: e.target.value })} className={`${field} w-24`} /></td>
                      <td className="pr-2"><input aria-label={`Max percent ${i + 1}`} type="number" step="0.01" value={b.maxPercent ?? ""} onChange={(e) => setBand(i, { maxPercent: e.target.value === "" ? null : e.target.value })} className={`${field} w-24`} /></td>
                      <td className="pr-2"><input aria-label={`Grade points ${i + 1}`} type="number" step="0.01" value={b.gradePoint} onChange={(e) => setBand(i, { gradePoint: e.target.value })} className={`${field} w-24`} /></td>
                      <td className="pr-2"><input aria-label={`Pass ${i + 1}`} type="checkbox" checked={b.isPass} onChange={(e) => setBand(i, { isPass: e.target.checked })} /></td>
                      <td><button type="button" className={ghost} disabled={draft.bands.length <= 1} onClick={() => setDraft({ ...draft, bands: draft.bands.filter((_, j) => j !== i) })}>Remove</button></td>
                    </tr>
                    {errs.map((e, k) => <tr key={k}><td colSpan={6} className="text-xs text-red-700 pb-1">{e.message}</td></tr>)}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
          {check && check.errors.filter((e) => !e.grade).length > 0 && <ul role="alert" className="text-sm text-red-700 list-disc pl-5">{check.errors.filter((e) => !e.grade).map((e, i) => <li key={i}>{e.message}</li>)}</ul>}
          {check && check.warnings.length > 0 && <ul className="text-sm text-amber-800 list-disc pl-5">{check.warnings.map((e, i) => <li key={i}>{e.message}</li>)}</ul>}
          <div className="flex gap-2">
            <button type="button" className={ghost} onClick={() => setDraft({ ...draft, bands: [...draft.bands, { grade: "", minPercent: "", maxPercent: null, gradePoint: "", isPass: false }] })}>Add band</button>
            <button type="button" className={primary} disabled={busy} onClick={() => void save()}>{draft.id ? "Save draft" : "Create draft"}</button>
            <button type="button" className={ghost} onClick={() => { setDraft(null); setCheck(null); }}>Cancel</button>
          </div>
          <p className="text-xs text-[#7C6E65]">Saving validates with the server: overlapping or missing ranges, duplicate grades and invalid values are reported against the offending band. No official NDA values are supplied by the system.</p>
        </section>
      )}

      <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[#F6EFE4] text-left text-[12px] uppercase tracking-wide text-[#6E5B4E]"><tr><th className="px-3 py-2">Code</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Ver.</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Pass from</th><th className="px-3 py-2">Rounding</th><th className="px-3 py-2">Runs</th></tr></thead>
          <tbody>
            {shown.map((v) => (
              <tr key={v.id} onClick={() => { setSel(v); setCheck(null); }} className={`border-t border-[#EFE6D8] cursor-pointer hover:bg-[#FBF6EC] ${sel?.id === v.id ? "bg-[#FBF6EC]" : ""}`}>
                <td className="px-3 py-2 font-mono">{v.policy.code}</td><td className="px-3 py-2">{v.policy.name}</td><td className="px-3 py-2">v{v.version}</td>
                <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${TONE[v.status]}`}>{v.status}</span></td>
                <td className="px-3 py-2">{passThreshold(v.bands)}</td><td className="px-3 py-2">{v.roundingMode.replace("_", " ")} · {v.roundingDecimals} dp</td><td className="px-3 py-2">{v._count?.runs ?? 0}</td>
              </tr>
            ))}
            {versions && shown.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-[#7C6E65]">No grading policies yet. {canConfigure ? "Use “Add Grading Policy” to configure one from an authorized NDA reference." : ""}</td></tr>}
          </tbody>
        </table>
      </div>

      {sel && (
        <section aria-label="Policy detail" className="rounded-xl border border-[#E8DDCE] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <h3 className="font-serif font-bold text-[#3D2C28]">{sel.policy.code} v{sel.version} — {sel.policy.name} <span className={`ml-2 px-2 py-0.5 rounded-full text-[11px] font-bold ${TONE[sel.status]}`}>{sel.status}</span></h3>
            <div className="flex gap-2 flex-wrap">
              <button type="button" className={ghost} onClick={() => void validate(sel)}>Validate</button>
              {canConfigure && sel.status === "DRAFT" && <button type="button" className={ghost} onClick={() => editDraft(sel)}>Edit draft</button>}
              {canConfigure && sel.status === "DRAFT" && <button type="button" className={primary} disabled={busy} onClick={() => confirm(sel)}>Confirm policy</button>}
              {canConfigure && sel.status !== "DRAFT" && <button type="button" className={ghost} onClick={() => revise(sel)}>Create revision</button>}
              {canConfigure && sel.status !== "RETIRED" && <button type="button" className={ghost} disabled={busy} onClick={() => retire(sel)}>Retire</button>}
            </div>
          </div>
          {sel.status === "DEMO" && <p className="text-xs text-sky-800">Fictional demonstration policy — it can never be confirmed or used for final results.</p>}
          <p className="text-xs text-[#6E5B4E]">Authority: {sel.config?.authority ?? "—"} {sel.confirmedAt ? `· confirmed by ${sel.confirmedBy ?? "—"} on ${new Date(sel.confirmedAt).toLocaleDateString()}` : ""} · {sel.status === "CONFIRMED" ? "immutable" : sel.usableForFinalResults ? "" : "not usable for final results"}</p>
          <table className="w-full text-sm"><thead><tr className="text-left text-[12px] uppercase text-[#6E5B4E]"><th className="py-1">Grade</th><th>Min %</th><th>Max %</th><th>Points</th><th>Result</th></tr></thead>
            <tbody>{sel.bands.map((b) => <tr key={b.grade} className="border-t border-[#EFE6D8]"><td className="py-1 font-mono font-bold">{b.grade}</td><td>{Number(b.minPercent)}</td><td>{b.maxPercent === null ? "—" : Number(b.maxPercent)}</td><td>{Number(b.gradePoint)}</td><td>{b.isPass ? "Pass" : "Fail"}</td></tr>)}</tbody></table>
          {check && !draft && (
            <div className={`rounded-lg border p-3 text-sm ${check.valid ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-300 bg-red-50 text-red-800"}`}>
              {check.valid ? "Validation passed." : "Validation failed:"}
              <ul className="list-disc pl-5">{check.errors.map((e, i) => <li key={`e${i}`}>{e.message}</li>)}{check.warnings.map((e, i) => <li key={`w${i}`} className="text-amber-800">{e.message}</li>)}</ul>
            </div>
          )}
          <div>
            <h4 className="font-semibold text-sm mb-1">Version history — {sel.policy.code}</h4>
            <ul className="text-sm space-y-0.5">{history.map((h) => <li key={h.id}>v{h.version} · <span className={`px-1.5 rounded text-[11px] font-bold ${TONE[h.status]}`}>{h.status}</span>{h.confirmedAt ? ` · confirmed ${new Date(h.confirmedAt).toLocaleDateString()} by ${h.confirmedBy ?? "—"}` : ""}</li>)}</ul>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-1">Scope assignments</h4>
            <ul className="text-sm space-y-0.5 mb-2">
              {assignments.filter((a) => a.policyVersionId === sel.id).map((a) => (
                <li key={a.id}>{a.active ? "Active" : "Ended"} · {[a.subjectId && `subject ${subjects.find((s) => s.id === a.subjectId)?.code ?? ""}`, a.streamId && `stream ${streams.find((s) => s.id === a.streamId)?.code ?? ""}`, a.semesterId && `semester ${semesters.find((s) => s.id === a.semesterId)?.label ?? ""}`].filter(Boolean).join(", ")} {a.active && canConfigure && <button type="button" className="underline text-[#761C2C]" onClick={() => void act(`/api/v1/grading-policies/assignments/${a.id}/end`, {}, "Assignment ended")}>end</button>}</li>
              ))}
              {assignments.filter((a) => a.policyVersionId === sel.id).length === 0 && <li className="text-[#7C6E65]">Not assigned to any scope.</li>}
            </ul>
            {canConfigure && sel.status === "CONFIRMED" && (
              <div className="flex flex-wrap gap-2 items-end">
                <label className="text-xs">Subject<select aria-label="Assignment subject" value={asg.subjectId} onChange={(e) => setAsg({ ...asg, subjectId: e.target.value })} className={`${field} block`}><option value="">—</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.code} {s.name}</option>)}</select></label>
                <label className="text-xs">Stream<select aria-label="Assignment stream" value={asg.streamId} onChange={(e) => setAsg({ ...asg, streamId: e.target.value })} className={`${field} block`}><option value="">—</option>{streams.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}</select></label>
                <label className="text-xs">Semester<select aria-label="Assignment semester" value={asg.semesterId} onChange={(e) => setAsg({ ...asg, semesterId: e.target.value })} className={`${field} block`}><option value="">—</option>{semesters.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
                <input aria-label="Assignment reason" placeholder="Reason" value={asg.reason} onChange={(e) => setAsg({ ...asg, reason: e.target.value })} className={`${field} w-56`} />
                <button type="button" className={primary} disabled={busy || (!asg.subjectId && !asg.streamId && !asg.semesterId)} onClick={() => void assign()}>Assign</button>
              </div>
            )}
            {sel.status !== "CONFIRMED" && <p className="text-xs text-[#7C6E65]">Only a CONFIRMED policy can be assigned to a scope.</p>}
          </div>
        </section>
      )}
    </div>
  );
};
