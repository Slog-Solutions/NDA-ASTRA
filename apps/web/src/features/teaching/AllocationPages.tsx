import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Wand2 } from "lucide-react";
import { Overlay } from "../../components/NdaUi";
import { ApiException } from "../../lib/api";
import { TeachingFrame, useConfig, api, errorMessage, Notice, Loading, Stat, primary, ghost, input, card, th, td, listFaculty, type FacultyRow } from "./kit";

interface Comp { id: string; requirementId: string; classGroupId: string; classCode: string; subjectId: string; subjectCode: string; subjectName: string; kind: "THEORY" | "PRACTICAL"; periods: number; classSize: number | null }
interface Asg { componentId: string; facultyId: string; fixed: boolean; edited?: boolean }
interface Unas { componentId: string; reasons: { code: string; message: string }[] }
interface Work { facultyId: string; name: string; periods: number; capacity: number | null; target: number | null; classGroups: number; maxClassGroups: number | null; utilisation: number | null }
interface RunResult { assignments: Asg[]; unassigned: Unas[]; workload: Work[]; stats: { components: number; assigned: number; coveragePct: number; moves: number; repaired: number }; components: Comp[]; external: { assignmentId: string; facultyId: string; classGroupId: string; subjectId: string; covers: string; source: string }[]; skipped: { classCode: string; subjectCode: string; code: string; message: string }[]; problems: { code: string; message: string }[] }
interface Run { id: string; semesterId: string; state: string; note: string | null; createdAt: string; committedAt: string | null; result: RunResult; params: { replaceAuto?: boolean } }
interface HistoryRow { id: string; state: string; note: string | null; createdAt: string; committedAt: string | null; createdBy: string | null; committedBy: string | null; stats: RunResult["stats"]; unassigned: number }
interface Readiness { ready: boolean; blockers: { code: string; message: string; link: string }[]; warnings: { code: string; severity?: string; message: string; link?: string }[]; counts: { components: number; requirementsSkipped: number; existingAssignmentsHonoured: number; eligibleTeachers: number }; skipped: { classCode: string; subjectCode: string; message: string }[] }
interface EligRow { facultyId: string; subjectId: string; canTheory: boolean; canPractical: boolean; active: boolean }

const STATE_TONE: Record<string, string> = { PREVIEW: "bg-amber-100 text-amber-900", COMMITTED: "bg-emerald-100 text-emerald-800", STALE: "bg-red-100 text-red-800", DISCARDED: "bg-stone-200 text-stone-700" };
const Pill: React.FC<{ s: string }> = ({ s }) => <span className={`inline-block px-2 py-0.5 rounded-full text-[11.5px] font-semibold ${STATE_TONE[s] ?? "bg-stone-100"}`}>{s}</span>;

