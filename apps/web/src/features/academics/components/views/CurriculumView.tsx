import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, CheckCircle2, X, Award } from "lucide-react";
import { apiRequest, errorMessage } from "../../../../lib/api";
import { fetchCurriculum } from "../../services/academic.service";
import type { CurriculumMappingItem } from "../../types/academic.types";
import { EmptyState, FieldLabel, Overlay, ghostBtn, iconBtn, inputCls, primaryBtn } from "../../../../components/NdaUi";

type Opt = { id: string; label: string };
const BASE = "/api/v1/masters";
const all = async (path: string) => {
  const out: any[] = [];
  for (let p = 1; ; p++) {
    const r = await apiRequest<{ items: any[]; pages: number }>(`${BASE}/${path}?page=${p}&pageSize=200`);
    out.push(...r.items);
    if (p >= r.pages || r.items.length === 0) break;
  }
  return out;
};

type Dialog = null | "new" | "add" | "confirm";

export const CurriculumView: React.FC<{ canManage: boolean; onChanged: () => void }> = ({ canManage, onChanged }) => {
  const [items, setItems] = useState<CurriculumMappingItem[]>([]);
  const [streams, setStreams] = useState<Opt[]>([]);
  const [subjects, setSubjects] = useState<Opt[]>([]);
  const [semesters, setSemesters] = useState<Opt[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [dlgErr, setDlgErr] = useState<string | null>(null);
  const [f, setF] = useState({ streamId: "", label: "", subjectId: "", semesterId: "", credits: "", elective: false, reason: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchCurriculum();
      setItems(list);
      setSelectedId((cur) => (list.some((c) => c.id === cur) ? cur : list[0]?.id ?? ""));
      setError(null);
    } catch (e) {
      setError(errorMessage(e, "Could not load curricula"));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    void (async () => {
      try {
        const [st, sub, sem] = await Promise.all([all("academic-streams"), all("subjects"), all("semesters")]);
        setStreams(st.map((r) => ({ id: r.id, label: r.name })));
        setSubjects(sub.filter((r) => r.active !== false).map((r) => ({ id: r.id, label: `${r.code} · ${r.name}` })));
        setSemesters(sem.map((r) => ({ id: r.id, label: `${r.label}${r.academicYear?.label ? ` · ${r.academicYear.label}` : ""}` })));
      } catch { /* dialogs will show empty lists */ }
    })();
  }, []);

  const cur = items.find((c) => c.id === selectedId);
  const isDraft = cur?.status === "DRAFT";
  const streamName = (id: string) => streams.find((s) => s.id === id)?.label ?? "Stream";
  const bySem = new Map<string, CurriculumMappingItem["subjects"]>();
  for (const s of cur?.subjects ?? []) bySem.set(s.semesterLabel, [...(bySem.get(s.semesterLabel) ?? []), s]);
  const totalCredits = (cur?.subjects ?? []).reduce((a, s) => a + s.credits, 0);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setDlgErr(null);
    try {
      await fn();
      setNotice(ok);
      setDialog(null);
      await load();
      onChanged();
    } catch (e) {
      setDlgErr(errorMessage(e, "Request failed"));
    } finally {
      setBusy(false);
    }
  };

  const saveCredits = (rowId: string, isElective: boolean) => {
    const c = Number(edits[rowId]);
    if (!(c > 0) || c > 30) { setNotice(null); setError("Credits must be greater than 0 and at most 30."); return; }
    setError(null);
    void run(() => apiRequest(`${BASE}/curricula/${selectedId}/subjects/${rowId}`, { method: "PATCH", body: JSON.stringify({ credits: c, isElective }) }).then(() => setEdits((p) => { const n = { ...p }; delete n[rowId]; return n; })), "Credits updated.");
  };

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0"><Award className="w-5 h-5" /></div>
          <div>
            <h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">Curriculum Mapping</h2>
            <p className="text-[12.5px] text-[#6B5B51]">Subjects and credits per stream and semester. Only a DRAFT curriculum can change; a confirmed one is frozen history.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select aria-label="Curriculum version" className={`${inputCls} w-64`} value={selectedId} onChange={(e) => setSelectedId(e.target.value)} disabled={items.length === 0}>
            {items.length === 0 && <option value="">No curricula</option>}
            {items.map((c) => <option key={c.id} value={c.id}>{streamName(c.streamId)} · {c.label} v{c.version} ({c.status})</option>)}
          </select>
          {canManage && <button type="button" className={ghostBtn} onClick={() => { setDlgErr(null); setDialog("new"); }}><Plus className="w-3.5 h-3.5" />New draft</button>}
          {canManage && isDraft && <button type="button" className={ghostBtn} onClick={() => { setDlgErr(null); setDialog("add"); }}><Plus className="w-3.5 h-3.5" />Add subject</button>}
          {canManage && isDraft && <button type="button" className={primaryBtn} onClick={() => { setDlgErr(null); setDialog("confirm"); }}><CheckCircle2 className="w-4 h-4" />Confirm</button>}
        </div>
      </div>

      {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button></div>}
      {error && items.length > 0 && <div role="alert" className="px-5 py-2 text-[12.5px] bg-[#FCE8E6] text-[#B3261E]">{error}</div>}

      {loading && items.length === 0 ? <div className="p-5"><div className="h-24 rounded bg-[#F1E9DD] animate-pulse" /></div>
        : !cur ? <EmptyState noun="curricula" error={error} onRetry={load} />
        : (
          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3 text-[13px]">
              <span className="font-semibold">{streamName(cur.streamId)} · {cur.label} v{cur.version}</span>
              <span className="text-[#6B5B51]">{cur.status === "DRAFT" ? "Editable draft" : `${cur.status.charAt(0)}${cur.status.slice(1).toLowerCase()} (read-only)`} · {cur.subjects.length} subjects · <strong>{totalCredits}</strong> total credits</span>
            </div>
            {cur.subjects.length === 0 ? <p className="text-[13px] text-[#6B5B51] p-4 border border-dashed border-[#D5C6B5] rounded-lg">This curriculum has no subjects yet.{isDraft && canManage ? " Use Add subject." : ""}</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[13px] border-collapse">
                  <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className="py-3 px-3 pl-4">Semester</th><th className="py-3 px-3">Subject code</th><th className="py-3 px-3">Subject</th><th className="py-3 px-3 text-center">Type</th><th className="py-3 px-3 text-center">Credits</th>{canManage && isDraft && <th className="py-3 px-3 text-center">Actions</th>}</tr></thead>
                  <tbody>
                    {[...bySem.entries()].flatMap(([sem, rows]) => rows.map((r, i) => (
                      <tr key={r.id} className="h-[48px] border-b border-[#F0E6D8] hover:bg-[#F8F0E2]">
                        <td className="px-3 pl-4">{i === 0 ? <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">{sem}</span> : null}</td>
                        <td className="px-3 font-mono font-semibold text-[#7A1526]">{r.code}</td>
                        <td className="px-3 font-semibold">{r.name}</td>
                        <td className="px-3 text-center text-[12px]">{r.isElective ? "Elective" : "Core"}</td>
                        <td className="px-3 text-center tabular-nums font-semibold">
                          {canManage && isDraft ? (
                            <input aria-label={`Credits for ${r.code}`} type="number" step="0.5" min="0.5" max="30" className={`${inputCls} !w-20 text-center mx-auto`} value={edits[r.id] ?? String(r.credits)} onChange={(e) => setEdits((p) => ({ ...p, [r.id]: e.target.value }))} />
                          ) : r.credits}
                        </td>
                        {canManage && isDraft && (
                          <td className="px-3 text-center whitespace-nowrap">
                            {edits[r.id] !== undefined && Number(edits[r.id]) !== r.credits && <button type="button" className={`${ghostBtn} !h-7 !px-2 mr-1`} disabled={busy} onClick={() => saveCredits(r.id, r.isElective)}>Save</button>}
                            <button type="button" className={iconBtn} title="Remove from draft" aria-label={`Remove ${r.code}`} disabled={busy}
                              onClick={() => void run(() => apiRequest(`${BASE}/curricula/${selectedId}/subjects/${r.id}`, { method: "DELETE" }), `${r.code} removed from the draft.`)}><Trash2 className="w-4 h-4" /></button>
                          </td>
                        )}
                      </tr>
                    )))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      {dialog === "new" && (
        <Overlay title="New draft curriculum" subtitle="A new version for a stream" onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || !f.streamId || !f.label.trim()} className={primaryBtn} onClick={() => run(() => apiRequest(`${BASE}/curricula`, { method: "POST", body: JSON.stringify({ streamId: f.streamId, label: f.label.trim() }) }), "Draft curriculum created.")}>{busy ? "Creating…" : "Create draft"}</button></>}>
          <div className="space-y-3">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <FieldLabel label="Stream *"><select className={inputCls} value={f.streamId} onChange={(e) => setF({ ...f, streamId: e.target.value })}><option value="">Select…</option>{streams.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></FieldLabel>
            <FieldLabel label="Label *"><input className={inputCls} value={f.label} maxLength={120} onChange={(e) => setF({ ...f, label: e.target.value })} /></FieldLabel>
          </div>
        </Overlay>
      )}
      {dialog === "add" && (
        <Overlay title="Add subject to draft" subtitle={cur ? `${cur.label} v${cur.version}` : undefined} onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || !f.subjectId || !f.semesterId || !(Number(f.credits) > 0)} className={primaryBtn} onClick={() => run(() => apiRequest(`${BASE}/curricula/${selectedId}/subjects`, { method: "POST", body: JSON.stringify({ subjectId: f.subjectId, semesterId: f.semesterId, credits: Number(f.credits), isElective: f.elective }) }), "Subject added to the draft.")}>{busy ? "Adding…" : "Add"}</button></>}>
          <div className="space-y-3">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <FieldLabel label="Subject *"><select className={inputCls} value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value })}><option value="">Select…</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></FieldLabel>
            <FieldLabel label="Semester *"><select className={inputCls} value={f.semesterId} onChange={(e) => setF({ ...f, semesterId: e.target.value })}><option value="">Select…</option>{semesters.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></FieldLabel>
            <FieldLabel label="Credits *" hint="Greater than 0, at most 30"><input className={inputCls} type="number" step="0.5" min="0.5" max="30" value={f.credits} onChange={(e) => setF({ ...f, credits: e.target.value })} /></FieldLabel>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="accent-[#7A1526]" checked={f.elective} onChange={(e) => setF({ ...f, elective: e.target.checked })} /> Elective</label>
          </div>
        </Overlay>
      )}
      {dialog === "confirm" && cur && (
        <Overlay title="Confirm curriculum" subtitle={`${cur.label} v${cur.version}`} onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || f.reason.trim().length < 5} className={primaryBtn} onClick={() => run(() => apiRequest(`${BASE}/curricula/${selectedId}/confirm`, { method: "POST", body: JSON.stringify({ reason: f.reason.trim() }) }), "Curriculum confirmed and frozen.")}>{busy ? "Confirming…" : "Confirm and freeze"}</button></>}>
          <div className="space-y-3">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <p className="text-[12.5px] text-[#6B5B51]">Once confirmed, credits can no longer be edited because published results depend on them. A new draft version is needed for any change.</p>
            <FieldLabel label="Reason (recorded in the audit log) *" hint="At least 5 characters"><textarea className={`${inputCls} !h-20 py-2`} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></FieldLabel>
          </div>
        </Overlay>
      )}
    </section>
  );
};
