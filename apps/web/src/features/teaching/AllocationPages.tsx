import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Wand2, Info, Lock, Unlock, ListChecks, Grid3x3, ShieldCheck, RefreshCw, Trash2, CheckCircle2, Pencil } from "lucide-react";
import { Overlay } from "../../components/NdaUi";
import { ApiException } from "../../lib/api";
import { Matrix, WorkloadAnalytics, overCapacity, overClasses, courseLabel, type Comp, type Asg, type Unas, type Work, type RunResult, type ClassInfo } from "./AllocationParts";
import { TeachingFrame, useConfig, api, errorMessage, Notice, Loading, Stat, primary, ghost, input, card, th, td, listFaculty, type FacultyRow } from "./kit";

interface Run { id: string; semesterId: string; state: string; note: string | null; createdAt: string; committedAt: string | null; result: RunResult; params: { replaceAuto?: boolean } }
interface HistoryRow { id: string; state: string; note: string | null; createdAt: string; committedAt: string | null; createdBy: string | null; committedBy: string | null; stats: RunResult["stats"]; unassigned: number }
interface Readiness { ready: boolean; blockers: { code: string; message: string; link: string }[]; warnings: { code: string; severity?: string; message: string; link?: string }[]; counts: { components: number; requirementsSkipped: number; existingAssignmentsHonoured: number; eligibleTeachers: number }; skipped: { classCode: string; subjectCode: string; message: string }[] }
interface EligRow { facultyId: string; subjectId: string; canTheory: boolean; canPractical: boolean; active: boolean }

const STATE_TONE: Record<string, string> = { PREVIEW: "bg-amber-100 text-amber-900", COMMITTED: "bg-emerald-100 text-emerald-800", STALE: "bg-red-100 text-red-800", DISCARDED: "bg-stone-200 text-stone-700" };
const Pill: React.FC<{ s: string }> = ({ s }) => <span className={`inline-block px-2 py-0.5 rounded-full text-[11.5px] font-semibold ${STATE_TONE[s] ?? "bg-stone-100"}`}>{s}</span>;