export const AllocationPage: React.FC = () => {
  const cfg = useConfig();
  const [ready, setReady] = useState<Readiness | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [faculty, setFaculty] = useState<FacultyRow[]>([]);
  const [elig, setElig] = useState<EligRow[]>([]);
  const [replaceAuto, setReplaceAuto] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err" | "warn"; text: string; stale?: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [filter, setFilter] = useState({ q: "", status: "all" });
  const [confirm, setConfirm] = useState(false);
  const [accept, setAccept] = useState(false);
  const [view, setView] = useState<"table" | "matrix">("table");

  const loadReady = useCallback(async () => { if (!cfg.semesterId) return; try { setReady(await api<Readiness>(`/api/v1/teaching/allocation/readiness?semesterId=${cfg.semesterId}`)); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } }, [cfg.semesterId]);
  const loadOpenPreview = useCallback(async () => {
    if (!cfg.semesterId) return;
    try {
      const h = await api<{ items: HistoryRow[] }>(`/api/v1/teaching/allocation/runs?semesterId=${cfg.semesterId}`);
      const open = h.items.find((r) => r.state === "PREVIEW");
      setRun(open ? await api<Run>(`/api/v1/teaching/allocation/runs/${open.id}`) : null);
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [cfg.semesterId]);
  useEffect(() => { setRun(null); void loadReady(); void loadOpenPreview(); }, [loadReady, loadOpenPreview]);
  useEffect(() => { listFaculty().then(setFaculty).catch(() => undefined); api<{ items: EligRow[] }>("/api/v1/teaching/eligibility").then((r) => setElig(r.items.filter((e) => e.active))).catch(() => undefined); }, []);

  const fname = useMemo(() => new Map(faculty.map((f) => [f.id, f.fullName])), [faculty]);
  const asgBy = useMemo(() => new Map((run?.result.assignments ?? []).map((a) => [a.componentId, a])), [run]);
  const unBy = useMemo(() => new Map((run?.result.unassigned ?? []).map((u) => [u.componentId, u])), [run]);
  const optionsFor = (c: Comp) => elig.filter((e) => e.subjectId === c.subjectId && (c.kind === "THEORY" ? e.canTheory : e.canPractical) && fname.has(e.facultyId)).map((e) => e.facultyId);

  const handle = async (label: string, fn: () => Promise<void>) => {
    setBusy(label); setMsg(null);
    try { await fn(); } catch (e) {
      if (e instanceof ApiException && e.code === "STALE_PREVIEW") setMsg({ kind: "err", stale: true, text: "The academic data this preview was based on changed. Generate a new preview — nothing was committed." });
      else if (e instanceof ApiException && e.code === "ALLOCATION_INVALID" && Array.isArray(e.details)) setMsg({ kind: "err", text: `${e.message}: ${(e.details as { message: string }[]).map((d) => d.message).join("; ")}` });
      else setMsg({ kind: "err", text: errorMessage(e) });
    } finally { setBusy(""); }
  };
  const generate = () => handle("generate", async () => {
    if (run) await api(`/api/v1/teaching/allocation/runs/${run.id}/discard`, "POST");
    const r = await api<Run>("/api/v1/teaching/allocation/runs", "POST", { semesterId: cfg.semesterId, replaceAuto });
    setRun(r); setMsg(r.result.unassigned.length ? { kind: "warn", text: `Preview generated: ${r.result.unassigned.length} requirement(s) could not be assigned. Nothing has been changed in the live assignments.` } : { kind: "ok", text: "Preview generated. Review it, then commit. Nothing has been changed in the live assignments yet." });
  });
  const change = (changes: { componentId: string; facultyId?: string | null; fixed?: boolean }[]) => handle("edit", async () => { setRun(await api<Run>(`/api/v1/teaching/allocation/runs/${run!.id}`, "PATCH", { changes })); });
  const regenerate = () => handle("regen", async () => { const ids = [...(run?.result.unassigned ?? []).map((u) => u.componentId), ...(run?.result.assignments ?? []).filter((a) => !a.fixed).map((a) => a.componentId)]; setRun(await api<Run>(`/api/v1/teaching/allocation/runs/${run!.id}/regenerate`, "POST", { componentIds: ids })); setMsg({ kind: "ok", text: "Unfixed assignments regenerated; fixed assignments were kept." }); });
  const revalidate = () => handle("val", async () => { const r = await api<{ valid: boolean; problems: { message: string }[]; unassigned: number }>(`/api/v1/teaching/allocation/runs/${run!.id}/revalidate`, "POST"); setMsg(r.valid ? { kind: r.unassigned ? "warn" : "ok", text: r.unassigned ? `The allocation is valid, but ${r.unassigned} requirement(s) are unassigned.` : "The allocation is valid and current." } : { kind: "err", text: r.problems.map((p) => p.message).join("; ") }); });
  const discard = () => handle("discard", async () => { await api(`/api/v1/teaching/allocation/runs/${run!.id}/discard`, "POST"); setRun(null); setMsg({ kind: "ok", text: "Preview discarded." }); });
  const commit = () => handle("commit", async () => {
    const r = await api<{ created: number; ended: number; idempotent: boolean }>(`/api/v1/teaching/allocation/runs/${run!.id}/commit`, "POST", { acceptUnassigned: accept });
    setConfirm(false); setRun(null); setMsg({ kind: "ok", text: `Allocation committed: ${r.created} assignment(s) created${r.ended ? `, ${r.ended} earlier automatic assignment(s) ended (history kept)` : ""}.` }); await loadReady();
  });

  const res = run?.result;
  const comps = res?.components ?? [];
  const rows = comps.filter((c) => {
    const a = asgBy.get(c.id);
    if (filter.status === "unassigned" && a) return false;
    if (filter.status === "fixed" && !a?.fixed) return false;
    if (filter.status === "edited" && !a?.edited) return false;
    return !filter.q || `${c.classCode} ${c.subjectCode} ${c.subjectName} ${a ? fname.get(a.facultyId) ?? "" : ""}`.toLowerCase().includes(filter.q.toLowerCase());
  });
  const maxW = Math.max(1, ...(res?.workload ?? []).map((w) => Math.max(w.periods, w.capacity ?? 0)));
  const used = (res?.workload ?? []).filter((w) => w.periods > 0);
  const fixedN = (res?.assignments ?? []).filter((a) => a.fixed).length;

  return (
    <TeachingFrame module="planning" crumb="Automatic Allocation" title="Automatic Faculty Allocation" subtitle="Generate, review, adjust and commit instructor assignments — previews never change live data" semesters={cfg.config ? { list: cfg.config.semesters, value: cfg.semesterId, onChange: cfg.setSemesterId } : null}>
      {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}{msg.stale && <button type="button" className={`${ghost} ml-3`} onClick={() => void generate()}>Generate a new preview</button>}</Notice>}
      {!ready ? <Loading /> : (
        <>
          <section className={`${card} p-4 flex flex-wrap items-center justify-between gap-4`} aria-label="Generate">
            <div className="min-w-[260px] flex-1">
              <h2 className="font-serif font-bold text-lg text-[#3D0D19]">Readiness</h2>
              {ready.blockers.length === 0 ? <p className="text-[13px] text-emerald-800">Ready: {ready.counts.components} teaching component(s) to assign, {ready.counts.eligibleTeachers} eligible instructor(s){ready.counts.existingAssignmentsHonoured ? `, ${ready.counts.existingAssignmentsHonoured} existing assignment(s) will be kept` : ""}.</p>
                : <ul className="text-[13px] text-red-800 space-y-0.5">{ready.blockers.map((b) => <li key={b.code}>● {b.message} — <Link className="underline" to={b.link}>fix this</Link></li>)}</ul>}
              {ready.skipped.length > 0 && <p className="text-[12px] text-amber-800 mt-1">{ready.skipped.length} requirement(s) have no weekly hours configured and are not included (hours are never inferred from credits). <Link className="underline" to="/teaching/requirements">Configure</Link></p>}
              {ready.warnings.filter((w) => w.severity === "ERROR").slice(0, 3).map((w, i) => <p key={i} className="text-[12px] text-red-800">● {w.message}{w.link && <> — <Link className="underline" to={w.link}>fix</Link></>}</p>)}
            </div>
            <div className="flex flex-col items-end gap-2">
              <label className="flex items-center gap-2 text-[12.5px] text-[#3D2C28]"><input type="checkbox" checked={replaceAuto} onChange={(e) => setReplaceAuto(e.target.checked)} />Re-allocate earlier automatic assignments (manual ones are never replaced)</label>
              <button type="button" className={`${primary} h-11 px-5 text-[14px]`} disabled={!ready.ready || !!busy} onClick={() => void generate()}><Wand2 className="w-4 h-4" />{busy === "generate" ? "Generating…" : run ? "Regenerate whole preview" : "Generate Faculty Allocation"}</button>
            </div>
          </section>

          {run && res && (
            <>
              <div className="flex flex-wrap gap-3">
                <Stat label="Teaching requirements" value={res.stats.components} />
                <Stat label="Eligible instructors" value={ready.counts.eligibleTeachers} />
                <Stat label="Proposed assignments" value={res.stats.assigned} />
                <Stat label="Unassigned" value={res.unassigned.length} tone={res.unassigned.length ? "bad" : "good"} sub={res.unassigned.length ? "cannot commit silently" : "all assigned"} />
                <Stat label="Coverage" value={`${res.stats.coveragePct}%`} tone={res.stats.coveragePct === 100 ? "good" : "warn"} />
                <Stat label="Fixed assignments" value={fixedN} />
                <Stat label="Rule problems" value={res.problems.length} tone={res.problems.length ? "bad" : "good"} />
              </div>
              {res.problems.length > 0 && <Notice kind="err">{res.problems.map((p) => p.message).join("; ")}</Notice>}
              <section className={`${card} p-4`} aria-label="Workload distribution">
                <h2 className="font-serif font-bold text-[#3D0D19] mb-2">Proposed workload distribution (periods per week)</h2>
                {used.length === 0 ? <p className="text-sm text-[#6B5B51]">No instructor has been assigned.</p> : (
                  <div className="space-y-1.5" role="img" aria-label="Bar chart of proposed weekly periods per instructor against capacity">
                    {used.map((w) => (
                      <div key={w.facultyId} className="grid grid-cols-[190px_1fr_170px] items-center gap-2 text-[12.5px]">
                        <span className="truncate" title={w.name}>{w.name}</span>
                        <div className="relative h-4 bg-[#F3EDE3] rounded">
                          {w.capacity !== null && <div className="absolute inset-y-0 left-0 bg-[#EADFC8] border-r-2 border-[#C5A059]" style={{ width: `${(w.capacity / maxW) * 100}%` }} />}
                          <div className="absolute inset-y-0 left-0 bg-[#7A1526] rounded" style={{ width: `${(w.periods / maxW) * 100}%` }} />
                        </div>
                        <span className="tabular-nums text-right">{w.periods} periods{w.capacity !== null ? ` / ${w.capacity}` : ""} · {w.classGroups} class{w.classGroups === 1 ? "" : "es"}{w.maxClassGroups !== null ? `/${w.maxClassGroups}` : ""}</span>
                      </div>))}
                  </div>)}
              </section>

              {res.unassigned.length > 0 && (
                <section className={`${card} p-4 border-red-200`} aria-label="Unassigned requirements"><h2 className="font-serif font-bold text-red-800 mb-2">Unassigned requirements ({res.unassigned.length}) — with reasons</h2>
                  <ul className="space-y-1 text-[13px] max-h-56 overflow-y-auto">{res.unassigned.map((u) => { const c = comps.find((x) => x.id === u.componentId)!; return <li key={u.componentId}><strong>{c.classCode} · {c.subjectCode} {c.kind.toLowerCase()} ({c.periods} periods)</strong>: {u.reasons.map((r) => r.message).join(" ")}</li>; })}</ul></section>)}

              <section className={`${card} overflow-x-auto`} aria-label="Proposed assignments">
                <div className="p-3 flex flex-wrap items-center gap-2">
                  <input className={`${input} w-64`} placeholder="Search class, subject or instructor" aria-label="Search assignments" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
                  <select aria-label="Filter assignments" className={input} value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}><option value="all">All</option><option value="unassigned">Unassigned only</option><option value="fixed">Fixed only</option><option value="edited">Manually edited</option></select>
                  <div className="ml-auto flex flex-wrap gap-2">
                    <button type="button" className={view === "table" ? primary : ghost} onClick={() => setView("table")}>Assignments</button><button type="button" className={view === "matrix" ? primary : ghost} onClick={() => setView("matrix")}>Instructor × class matrix</button>
                    <button type="button" className={ghost} disabled={!!busy} onClick={() => void revalidate()}>Revalidate</button>
                    <button type="button" className={ghost} disabled={!!busy} onClick={() => void regenerate()}>Regenerate unfixed</button>
                    <button type="button" className={ghost} disabled={!!busy} onClick={() => void discard()}>Discard preview</button>
                    <button type="button" className={primary} disabled={!!busy || res.problems.length > 0} onClick={() => { setAccept(false); setConfirm(true); }}>Commit allocation</button>
                  </div>
                </div>
                {view === "table" ? (
                  <table className="w-full border-collapse"><thead><tr><th className={th}>Class</th><th className={th}>Subject</th><th className={th}>Type</th><th className={th}>Periods</th><th className={th}>Instructor</th><th className={th}>Fixed</th><th className={th}>Status</th></tr></thead>
                    <tbody>{rows.map((c) => { const a = asgBy.get(c.id); const opts = optionsFor(c); return (
                      <tr key={c.id} className={!a ? "bg-red-50" : a.edited ? "bg-[#FFFBF0]" : ""}>
                        <td className={`${td} font-semibold whitespace-nowrap`}>{c.classCode}</td><td className={td}><span className="font-mono text-[12px]">{c.subjectCode}</span> {c.subjectName}</td><td className={td}>{c.kind === "THEORY" ? "Theory" : "Practical"}</td><td className={td}>{c.periods}</td>
                        <td className={td}><select aria-label={`Instructor for ${c.classCode} ${c.subjectCode} ${c.kind.toLowerCase()}`} className={`${input} min-w-[200px]`} value={a?.facultyId ?? ""} disabled={!!busy} onChange={(e) => void change([{ componentId: c.id, facultyId: e.target.value || null }])}>
                          <option value="">— unassigned —</option>{(a && !opts.includes(a.facultyId) ? [a.facultyId, ...opts] : opts).map((id) => <option key={id} value={id}>{fname.get(id) ?? id}</option>)}</select></td>
                        <td className={td}><input type="checkbox" aria-label={`Fix assignment ${c.classCode} ${c.subjectCode} ${c.kind.toLowerCase()}`} disabled={!a || !!busy} checked={!!a?.fixed} onChange={(e) => void change([{ componentId: c.id, fixed: e.target.checked }])} /></td>
                        <td className={td}>{!a ? <span className="text-red-700 font-semibold" title={unBy.get(c.id)?.reasons.map((r) => r.message).join(" ")}>Unassigned</span> : a.edited ? <span className="text-amber-800">Edited</span> : a.fixed ? "Fixed" : "Proposed"}</td>
                      </tr>); })}
                      {rows.length === 0 && <tr><td className={td} colSpan={7}>Nothing matches the filter.</td></tr>}</tbody></table>
                ) : <Matrix res={res} fname={fname} />}
              </section>
            </>
          )}
          {!run && ready.ready && <Notice kind="info">No preview is open for this semester. Press <strong>Generate Faculty Allocation</strong> to create one. Existing manual assignments are kept and counted against each instructor's capacity.</Notice>}
        </>
      )}
      {confirm && run && res && (
        <Overlay title="Commit faculty allocation" subtitle="This creates live subject assignments for the selected term" onClose={() => setConfirm(false)}>
          <div className="space-y-3 text-[13px]">
            <p>{res.stats.assigned} component(s) will be assigned across {new Set(res.components.map((c) => c.classGroupId)).size} class(es). Existing manual assignments are not changed{run.params.replaceAuto ? "; earlier automatic assignments that were re-allocated are ended and kept in history" : ""}.</p>
            <p className="text-[#6B5B51]">Assignments give the instructor marks-entry scope for exactly these class/subject pairs, and nothing else.</p>
            {res.unassigned.length > 0 && <Notice kind="warn"><label className="flex items-start gap-2"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} /><span><strong>{res.unassigned.length} requirement(s) remain unassigned.</strong> I understand this is a partial allocation and they will stay without an instructor.</span></label></Notice>}
            <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={() => setConfirm(false)}>Cancel</button><button type="button" className={primary} disabled={!!busy || (res.unassigned.length > 0 && !accept)} onClick={() => void commit()}>{busy === "commit" ? "Committing…" : "Commit allocation"}</button></div>
          </div>
        </Overlay>)}
    </TeachingFrame>
  );
};

