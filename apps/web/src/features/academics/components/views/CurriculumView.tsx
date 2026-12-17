import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  CheckCircle2,
  X,
  Award,
  Edit2,
  GitBranch,
  GitCompare,
  Lock,
  AlertCircle,
} from "lucide-react";
import { apiRequest, errorMessage } from "../../../../lib/api";
import { fetchCurriculum } from "../../services/academic.service";
import type { CurriculumMappingItem } from "../../types/academic.types";
import {
  EmptyState,
  FieldLabel,
  Overlay,
  ghostBtn,
  iconBtn,
  inputCls,
  primaryBtn,
} from "../../../../components/NdaUi";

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

type Dialog = null | "new" | "rename" | "discard" | "add" | "edit" | "remove" | "confirm" | "revise" | "compare";

export const CurriculumView: React.FC<{ canManage: boolean; onChanged: () => void }> = ({ canManage, onChanged }) => {
  const [items, setItems] = useState<CurriculumMappingItem[]>([]);
  const [streams, setStreams] = useState<Opt[]>([]);
  const [subjects, setSubjects] = useState<Opt[]>([]);
  const [semesters, setSemesters] = useState<Opt[]>([]);
  const [streamFilter, setStreamFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [dlgErr, setDlgErr] = useState<string | null>(null);
  const [f, setF] = useState({ streamId: "", label: "", subjectId: "", semesterId: "", credits: "", elective: false, reason: "" });
  const [activeRow, setActiveRow] = useState<CurriculumMappingItem["subjects"][number] | null>(null);
  const [compareOtherId, setCompareOtherId] = useState("");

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

  const visibleCurricula = useMemo(
    () => (streamFilter === "ALL" ? items : items.filter((c) => c.streamId === streamFilter)),
    [items, streamFilter]
  );

  useEffect(() => {
    if (visibleCurricula.length > 0 && !visibleCurricula.some((c) => c.id === selectedId)) {
      setSelectedId(visibleCurricula[0]!.id);
    }
  }, [visibleCurricula, selectedId]);

  const cur = items.find((c) => c.id === selectedId);
  const isDraft = cur?.status === "DRAFT";
  const streamName = (id: string) => streams.find((s) => s.id === id)?.label ?? "Stream";

  const bySem = useMemo(() => {
    const m = new Map<string, CurriculumMappingItem["subjects"]>();
    for (const s of cur?.subjects ?? []) {
      m.set(s.semesterLabel, [...(m.get(s.semesterLabel) ?? []), s]);
    }
    return m;
  }, [cur]);

  const totalCredits = (cur?.subjects ?? []).reduce((a, s) => a + s.credits, 0);
  const coreCount = (cur?.subjects ?? []).filter((s) => !s.isElective).length;
  const electiveCount = (cur?.subjects ?? []).filter((s) => s.isElective).length;
  const semesterCoverage = [...bySem.keys()];
  const streamVersions = useMemo(
    () => (cur ? items.filter((c) => c.streamId === cur.streamId).sort((a, b) => b.version - a.version) : []),
    [items, cur]
  );
  const maxVersionForStream = streamVersions[0]?.version ?? (cur?.version ?? 1);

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

  const openEditMapping = (row: CurriculumMappingItem["subjects"][number]) => {
    setActiveRow(row);
    setF((p) => ({ ...p, credits: String(row.credits), elective: row.isElective }));
    setDlgErr(null);
    setDialog("edit");
  };

  const openRemoveMapping = (row: CurriculumMappingItem["subjects"][number]) => {
    setActiveRow(row);
    setDlgErr(null);
    setDialog("remove");
  };

  const handleReviseSubmit = async () => {
    if (!cur || f.reason.trim().length < 5) return;
    setBusy(true);
    setDlgErr(null);
    try {
      const res = await apiRequest<{
        id?: string;
        version?: number;
        draft?: { id: string; version: number };
      }>(`${BASE}/curricula/${encodeURIComponent(cur.id)}/revise`, {
        method: "POST",
        body: JSON.stringify({ reason: f.reason.trim() }),
      });
      const nextId = res.draft?.id ?? res.id ?? "";
      const nextVersion = res.draft?.version ?? res.version ?? maxVersionForStream + 1;
      setNotice(`Revised draft v${nextVersion} created with all ${cur.subjects.length} subject mappings.`);
      setDialog(null);
      await load();
      if (nextId) setSelectedId(nextId);
      onChanged();
    } catch (e) {
      const msg = errorMessage(e, "Revision failed");
      if (msg.toLowerCase().includes("route not found") || msg.includes("404")) {
        setDlgErr(
          "Atomic Curriculum Revision endpoint (POST /api/v1/masters/curricula/:id/revise) is not yet available in the backend. Once Claude Code implements it, this action will atomically clone all 6 mappings into v" +
            (maxVersionForStream + 1) +
            "."
        );
      } else {
        setDlgErr(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const compareTarget = items.find((c) => c.id === compareOtherId) ?? streamVersions.find((c) => c.id !== cur?.id);
  const diffRows = useMemo(() => {
    if (!cur || !compareTarget) return null;
    const baseMap = new Map(compareTarget.subjects.map((s) => [`${s.subjectId}:${s.semesterId}`, s]));
    const curMap = new Map(cur.subjects.map((s) => [`${s.subjectId}:${s.semesterId}`, s]));
    const added = cur.subjects.filter((s) => !baseMap.has(`${s.subjectId}:${s.semesterId}`));
    const removed = compareTarget.subjects.filter((s) => !curMap.has(`${s.subjectId}:${s.semesterId}`));
    const changed = cur.subjects
      .map((s) => {
        const prev = baseMap.get(`${s.subjectId}:${s.semesterId}`);
        if (!prev) return null;
        if (prev.credits === s.credits && prev.isElective === s.isElective) return null;
        return { cur: s, prev };
      })
      .filter((x): x is { cur: CurriculumMappingItem["subjects"][number]; prev: CurriculumMappingItem["subjects"][number] } => x !== null);
    const prevTotal = compareTarget.subjects.reduce((a, s) => a + s.credits, 0);
    return { added, removed, changed, prevTotal, curTotal: totalCredits, delta: totalCredits - prevTotal };
  }, [cur, compareTarget, totalCredits]);

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0"><Award className="w-5 h-5" /></div>
          <div>
            <h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">Curriculum Mapping &amp; Versions</h2>
            <p className="text-[12.5px] text-[#6B5B51]">Subjects and credits per stream and semester. Confirmed curricula are protected; revisions create a new draft version.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select aria-label="Filter by stream" className={`${inputCls} w-44`} value={streamFilter} onChange={(e) => setStreamFilter(e.target.value)}>
            <option value="ALL">All Streams</option>
            {streams.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <select aria-label="Curriculum version" className={`${inputCls} w-64`} value={selectedId} onChange={(e) => setSelectedId(e.target.value)} disabled={visibleCurricula.length === 0}>
            {visibleCurricula.length === 0 && <option value="">No curricula</option>}
            {visibleCurricula.map((c) => <option key={c.id} value={c.id}>{streamName(c.streamId)} · {c.label} v{c.version} ({c.status})</option>)}
          </select>
          {canManage && <button type="button" className={ghostBtn} onClick={() => { setDlgErr(null); setF({ streamId: streams[0]?.id ?? "", label: "", subjectId: "", semesterId: "", credits: "", elective: false, reason: "" }); setDialog("new"); }}><Plus className="w-3.5 h-3.5" />New draft</button>}
          {canManage && isDraft && cur && <button type="button" className={ghostBtn} onClick={() => { setDlgErr(null); setF((p) => ({ ...p, label: cur.label })); setDialog("rename"); }}><Edit2 className="w-3.5 h-3.5" />Edit Label</button>}
          {canManage && isDraft && <button type="button" className={ghostBtn} onClick={() => { setDlgErr(null); setF((p) => ({ ...p, subjectId: "", semesterId: "", credits: "", elective: false })); setDialog("add"); }}><Plus className="w-3.5 h-3.5" />Add subject</button>}
          {canManage && isDraft && cur && <button type="button" className={`${ghostBtn} text-[#B3261E] border-[#FAD2CF] hover:bg-[#FCE8E6]`} onClick={() => { setDlgErr(null); setF((p) => ({ ...p, reason: "" })); setDialog("discard"); }}><Trash2 className="w-3.5 h-3.5" />Discard Draft</button>}
          {canManage && isDraft && <button type="button" className={primaryBtn} onClick={() => { setDlgErr(null); setF((p) => ({ ...p, reason: "" })); setDialog("confirm"); }}><CheckCircle2 className="w-4 h-4" />Confirm</button>}
          {canManage && cur && !isDraft && (
            <button type="button" className={primaryBtn} onClick={() => { setDlgErr(null); setF((p) => ({ ...p, reason: "" })); setDialog("revise"); }}>
              <GitBranch className="w-4 h-4" />Revise Curriculum
            </button>
          )}
          {cur && streamVersions.length > 1 && (
            <button type="button" className={ghostBtn} onClick={() => { setCompareOtherId(streamVersions.find((v) => v.id !== cur.id)?.id ?? ""); setDialog("compare"); }}>
              <GitCompare className="w-3.5 h-3.5" />Compare Versions
            </button>
          )}
        </div>
      </div>

      {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button></div>}
      {error && items.length > 0 && <div role="alert" className="px-5 py-2 text-[12.5px] bg-[#FCE8E6] text-[#B3261E]">{error}</div>}

      {loading && items.length === 0 ? <div className="p-5"><div className="h-24 rounded bg-[#F1E9DD] animate-pulse" /></div>
        : !cur ? <EmptyState noun="curricula" error={error} onRetry={load} />
        : (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Version Metadata Strip */}
            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E8DDCE] flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-serif font-bold text-sm text-[#231A17]">{streamName(cur.streamId)} &middot; {cur.label}</span>
                <span className="px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] font-mono text-xs font-bold text-[#7A1526]">v{cur.version}</span>
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${isDraft ? "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]" : "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]"}`}>
                  {!isDraft && <Lock className="w-3 h-3" />}
                  {isDraft ? "DRAFT (Editable)" : `${cur.status} (Read-Only)`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C4533]">
                <span>Subjects: <strong>{cur.subjects.length}</strong> ({coreCount} Core &middot; {electiveCount} Elective)</span>
                <span>Semesters: <strong>{semesterCoverage.length}</strong></span>
                <span>Total Credits: <strong className="text-[#7A1526] text-sm">{totalCredits}</strong></span>
              </div>
            </div>

            {cur.subjects.length === 0 ? <p className="text-[13px] text-[#6B5B51] p-4 border border-dashed border-[#D5C6B5] rounded-lg">This curriculum has no subjects yet.{isDraft && canManage ? " Use Add subject." : ""}</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-[13px] border-collapse">
                  <thead>
                    <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                      <th className="py-3 px-3 pl-4">Semester</th>
                      <th className="py-3 px-3">Subject Code</th>
                      <th className="py-3 px-3">Subject Name</th>
                      <th className="py-3 px-3 text-center">Classification</th>
                      <th className="py-3 px-3 text-center">Credits</th>
                      {canManage && isDraft && <th className="py-3 px-3 text-center">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {[...bySem.entries()].flatMap(([sem, rows]) => {
                      const semTotal = rows.reduce((a, r) => a + r.credits, 0);
                      return rows.map((r, i) => (
                        <tr key={r.id} className="h-[48px] border-b border-[#F0E6D8] hover:bg-[#F8F0E2]">
                          <td className="px-3 pl-4">
                            {i === 0 ? (
                              <div className="flex items-center gap-2">
                                <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">{sem}</span>
                                <span className="text-[11px] text-[#8C7A6B]">({semTotal} cr)</span>
                              </div>
                            ) : null}
                          </td>
                          <td className="px-3 font-mono font-semibold text-[#7A1526]">{r.code}</td>
                          <td className="px-3 font-semibold">{r.name}</td>
                          <td className="px-3 text-center text-[12px]">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${r.isElective ? "bg-[#E8EEF9] text-[#1E4E8C]" : "bg-[#FAF6EE] text-[#5C4533] border border-[#E8DDCE]"}`}>
                              {r.isElective ? "Elective" : "Core"}
                            </span>
                          </td>
                          <td className="px-3 text-center tabular-nums font-semibold">
                            {canManage && isDraft ? (
                              <input aria-label={`Credits for ${r.code}`} type="number" step="0.5" min="0.5" max="30" className={`${inputCls} !w-20 text-center mx-auto`} value={edits[r.id] ?? String(r.credits)} onChange={(e) => setEdits((p) => ({ ...p, [r.id]: e.target.value }))} />
                            ) : r.credits}
                          </td>
                          {canManage && isDraft && (
                            <td className="px-3 text-center whitespace-nowrap">
                              {edits[r.id] !== undefined && Number(edits[r.id]) !== r.credits && (
                                <button type="button" className={`${ghostBtn} !h-7 !px-2 mr-1`} disabled={busy} onClick={() => saveCredits(r.id, r.isElective)}>Save</button>
                              )}
                              <button type="button" className={iconBtn} title="Edit Mapping" aria-label={`Edit ${r.code}`} disabled={busy} onClick={() => openEditMapping(r)}>
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button type="button" className={iconBtn} title="Remove from draft" aria-label={`Remove ${r.code}`} disabled={busy} onClick={() => openRemoveMapping(r)}>
                                <Trash2 className="w-4 h-4 text-[#B3261E]" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ));
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      {/* New Draft Curriculum Modal */}
      {dialog === "new" && (
        <Overlay title="New Draft Curriculum" subtitle="Create an empty draft version for a stream" onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || !f.streamId || !f.label.trim()} className={primaryBtn} onClick={() => run(() => apiRequest(`${BASE}/curricula`, { method: "POST", body: JSON.stringify({ streamId: f.streamId, label: f.label.trim() }) }), "Draft curriculum created.")}>{busy ? "Creating…" : "Create draft"}</button></>}>
          <div className="space-y-3">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <FieldLabel label="Stream *"><select className={inputCls} value={f.streamId} onChange={(e) => setF({ ...f, streamId: e.target.value })}><option value="">Select…</option>{streams.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></FieldLabel>
            <FieldLabel label="Label *"><input className={inputCls} value={f.label} maxLength={120} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="e.g. B.Sc. CS Curriculum 2026-27" /></FieldLabel>
          </div>
        </Overlay>
      )}

      {/* Edit Draft Label Modal */}
      {dialog === "rename" && cur && (
        <Overlay title="Edit Draft Curriculum Label" subtitle={`${streamName(cur.streamId)} · v${cur.version}`} onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || !f.label.trim()} className={primaryBtn} onClick={() => run(() => apiRequest(`${BASE}/curricula/${encodeURIComponent(cur.id)}`, { method: "PATCH", body: JSON.stringify({ label: f.label.trim() }) }), "Draft curriculum label updated.")}>{busy ? "Saving…" : "Save Label"}</button></>}>
          <div className="space-y-3">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <FieldLabel label="Label *"><input className={inputCls} value={f.label} maxLength={120} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="e.g. B.Sc. CS Curriculum 2026-27 (Rev 2)" /></FieldLabel>
          </div>
        </Overlay>
      )}

      {/* Discard Draft Curriculum Modal */}
      {dialog === "discard" && cur && (
        <Overlay title="Discard Draft Curriculum" subtitle={`${streamName(cur.streamId)} · ${cur.label} v${cur.version}`} onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || f.reason.trim().length < 5} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#B3261E] text-white text-xs font-semibold hover:bg-[#931E18] disabled:opacity-50" onClick={() => run(() => apiRequest(`${BASE}/curricula/${encodeURIComponent(cur.id)}`, { method: "DELETE", body: JSON.stringify({ reason: f.reason.trim() }) }), `Draft v${cur.version} discarded.`)}>{busy ? "Discarding…" : "Discard Draft"}</button></>}>
          <div className="space-y-3 text-xs">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <div className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-[#B3261E]">
              Discarding this <strong>DRAFT</strong> permanently removes <strong>{cur.label} v{cur.version}</strong> and its {cur.subjects.length} draft subject mapping(s). Confirmed versions remain untouched.
            </div>
            <FieldLabel label="Discard Reason *" hint="At least 5 characters (recorded in audit log)">
              <textarea className={`${inputCls} !h-20 py-2`} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. Superseded draft before Academic Board review" />
            </FieldLabel>
          </div>
        </Overlay>
      )}

      {/* Add Subject to Draft Modal */}
      {dialog === "add" && (
        <Overlay title="Add Subject to Draft" subtitle={cur ? `${cur.label} v${cur.version}` : undefined} onClose={() => setDialog(null)}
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

      {/* Edit Mapping Modal */}
      {dialog === "edit" && activeRow && (
        <Overlay title={`Edit Mapping — ${activeRow.code}`} subtitle={`${activeRow.name} · ${activeRow.semesterLabel}`} onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || !(Number(f.credits) > 0) || Number(f.credits) > 30} className={primaryBtn} onClick={() => run(() => apiRequest(`${BASE}/curricula/${selectedId}/subjects/${activeRow.id}`, { method: "PATCH", body: JSON.stringify({ credits: Number(f.credits), isElective: f.elective }) }), `${activeRow.code} mapping updated.`)}>{busy ? "Saving…" : "Save Mapping"}</button></>}>
          <div className="space-y-3 text-xs">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <p className="text-[#6B5B51]">Semester placement ({activeRow.semesterLabel}) is fixed on an existing row; to move to another semester, remove and re-add the subject in the draft.</p>
            <FieldLabel label="Credits *" hint="Greater than 0, at most 30">
              <input className={inputCls} type="number" step="0.5" min="0.5" max="30" value={f.credits} onChange={(e) => setF({ ...f, credits: e.target.value })} />
            </FieldLabel>
            <label className="flex items-center gap-2 text-[13px] pt-1">
              <input type="checkbox" className="accent-[#7A1526]" checked={f.elective} onChange={(e) => setF({ ...f, elective: e.target.checked })} /> Elective Subject
            </label>
          </div>
        </Overlay>
      )}

      {/* Remove Mapping Confirmation Modal */}
      {dialog === "remove" && activeRow && (
        <Overlay title="Remove Subject from Draft" subtitle={`${activeRow.code} — ${activeRow.name}`} onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy} className={primaryBtn} onClick={() => run(() => apiRequest(`${BASE}/curricula/${selectedId}/subjects/${activeRow.id}`, { method: "DELETE" }), `${activeRow.code} removed from draft.`)}>{busy ? "Removing…" : "Remove Subject"}</button></>}>
          <div className="space-y-2 text-xs text-[#5C4533]">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <p>Remove <strong>{activeRow.code} ({activeRow.name})</strong> from <strong>{activeRow.semesterLabel}</strong> ({activeRow.credits} credits)?</p>
            <p className="text-[#6B5B51]">The Subject Master itself is not deleted and can be re-added later.</p>
          </div>
        </Overlay>
      )}

      {/* Rich Branded Confirm Curriculum Modal */}
      {dialog === "confirm" && cur && (
        <Overlay wide title="Confirm Curriculum Version" subtitle={`${streamName(cur.streamId)} · ${cur.label} v${cur.version}`} onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || f.reason.trim().length < 5} className={primaryBtn} onClick={() => run(() => apiRequest(`${BASE}/curricula/${selectedId}/confirm`, { method: "POST", body: JSON.stringify({ reason: f.reason.trim() }) }), "Curriculum confirmed and protected.")}>{busy ? "Confirming…" : "Confirm Curriculum"}</button></>}>
          <div className="space-y-4">
            {dlgErr && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dlgErr}</div>}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E8DDCE] text-xs">
              <div><span className="text-[#6B5B51] block">Curriculum</span><strong>{cur.label}</strong></div>
              <div><span className="text-[#6B5B51] block">Stream</span><strong>{streamName(cur.streamId)}</strong></div>
              <div><span className="text-[#6B5B51] block">Version</span><strong className="font-mono">v{cur.version}</strong></div>
              <div><span className="text-[#6B5B51] block">Mapped Subjects</span><strong>{cur.subjects.length} ({coreCount} Core, {electiveCount} Elective)</strong></div>
              <div><span className="text-[#6B5B51] block">Total Credits</span><strong className="text-[#7A1526]">{totalCredits}</strong></div>
              <div><span className="text-[#6B5B51] block">Semesters Covered</span><strong>{semesterCoverage.join(", ") || "—"}</strong></div>
            </div>
            <div className="p-3 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-xs text-[#8A5300]">
              Confirming creates a protected academic version so historical marks, results, and transcripts remain accurate. Future changes must be made through a new revision.
            </div>
            <FieldLabel label="Confirmation Reason (recorded in audit log) *" hint="At least 5 characters">
              <textarea className={`${inputCls} !h-20 py-2`} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. Approved by Academic Board for 2026-27 intake" />
            </FieldLabel>
          </div>
        </Overlay>
      )}

      {/* Revise Confirmed Curriculum Modal */}
      {dialog === "revise" && cur && (
        <Overlay wide title="Revise Confirmed Curriculum" subtitle={`${streamName(cur.streamId)} · ${cur.label}`} onClose={() => setDialog(null)}
          footer={<><button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={busy || f.reason.trim().length < 5} className={primaryBtn} onClick={handleReviseSubmit}>{busy ? "Creating Revision…" : `Create Revised Draft v${maxVersionForStream + 1}`}</button></>}>
          <div className="space-y-4">
            {dlgErr && (
              <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{dlgErr}</span>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E8DDCE] text-xs">
              <div><span className="text-[#6B5B51] block">Current Version</span><strong className="font-mono">v{cur.version} (CONFIRMED)</strong></div>
              <div><span className="text-[#6B5B51] block">Proposed Next Version</span><strong className="font-mono text-[#7A1526]">v{maxVersionForStream + 1} (DRAFT)</strong></div>
              <div><span className="text-[#6B5B51] block">Inherited Mappings</span><strong>{cur.subjects.length} subjects ({totalCredits} credits)</strong></div>
            </div>
            <p className="text-xs text-[#5C4533]">
              Creating a revised draft copies all existing subject mappings, semesters, credits, and core/elective classifications into a new editable draft while keeping <strong>v{cur.version}</strong> intact for historical records.
            </p>
            <FieldLabel label="Revision Reason *" hint="At least 5 characters">
              <textarea className={`${inputCls} !h-20 py-2`} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. Updating CSC101 credit weightage for 2026-27 revision" />
            </FieldLabel>
          </div>
        </Overlay>
      )}

      {/* Compare Versions Modal */}
      {dialog === "compare" && cur && (
        <Overlay wide title="Compare Curriculum Versions" subtitle={`${streamName(cur.streamId)} · Comparing v${cur.version} against baseline`} onClose={() => setDialog(null)}
          footer={<button type="button" className={ghostBtn} onClick={() => setDialog(null)}>Close</button>}>
          <div className="space-y-4 text-xs">
            <FieldLabel label="Compare Against Baseline Version">
              <select className={inputCls} value={compareTarget?.id ?? ""} onChange={(e) => setCompareOtherId(e.target.value)}>
                {streamVersions.filter((v) => v.id !== cur.id).map((v) => (
                  <option key={v.id} value={v.id}>{v.label} v{v.version} ({v.status})</option>
                ))}
              </select>
            </FieldLabel>
            {diffRows && compareTarget && (
              <>
                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-[#FAF7F2] border border-[#E8DDCE]">
                  <div><span className="text-[#6B5B51] block">v{compareTarget.version} Total Credits</span><strong>{diffRows.prevTotal}</strong></div>
                  <div><span className="text-[#6B5B51] block">v{cur.version} Total Credits</span><strong>{diffRows.curTotal}</strong></div>
                  <div><span className="text-[#6B5B51] block">Net Credit Difference</span><strong className={diffRows.delta >= 0 ? "text-[#137333]" : "text-[#B3261E]"}>{diffRows.delta >= 0 ? `+${diffRows.delta}` : diffRows.delta}</strong></div>
                </div>
                {diffRows.added.length === 0 && diffRows.removed.length === 0 && diffRows.changed.length === 0 ? (
                  <p className="text-[#6B5B51] p-4 border border-dashed border-[#D5C6B5] rounded-lg text-center">No mapping differences between v{compareTarget.version} and v{cur.version}.</p>
                ) : (
                  <div className="space-y-2">
                    {diffRows.added.map((s) => (
                      <div key={s.id} className="p-2.5 rounded-lg bg-[#E6F4EA] border border-[#CEEAD6] text-[#137333]">
                        <strong>+ Added:</strong> {s.code} ({s.name}) &bull; {s.semesterLabel} &bull; {s.credits} cr ({s.isElective ? "Elective" : "Core"})
                      </div>
                    ))}
                    {diffRows.removed.map((s) => (
                      <div key={s.id} className="p-2.5 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-[#B3261E]">
                        <strong>- Removed:</strong> {s.code} ({s.name}) &bull; {s.semesterLabel} &bull; {s.credits} cr
                      </div>
                    ))}
                    {diffRows.changed.map(({ cur: cRow, prev }) => (
                      <div key={cRow.id} className="p-2.5 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-[#8A5300]">
                        <strong>~ Modified:</strong> {cRow.code} ({cRow.semesterLabel}) &bull; Credits: {prev.credits} &rarr; {cRow.credits} &bull; {prev.isElective ? "Elective" : "Core"} &rarr; {cRow.isElective ? "Elective" : "Core"}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </Overlay>
      )}
    </section>
  );
};