const PAGE = 25;
const Badge: React.FC<{ tone: "gold" | "maroon" | "red" | "plain" | "green"; children: React.ReactNode; title?: string }> = ({ tone, children, title }) => <span title={title} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-semibold border ${tone === "gold" ? "bg-[#FFF4D6] border-[#C5A059] text-[#6B4A00]" : tone === "maroon" ? "bg-[#F6E9EC] border-[#7A1526]/40 text-[#7A1526]" : tone === "red" ? "bg-red-50 border-red-300 text-red-800" : tone === "green" ? "bg-emerald-50 border-emerald-300 text-emerald-800" : "bg-stone-100 border-stone-300 text-stone-700"}`}>{children}</span>;
const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => <label className="block min-w-[130px]"><span className="block text-[11px] font-semibold uppercase tracking-wide text-[#6B5B51] mb-0.5">{label}</span>{children}</label>;
const EMPTY_FILTER = { q: "", course: "", cls: "", subject: "", faculty: "", kind: "", fixed: "", assigned: "", issue: "" };

export const AllocationPage: React.FC = () => {
  const cfg = useConfig();
  const [ready, setReady] = useState<Readiness | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [faculty, setFaculty] = useState<FacultyRow[]>([]);
  const [elig, setElig] = useState<EligRow[]>([]);
  const [classes, setClasses] = useState<Map<string, ClassInfo>>(new Map());
  const [replaceAuto, setReplaceAuto] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err" | "warn"; text: string; stale?: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [page, setPage] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [ask, setAsk] = useState<null | "regen" | "discard" | "unfixed">(null);
  const [accept, setAccept] = useState(false);
  const [view, setView] = useState<"table" | "matrix">("table");
  /** null = the plan changed (or was just loaded) since the last validation; otherwise the outcome of the last Revalidate. */
  const [validated, setValidated] = useState<null | { valid: boolean; unassigned: number; problems: string[] }>(null);

  const loadReady = useCallback(async () => { if (!cfg.semesterId) return; try { setReady(await api<Readiness>(`/api/v1/teaching/allocation/readiness?semesterId=${cfg.semesterId}`)); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } }, [cfg.semesterId]);
  const loadOpenPreview = useCallback(async () => {
    if (!cfg.semesterId) return;
    try {
      const h = await api<{ items: HistoryRow[] }>(`/api/v1/teaching/allocation/runs?semesterId=${cfg.semesterId}`);
      const open = h.items.find((r) => r.state === "PREVIEW");
      setRun(open ? await api<Run>(`/api/v1/teaching/allocation/runs/${open.id}`) : null); setValidated(null);
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [cfg.semesterId]);
  useEffect(() => { setRun(null); void loadReady(); void loadOpenPreview(); }, [loadReady, loadOpenPreview]);
  useEffect(() => {
    listFaculty().then(setFaculty).catch(() => undefined);
    api<{ items: EligRow[] }>("/api/v1/teaching/eligibility").then((r) => setElig(r.items.filter((e) => e.active))).catch(() => undefined);
    Promise.all([
      api<{ items: { id: string; code: string; name: string; courseId?: string; course?: { code: string } }[] }>("/api/v1/masters/classes?pageSize=200"),
      api<{ items: { id: string; code: string; name: string; stream?: { code: string; name: string } | null }[] }>("/api/v1/masters/courses?pageSize=200").catch(() => ({ items: [] })),
    ]).then(([cl, co]) => {
      const cm = new Map(co.items.map((c) => [c.id, c]));
      setClasses(new Map(cl.items.map((c) => { const course = c.courseId ? cm.get(c.courseId) : undefined; return [c.id, { id: c.id, code: c.code, name: c.name, courseId: c.courseId ?? null, courseCode: course?.code ?? c.course?.code ?? null, courseName: course?.name ?? null, stream: course?.stream?.name ?? null }] as [string, ClassInfo]; })));
    }).catch(() => undefined);
  }, []);

  const fname = useMemo(() => new Map(faculty.map((f) => [f.id, f.fullName])), [faculty]);
  const dept = useMemo(() => new Map(faculty.map((f) => [f.id, f.departments.map((d) => d.department.code).join(", ")])), [faculty]);
  const asgBy = useMemo(() => new Map((run?.result.assignments ?? []).map((a) => [a.componentId, a])), [run]);
  const unBy = useMemo(() => new Map((run?.result.unassigned ?? []).map((u) => [u.componentId, u])), [run]);
  const workBy = useMemo(() => new Map((run?.result.workload ?? []).map((w) => [w.facultyId, w])), [run]);
  const optionsFor = (c: Comp) => elig.filter((e) => e.subjectId === c.subjectId && (c.kind === "THEORY" ? e.canTheory : e.canPractical) && fname.has(e.facultyId)).map((e) => e.facultyId);
  const hasClass = (fid: string, cg: string) => !!run && (run.result.assignments.some((a) => a.facultyId === fid && run.result.components.find((c) => c.id === a.componentId)?.classGroupId === cg) || run.result.external.some((x) => x.facultyId === fid && x.classGroupId === cg));
  const optionLabel = (c: Comp, id: string, current: string | undefined) => {
    const w = workBy.get(id);
    const bits = [fname.get(id) ?? "Instructor"]; const d = dept.get(id); if (d) bits.push(d);
    if (w) { bits.push(`${w.periods}${w.capacity !== null ? `/${w.capacity}` : ""} periods`); bits.push(`${w.classGroups}${w.maxClassGroups !== null ? `/${w.maxClassGroups}` : ""} classes`); }
    const warn: string[] = [];
    if (w && current !== id && w.capacity !== null && w.periods + c.periods > w.capacity) warn.push("exceeds maximum periods");
    if (w && current !== id && w.maxClassGroups !== null && !hasClass(id, c.classGroupId) && w.classGroups + 1 > w.maxClassGroups) warn.push("exceeds class-group limit");
    return bits.join(" · ") + (warn.length ? ` ⚠ ${warn.join(", ")}` : "");
  };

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
    setRun(r); setValidated(null); setPage(0); setMsg(r.result.unassigned.length ? { kind: "warn", text: `Preview generated: ${r.result.unassigned.length} requirement(s) could not be assigned. Nothing has been changed in the live assignments.` } : { kind: "ok", text: "Preview generated. Review it, then commit. Nothing has been changed in the live assignments yet." });
  });
  const change = (changes: { componentId: string; facultyId?: string | null; fixed?: boolean }[]) => handle("edit", async () => { setRun(await api<Run>(`/api/v1/teaching/allocation/runs/${run!.id}`, "PATCH", { changes })); setValidated(null); });
  const regenerate = () => handle("regen", async () => { const ids = [...(run?.result.unassigned ?? []).map((u) => u.componentId), ...(run?.result.assignments ?? []).filter((a) => !a.fixed).map((a) => a.componentId)]; setRun(await api<Run>(`/api/v1/teaching/allocation/runs/${run!.id}/regenerate`, "POST", { componentIds: ids })); setValidated(null); setMsg({ kind: "ok", text: "Unfixed assignments regenerated; fixed assignments were kept. Revalidate before committing." }); });
  const revalidate = () => handle("val", async () => {
    const r = await api<{ valid: boolean; problems: { message: string }[]; unassigned: number }>(`/api/v1/teaching/allocation/runs/${run!.id}/revalidate`, "POST");
    setValidated({ valid: r.valid, unassigned: r.unassigned, problems: r.problems.map((p) => p.message) });
    setMsg(r.valid ? { kind: r.unassigned ? "warn" : "ok", text: r.unassigned ? `The allocation is valid, but ${r.unassigned} requirement(s) are unassigned.` : "The allocation is valid and current." } : { kind: "err", text: r.problems.map((p) => p.message).join("; ") });
  });
  const discard = () => handle("discard", async () => { await api(`/api/v1/teaching/allocation/runs/${run!.id}/discard`, "POST"); setRun(null); setValidated(null); setMsg({ kind: "ok", text: "Preview discarded. No live assignment was changed." }); });
  const commit = () => handle("commit", async () => {
    const r = await api<{ created: number; ended: number; idempotent: boolean }>(`/api/v1/teaching/allocation/runs/${run!.id}/commit`, "POST", { acceptUnassigned: accept });
    setConfirm(false); setRun(null); setValidated(null); setMsg({ kind: "ok", text: `Allocation committed: ${r.created} assignment(s) created${r.ended ? `, ${r.ended} earlier automatic assignment(s) ended (history kept)` : ""}.` }); await loadReady();
  });

  const res = run?.result;
  const comps = res?.components ?? [];
  const clsInfo = (c: Comp): ClassInfo | undefined => classes.get(c.classGroupId);
  const issueOf = (c: Comp) => { const a = asgBy.get(c.id); if (!a) return "Unassigned"; const w = workBy.get(a.facultyId); if (overCapacity(w)) return "Instructor over maximum periods"; if (overClasses(w)) return "Instructor over class-group limit"; return ""; };
  const sorted = useMemo(() => [...comps].sort((a, b) => courseLabel(classes.get(a.classGroupId)).localeCompare(courseLabel(classes.get(b.classGroupId))) || a.classCode.localeCompare(b.classCode) || a.subjectCode.localeCompare(b.subjectCode) || a.kind.localeCompare(b.kind)), [comps, classes]);
  const rows = sorted.filter((c) => {
    const a = asgBy.get(c.id); const ci = clsInfo(c);
    if (filter.course && (ci?.courseId ?? "") !== filter.course) return false;
    if (filter.cls && c.classGroupId !== filter.cls) return false;
    if (filter.subject && c.subjectId !== filter.subject) return false;
    if (filter.faculty && a?.facultyId !== filter.faculty) return false;
    if (filter.kind && c.kind !== filter.kind) return false;
    if (filter.fixed === "fixed" && !a?.fixed) return false;
    if (filter.fixed === "unfixed" && (!a || a.fixed)) return false;
    if (filter.fixed === "edited" && !a?.edited) return false;
    if (filter.assigned === "assigned" && !a) return false;
    if (filter.assigned === "unassigned" && a) return false;
    if (filter.issue === "issues" && !issueOf(c)) return false;
    return !filter.q || `${c.classCode} ${ci?.name ?? ""} ${c.subjectCode} ${c.subjectName} ${a ? fname.get(a.facultyId) ?? "" : ""}`.toLowerCase().includes(filter.q.toLowerCase());
  });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)); const cur = Math.min(page, pages - 1);
  const pageRows = rows.slice(cur * PAGE, cur * PAGE + PAGE);
  const setF = (k: keyof typeof filter, v: string) => { setFilter({ ...filter, [k]: v }); setPage(0); };
  const fixedN = (res?.assignments ?? []).filter((a) => a.fixed).length;
  const editedN = (res?.assignments ?? []).filter((a) => a.edited).length;
  const reqPeriods = comps.reduce((s, c) => s + c.periods, 0);
  const propPeriods = (res?.assignments ?? []).reduce((s, a) => s + (comps.find((c) => c.id === a.componentId)?.periods ?? 0), 0);
  const courseOpts = [...new Map(comps.map((c) => clsInfo(c)).filter((x): x is ClassInfo => !!x?.courseId).map((x) => [x.courseId!, courseLabel(x)] as [string, string])).entries()];
  const subjOpts = [...new Map(comps.map((c) => [c.subjectId, `${c.subjectCode} ${c.subjectName}`] as [string, string])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const clsOpts = [...new Map(comps.filter((c) => !filter.course || clsInfo(c)?.courseId === filter.course).map((c) => [c.classGroupId, c.classCode] as [string, string])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const facOpts = [...new Set((res?.assignments ?? []).map((a) => a.facultyId))].map((id) => [id, fname.get(id) ?? workBy.get(id)?.name ?? "Instructor"] as const).sort((a, b) => a[1].localeCompare(b[1]));
  const changedPlan = fixedN + editedN > 0;
  const vBadge = !run ? null : validated === null ? <Badge tone="gold" title="The plan changed (or was just loaded) since the last validation">Needs revalidation</Badge> : validated.valid ? <Badge tone="green">Validated — current</Badge> : <Badge tone="red">Validation failed</Badge>;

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
              <button type="button" className={`${primary} h-11 px-5 text-[14px]`} disabled={!ready.ready || !!busy} onClick={() => (run && changedPlan ? setAsk("regen") : void generate())}><Wand2 className="w-4 h-4" />{busy === "generate" ? "Generating…" : run ? "Regenerate whole preview" : "Generate Faculty Allocation"}</button>
            </div>
          </section>

          {run && res && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-10 gap-3" aria-label="Allocation summary">
                <Stat label="Teaching requirements" value={res.stats.components} />
                <Stat label="Eligible instructors" value={ready.counts.eligibleTeachers} />
                <Stat label="Proposed assignments" value={res.stats.assigned} />
                <Stat label="Unassigned" value={res.unassigned.length} tone={res.unassigned.length ? "bad" : "good"} sub={res.unassigned.length ? "cannot commit silently" : "all assigned"} />
                <Stat label="Coverage" value={`${res.stats.coveragePct}%`} tone={res.stats.coveragePct === 100 ? "good" : "warn"} />
                <Stat label="Fixed assignments" value={fixedN} sub={`${editedN} manually changed`} />
                <Stat label="Rule problems" value={res.problems.length} tone={res.problems.length ? "bad" : "good"} />
                <Stat label="Required periods" value={reqPeriods} sub="per week" />
                <Stat label="Proposed periods" value={propPeriods} sub="per week" tone={propPeriods === reqPeriods ? "good" : "warn"} />
                <Stat label="Validation" value={validated === null ? "Re-check" : validated.valid ? "Current" : "Failed"} tone={validated === null ? "warn" : validated.valid ? "good" : "bad"} sub={validated === null ? "changed since last check" : "last revalidation"} />
              </div>
              {res.problems.length > 0 && <Notice kind="err">{res.problems.map((p) => p.message).join("; ")}</Notice>}

              <details className={`${card} px-4 py-3 text-[13px] text-[#3D2C28]`}>
                <summary className="cursor-pointer font-semibold text-[#3D0D19] inline-flex items-center gap-1.5"><Info className="w-4 h-4 text-[#7A1526]" />How manual adjustment and fixed assignments work</summary>
                <ul className="list-disc pl-5 mt-2 space-y-1">
                  <li>Choose a different <strong>eligible instructor</strong> for any row; only instructors eligible for that subject and component type are offered, with their current load shown.</li>
                  <li>A manual change is <strong>fixed automatically</strong> (<Lock className="inline w-3.5 h-3.5" /> shown). Fixed assignments are <strong>kept</strong> when you regenerate unfixed assignments; unfixed ones may be optimised again.</li>
                  <li><strong>Revalidate</strong> checks the modified plan against the rules; any edit makes the earlier validation stale.</li>
                  <li><strong>No live assignment changes until you commit.</strong> Existing manual assignments are never replaced by this process.</li>
                </ul>
              </details>

              <WorkloadAnalytics work={res.workload} />

              {res.unassigned.length > 0 && (
                <section className={`${card} p-4 border-red-200`} aria-label="Unassigned requirements"><h2 className="font-serif font-bold text-red-800 mb-2">Unassigned requirements ({res.unassigned.length}) — with reasons</h2>
                  <ul className="space-y-1 text-[13px] max-h-56 overflow-y-auto">{res.unassigned.map((u) => { const c = comps.find((x) => x.id === u.componentId)!; return <li key={u.componentId}><strong>{c.classCode} · {c.subjectCode} {c.kind.toLowerCase()} ({c.periods} periods)</strong>: {u.reasons.map((r) => r.message).join(" ")}</li>; })}</ul></section>)}

              <section className={`${card} min-w-0`} aria-label="Proposed assignments">
                <div className="p-3 border-b border-[#F0E6D8] flex flex-wrap items-end gap-x-6 gap-y-2">
                  <div><div className="text-[11px] font-bold uppercase tracking-wide text-[#6B5B51] mb-1">View</div>
                    <div className="inline-flex rounded-lg overflow-hidden border border-[#D5C6B5]" role="group" aria-label="View">
                      <button type="button" aria-pressed={view === "table"} className={`h-9 px-3 text-[13px] font-semibold inline-flex items-center gap-1.5 ${view === "table" ? "bg-[#7A1526] text-white" : "bg-white text-[#3D2C28] hover:bg-[#FCF9F5]"}`} onClick={() => setView("table")}><ListChecks className="w-4 h-4" />Assignment list</button>
                      <button type="button" aria-pressed={view === "matrix"} className={`h-9 px-3 text-[13px] font-semibold inline-flex items-center gap-1.5 border-l border-[#D5C6B5] ${view === "matrix" ? "bg-[#7A1526] text-white" : "bg-white text-[#3D2C28] hover:bg-[#FCF9F5]"}`} onClick={() => setView("matrix")}><Grid3x3 className="w-4 h-4" />Instructor × class matrix</button></div></div>
                  <div><div className="text-[11px] font-bold uppercase tracking-wide text-[#6B5B51] mb-1">Validation &amp; optimisation <span className="ml-1 normal-case">{vBadge}</span></div>
                    <div className="flex gap-2">
                      <button type="button" className={ghost} disabled={!!busy} onClick={() => void revalidate()} title="Check the modified plan against the scheduling and eligibility rules"><ShieldCheck className="w-4 h-4" />Revalidate</button>
                      <button type="button" className={ghost} disabled={!!busy} onClick={() => (changedPlan ? setAsk("unfixed") : void regenerate())} title="Keeps fixed assignments and re-optimises the rest"><RefreshCw className="w-4 h-4" />Regenerate unfixed assignments</button></div></div>
                  <div className="ml-auto"><div className="text-[11px] font-bold uppercase tracking-wide text-[#6B5B51] mb-1">Final actions</div>
                    <div className="flex gap-2">
                      <button type="button" className={`${ghost} !border-red-300 !text-red-800 hover:!bg-red-50`} disabled={!!busy} onClick={() => setAsk("discard")}><Trash2 className="w-4 h-4" />Discard preview</button>
                      <button type="button" className={primary} disabled={!!busy || res.problems.length > 0} onClick={() => { setAccept(false); setConfirm(true); }}><CheckCircle2 className="w-4 h-4" />Commit allocation</button></div></div>
                </div>
                {view === "table" ? (
                  <>
                    <div className="p-3 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-2 border-b border-[#F0E6D8] bg-[#FDFBF7]">
                      <Field label="Search"><input className={`${input} w-full`} placeholder="Class, subject or instructor" aria-label="Search assignments" value={filter.q} onChange={(e) => setF("q", e.target.value)} /></Field>
                      <Field label="Course"><select aria-label="Filter by course" className={`${input} w-full`} value={filter.course} onChange={(e) => { setFilter({ ...filter, course: e.target.value, cls: "" }); setPage(0); }}><option value="">All courses</option>{courseOpts.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></Field>
                      <Field label="Class"><select aria-label="Filter by class" className={`${input} w-full`} value={filter.cls} onChange={(e) => setF("cls", e.target.value)}><option value="">All classes</option>{clsOpts.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></Field>
                      <Field label="Subject"><select aria-label="Filter by subject" className={`${input} w-full`} value={filter.subject} onChange={(e) => setF("subject", e.target.value)}><option value="">All subjects</option>{subjOpts.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></Field>
                      <Field label="Instructor"><select aria-label="Filter by instructor" className={`${input} w-full`} value={filter.faculty} onChange={(e) => setF("faculty", e.target.value)}><option value="">All instructors</option>{facOpts.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></Field>
                      <Field label="Type"><select aria-label="Filter by type" className={`${input} w-full`} value={filter.kind} onChange={(e) => setF("kind", e.target.value)}><option value="">Theory &amp; practical</option><option value="THEORY">Theory</option><option value="PRACTICAL">Practical</option></select></Field>
                      <Field label="Fixed"><select aria-label="Filter by fixed status" className={`${input} w-full`} value={filter.fixed} onChange={(e) => setF("fixed", e.target.value)}><option value="">Fixed &amp; unfixed</option><option value="fixed">Fixed only</option><option value="unfixed">Unfixed only</option><option value="edited">Manually changed</option></select></Field>
                      <Field label="Assignment"><select aria-label="Filter by assignment" className={`${input} w-full`} value={filter.assigned} onChange={(e) => setF("assigned", e.target.value)}><option value="">Assigned &amp; unassigned</option><option value="assigned">Assigned only</option><option value="unassigned">Unassigned only</option></select></Field>
                      <Field label="Validation"><select aria-label="Filter by validation" className={`${input} w-full`} value={filter.issue} onChange={(e) => setF("issue", e.target.value)}><option value="">All rows</option><option value="issues">With issues only</option></select></Field>
                      <div className="flex items-end"><button type="button" className={ghost} onClick={() => { setFilter(EMPTY_FILTER); setPage(0); }}>Clear filters</button></div>
                    </div>
                    <div className="max-h-[62vh] overflow-auto">
                      <table className="w-full border-collapse"><thead className="sticky top-0 z-[2]"><tr><th className={th}>Class</th><th className={th}>Subject</th><th className={th}>Type</th><th className={th}>Periods / week</th><th className={th}>Assigned instructor</th><th className={th}>Fixed</th><th className={th}>Validation</th></tr></thead>
                        <tbody>{pageRows.map((c, i) => { const a = asgBy.get(c.id); const opts = optionsFor(c); const ci = clsInfo(c); const w = a ? workBy.get(a.facultyId) : undefined; const issue = issueOf(c);
                          const prev = pageRows[i - 1]; const showGroup = !prev || courseLabel(clsInfo(prev)) !== courseLabel(ci);
                          return (
                          <React.Fragment key={c.id}>
                            {showGroup && <tr><td colSpan={7} className="px-3 py-1.5 text-[12px] font-bold text-[#3D0D19] bg-[#F3E9D6] border-b border-[#E8DDCE]">{courseLabel(ci)}</td></tr>}
                            <tr className={!a ? "bg-red-50" : a.edited ? "bg-[#FFF8E6]" : a.fixed ? "bg-[#FBF5F6]" : ""}>
                              <td className={`${td} whitespace-nowrap`}><div className="font-semibold">{c.classCode}</div>{ci && ci.name !== c.classCode && <div className="text-[11.5px] text-[#8C7A6B]">{ci.name}</div>}</td>
                              <td className={td}><span className="font-mono text-[12px]">{c.subjectCode}</span> {c.subjectName}</td>
                              <td className={td}><Badge tone={c.kind === "THEORY" ? "plain" : "maroon"}>{c.kind === "THEORY" ? "Theory" : "Practical"}</Badge></td>
                              <td className={`${td} tabular-nums`}>{c.periods}</td>
                              <td className={td}>
                                <select aria-label={`Instructor for ${c.classCode} ${c.subjectCode} ${c.kind.toLowerCase()}`} className={`${input} w-full min-w-[260px] max-w-[420px]`} value={a?.facultyId ?? ""} disabled={!!busy} onChange={(e) => void change([{ componentId: c.id, facultyId: e.target.value || null }])}>
                                  <option value="">— unassigned —</option>{(a && !opts.includes(a.facultyId) ? [a.facultyId, ...opts] : opts).map((id) => <option key={id} value={id}>{optionLabel(c, id, a?.facultyId)}</option>)}</select>
                                {w && <div className={`text-[11.5px] mt-0.5 ${issue ? "text-red-700" : "text-[#8C7A6B]"}`}>{w.periods}{w.capacity !== null ? ` / ${w.capacity}` : ""} periods{w.capacity !== null ? ` (${Math.max(0, w.capacity - w.periods)} free)` : ""} · {w.classGroups}{w.maxClassGroups !== null ? ` / ${w.maxClassGroups}` : ""} classes</div>}
                                {opts.length === 0 && <div className="text-[11.5px] text-red-700 mt-0.5">No eligible instructor is configured for this subject/type.</div>}</td>
                              <td className={td}><label className="inline-flex items-center gap-1.5 text-[12px]"><input type="checkbox" aria-label={`Fix assignment ${c.classCode} ${c.subjectCode} ${c.kind.toLowerCase()}`} disabled={!a || !!busy} checked={!!a?.fixed} onChange={(e) => void change([{ componentId: c.id, fixed: e.target.checked }])} />{a?.fixed ? <Lock className="w-3.5 h-3.5 text-[#7A1526]" /> : <Unlock className="w-3.5 h-3.5 text-[#8C7A6B]" />}</label></td>
                              <td className={td}>{!a ? <span title={unBy.get(c.id)?.reasons.map((r) => r.message).join(" ")}><Badge tone="red">Unassigned</Badge></span> : issue ? <Badge tone="red" title={issue}>{issue}</Badge> : a.edited ? <Badge tone="gold" title="Changed manually in this preview"><Pencil className="w-3 h-3" />Manually changed</Badge> : a.fixed ? <Badge tone="maroon"><Lock className="w-3 h-3" />Fixed</Badge> : <Badge tone="plain">Proposed</Badge>}</td>
                            </tr></React.Fragment>); })}
                          {rows.length === 0 && <tr><td className={td} colSpan={7}>Nothing matches the filters.</td></tr>}</tbody></table>
                    </div>
                    <div className="p-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#6B5B51] border-t border-[#F0E6D8]">
                      <span>Showing {rows.length === 0 ? 0 : cur * PAGE + 1}–{Math.min(rows.length, cur * PAGE + PAGE)} of {rows.length} ({comps.length} component(s) in the plan)</span>
                      <span className="inline-flex items-center gap-2"><button type="button" className={ghost} disabled={cur === 0} onClick={() => setPage(cur - 1)}>Previous</button>Page {cur + 1} of {pages}<button type="button" className={ghost} disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next</button></span>
                    </div>
                  </>
                ) : <Matrix res={res} fname={fname} classes={classes} dept={dept} />}
              </section>
            </>
          )}
          {!run && ready.ready && <Notice kind="info">No preview is open for this semester. Press <strong>Generate Faculty Allocation</strong> to create one. Existing manual assignments are kept and counted against each instructor's capacity.</Notice>}
        </>
      )}

      {ask && run && res && (
        <Overlay title={ask === "discard" ? "Discard this preview?" : ask === "regen" ? "Regenerate the whole preview?" : "Regenerate unfixed assignments?"} subtitle="No live assignment is changed by this action" onClose={() => setAsk(null)}>
          <div className="space-y-3 text-[13px]">
            {ask === "regen" && <p>This discards the current preview — including <strong>{fixedN} fixed</strong> and <strong>{editedN} manually changed</strong> assignment(s) — and builds a new proposal from scratch under the allocation rules. Fixed assignments are <strong>not</strong> carried over.</p>}
            {ask === "unfixed" && <p>Fixed assignments ({fixedN}) are kept. Every unfixed and unassigned requirement is re-optimised, so unfixed proposals may change. Revalidate afterwards.</p>}
            {ask === "discard" && <p>The preview{changedPlan ? ` (with ${fixedN} fixed and ${editedN} manually changed assignment(s))` : ""} will be discarded and cannot be recovered. The live assignments are untouched.</p>}
            <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={() => setAsk(null)}>Cancel</button>
              <button type="button" className={ask === "discard" ? `${primary} !bg-red-700 hover:!bg-red-800` : primary} onClick={() => { const a = ask; setAsk(null); void (a === "discard" ? discard() : a === "regen" ? generate() : regenerate()); }}>{ask === "discard" ? "Discard preview" : ask === "regen" ? "Regenerate whole preview" : "Regenerate unfixed"}</button></div>
          </div>
        </Overlay>)}

      {confirm && run && res && (() => {
        const used = res.workload.filter((w) => w.periods > 0); const utils = used.filter((w) => w.capacity).map((w) => (w.periods / w.capacity!) * 100);
        const instr = new Set(res.assignments.map((a) => a.facultyId)).size;
        const facts: [string, string][] = [["Academic year", cfg.semester?.academicYear.label ?? "—"], ["Semester", cfg.semester?.label ?? "—"], ["Proposed assignments", String(res.stats.assigned)], ["Instructors involved", String(instr)], ["Fixed assignments", String(fixedN)], ["Unassigned requirements", String(res.unassigned.length)], ["Validation", validated === null ? "Not re-checked since last change" : validated.valid ? "Valid" : "Failed"], ["Workload", utils.length ? `mean ${(utils.reduce((a, b) => a + b, 0) / utils.length).toFixed(0)}%, highest ${Math.max(...utils).toFixed(0)}% utilisation` : "no maximum configured"]];
        return (
        <Overlay title="Commit faculty allocation" subtitle="This creates live subject assignments for the selected term" onClose={() => setConfirm(false)}>
          <div className="space-y-3 text-[13px]">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-[#6B5B51]">{k}</dt><dd className="font-semibold text-right">{v}</dd></div>)}</dl>
            <p>{run.params.replaceAuto ? "Earlier automatic assignments that this preview re-allocated will be ended and kept in history." : "Earlier automatic assignments are not replaced."} <strong>Existing manual assignments are never replaced</strong>{ready?.counts.existingAssignmentsHonoured ? ` (${ready.counts.existingAssignmentsHonoured} are kept and counted against capacity)` : ""}.</p>
            <p className="text-[#6B5B51]">Assignments give the instructor marks-entry scope for exactly these class/subject pairs, and nothing else. The server re-checks that the preview is current before committing.</p>
            {validated === null && <Notice kind="warn">The plan has changed since it was last validated. <button type="button" className="underline font-semibold" onClick={() => void revalidate()}>Revalidate now</button></Notice>}
            {res.unassigned.length > 0 && <Notice kind="warn"><label className="flex items-start gap-2"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} /><span><strong>{res.unassigned.length} requirement(s) remain unassigned.</strong> I understand this is a partial allocation and they will stay without an instructor.</span></label></Notice>}
            <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={() => setConfirm(false)}>Cancel</button><button type="button" className={primary} disabled={!!busy || (res.unassigned.length > 0 && !accept)} onClick={() => void commit()}>{busy === "commit" ? "Committing…" : "Commit allocation"}</button></div>
          </div>
        </Overlay>); })()}
    </TeachingFrame>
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