const Matrix: React.FC<{ res: RunResult; fname: Map<string, string> }> = ({ res, fname }) => {
  const classes = [...new Set(res.components.map((c) => c.classCode))].sort();
  const comp = new Map(res.components.map((c) => [c.id, c]));
  const cell = new Map<string, number>(); const row = new Map<string, number>();
  for (const a of res.assignments) { const c = comp.get(a.componentId)!; cell.set(`${a.facultyId}|${c.classCode}`, (cell.get(`${a.facultyId}|${c.classCode}`) ?? 0) + c.periods); row.set(a.facultyId, (row.get(a.facultyId) ?? 0) + c.periods); }
  const facs = [...row.keys()].sort((a, b) => (fname.get(a) ?? "").localeCompare(fname.get(b) ?? ""));
  const max = Math.max(1, ...cell.values());
  return (
    <div className="overflow-x-auto"><table className="border-collapse text-[12px]"><thead><tr><th className={th}>Instructor</th>{classes.map((c) => <th key={c} className={`${th} text-center`}>{c.split("-").slice(-1)[0]}</th>)}<th className={th}>Total</th></tr></thead>
      <tbody>{facs.map((f) => (<tr key={f}><td className={`${td} whitespace-nowrap font-semibold`}>{fname.get(f) ?? f}</td>{classes.map((c) => { const n = cell.get(`${f}|${c}`) ?? 0; return <td key={c} title={`${n} period(s)`} className={`${td} text-center tabular-nums`} style={{ background: n ? `rgba(122,21,38,${0.12 + 0.6 * (n / max)})` : undefined, color: n / max > 0.55 ? "#fff" : undefined }}>{n || ""}</td>; })}<td className={`${td} font-bold`}>{row.get(f)}</td></tr>))}</tbody></table>
      <p className="p-3 text-[11.5px] text-[#8C7A6B]">Cells show weekly periods an instructor teaches each class; darker = more periods.</p></div>
  );
};

/* ───────────────────────── History ───────────────────────── */
export const AllocationHistoryPage: React.FC = () => {
  const cfg = useConfig();
  const [items, setItems] = useState<HistoryRow[] | null>(null);
  const [open, setOpen] = useState<Run | null>(null);
  const [current, setCurrent] = useState<{ assignments: { id: string; faculty: string; subject: { code: string; name: string }; classCode: string; covers: string; source: string; fromDate: string }[]; unassignedComponents: { componentId: string; classCode: string; subjectCode: string; kind: string; periods: number }[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!cfg.semesterId) return;
    setItems(null);
    api<{ items: HistoryRow[] }>(`/api/v1/teaching/allocation/runs?semesterId=${cfg.semesterId}`).then((r) => setItems(r.items)).catch((e) => setErr(errorMessage(e)));
    api<NonNullable<typeof current>>(`/api/v1/teaching/allocation/current?semesterId=${cfg.semesterId}`).then(setCurrent).catch((e) => setErr(errorMessage(e)));
  }, [cfg.semesterId]);
  const fmt = (s: string | null) => (s ? new Date(s).toLocaleString() : "—");
  return (
    <TeachingFrame module="planning" crumb="Allocation History" title="Allocation History" subtitle="Every preview and commit, and the current assignments for the semester" semesters={cfg.config ? { list: cfg.config.semesters, value: cfg.semesterId, onChange: cfg.setSemesterId } : null}>
      {err && <Notice kind="err" onClose={() => setErr(null)}>{err}</Notice>}
      {!items ? <Loading /> : (
        <section className={`${card} overflow-x-auto`}><table className="w-full border-collapse"><thead><tr><th className={th}>Created</th><th className={th}>By</th><th className={th}>State</th><th className={th}>Requirements</th><th className={th}>Assigned</th><th className={th}>Unassigned</th><th className={th}>Committed</th><th className={th}></th></tr></thead>
          <tbody>{items.map((r) => (<tr key={r.id}><td className={td}>{fmt(r.createdAt)}</td><td className={td}>{r.createdBy ?? "—"}</td><td className={td}><Pill s={r.state} /></td><td className={td}>{r.stats.components}</td><td className={td}>{r.stats.assigned}</td><td className={td}>{r.unassigned}</td><td className={td}>{r.committedAt ? `${fmt(r.committedAt)} by ${r.committedBy ?? "—"}` : "—"}</td>
            <td className={td}><button type="button" className={ghost} onClick={() => void api<Run>(`/api/v1/teaching/allocation/runs/${r.id}`).then(setOpen).catch((e) => setErr(errorMessage(e)))}>View</button></td></tr>))}
            {items.length === 0 && <tr><td className={td} colSpan={8}>No allocation has been generated for this semester yet.</td></tr>}</tbody></table></section>)}
      {current && (
        <section className={`${card} overflow-x-auto`} aria-label="Current assignments"><h2 className="font-serif font-bold text-[#3D0D19] p-3">Current assignments ({current.assignments.length}) · still unassigned components: {current.unassignedComponents.length}</h2>
          <table className="w-full border-collapse"><thead><tr><th className={th}>Class</th><th className={th}>Subject</th><th className={th}>Instructor</th><th className={th}>Covers</th><th className={th}>Source</th><th className={th}>From</th></tr></thead>
            <tbody>{current.assignments.map((a) => <tr key={a.id}><td className={td}>{a.classCode}</td><td className={td}>{a.subject.code} {a.subject.name}</td><td className={td}>{a.faculty}</td><td className={td}>{a.covers.toLowerCase()}</td><td className={td}>{a.source === "AUTO_ALLOCATION" ? "Automatic" : "Manual"}</td><td className={td}>{new Date(a.fromDate).toLocaleDateString()}</td></tr>)}
              {current.assignments.length === 0 && <tr><td className={td} colSpan={6}>No active assignments for this semester's classes.</td></tr>}</tbody></table></section>)}
      {open && (
        <Overlay wide title={`Allocation ${open.state.toLowerCase()} — ${fmt(open.createdAt)}`} subtitle={open.note ?? undefined} onClose={() => setOpen(null)}>
          <div className="text-[13px] space-y-2"><p>{open.result.stats.assigned} of {open.result.stats.components} requirement(s) assigned ({open.result.stats.coveragePct}%); {open.result.unassigned.length} unassigned.</p>
            {open.result.unassigned.slice(0, 20).map((u) => { const c = open.result.components.find((x) => x.id === u.componentId); return <p key={u.componentId} className="text-red-800">{c?.classCode} {c?.subjectCode}: {u.reasons.map((r) => r.message).join(" ")}</p>; })}
            <table className="w-full border-collapse"><thead><tr><th className={th}>Instructor</th><th className={th}>Periods</th><th className={th}>Capacity</th><th className={th}>Classes</th></tr></thead><tbody>{open.result.workload.filter((w) => w.periods > 0).map((w) => <tr key={w.facultyId}><td className={td}>{w.name}</td><td className={td}>{w.periods}</td><td className={td}>{w.capacity ?? "—"}</td><td className={td}>{w.classGroups}</td></tr>)}</tbody></table></div>
        </Overlay>)}
    </TeachingFrame>
  );
};
