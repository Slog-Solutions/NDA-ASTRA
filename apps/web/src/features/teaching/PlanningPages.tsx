import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Overlay } from "../../components/NdaUi";
import { ApiException } from "../../lib/api";
import { TeachingFrame, useConfig, api, errorMessage, Notice, Loading, Stat, btn, primary, ghost, input, card, th, td, listFaculty, listSubjects, roomTypes, type FacultyRow, type SubjectRow } from "./kit";

const dep = (f: FacultyRow) => f.departments.map((d) => d.department.code).join(", ") || "—";

/* ───────────────────────── Eligibility ───────────────────────── */
interface Elig { subjectId: string; canTheory: boolean; canPractical: boolean; preference: number; active: boolean }

export const EligibilityPage: React.FC = () => {
  const cfg = useConfig();
  const [faculty, setFaculty] = useState<FacultyRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [fid, setFid] = useState("");
  const [fq, setFq] = useState("");
  const [sq, setSq] = useState("");
  const [rows, setRows] = useState<Map<string, Elig>>(new Map());
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => { Promise.all([listFaculty(), listSubjects()]).then(([f, s]) => { setFaculty(f); setSubjects(s); if (f[0]) setFid(f[0].id); setLoaded(true); }).catch((e) => { setMsg({ kind: "err", text: errorMessage(e) }); setLoaded(true); }); }, []);
  const load = useCallback(async () => {
    if (!fid) return;
    try { const r = await api<{ items: Elig[] }>(`/api/v1/teaching/eligibility?facultyId=${fid}`); setRows(new Map(r.items.map((e) => [e.subjectId, e]))); setDirty(false); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [fid]);
  useEffect(() => { void load(); }, [load]);

  const f = faculty.find((x) => x.id === fid);
  const shown = useMemo(() => subjects.filter((s) => !sq || `${s.code} ${s.name}`.toLowerCase().includes(sq.toLowerCase())), [subjects, sq]);
  const set = (subjectId: string, patch: Partial<Elig>) => { setRows((m) => { const n = new Map(m); const cur = n.get(subjectId) ?? { subjectId, canTheory: false, canPractical: false, preference: 0, active: true }; n.set(subjectId, { ...cur, ...patch }); return n; }); setDirty(true); };
  const bulk = (patch: Partial<Elig>) => { for (const s of shown) set(s.id, patch); };
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const items = [...rows.values()].filter((e) => e.canTheory || e.canPractical).map((e) => ({ ...e, active: true }));
      await api(`/api/v1/teaching/eligibility/${fid}`, "PUT", { items, mode: "replace" });
      setMsg({ kind: "ok", text: `Saved ${items.length} eligible subject(s) for ${f?.fullName}` }); await load();
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } finally { setBusy(false); }
  };
  const count = [...rows.values()].filter((e) => e.active && (e.canTheory || e.canPractical)).length;

  return (
    <TeachingFrame module="planning" crumb="Eligibility" title="Faculty Eligibility" subtitle="Which subjects each instructor may teach — theory, practical or both">
      {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
      {!loaded ? <Loading /> : faculty.length === 0 ? <Notice kind="warn">No active faculty records exist. Add faculty in the <Link className="underline" to="/faculty">Faculty Registry</Link> first.</Notice> : (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
          <section className={`${card} p-3 flex flex-col gap-2`} aria-label="Faculty list">
            <input className={`${input} w-full`} placeholder="Search faculty" aria-label="Search faculty" value={fq} onChange={(e) => setFq(e.target.value)} />
            <ul className="max-h-[560px] overflow-y-auto divide-y divide-[#F0E6D8]">
              {faculty.filter((x) => !fq || x.fullName.toLowerCase().includes(fq.toLowerCase())).map((x) => (
                <li key={x.id}><button type="button" onClick={() => { if (dirty && !window.confirm("Discard unsaved changes?")) return; setFid(x.id); }} aria-current={x.id === fid} className={`w-full text-left px-2 py-2 rounded-md text-[13px] ${x.id === fid ? "bg-[#FAF6EE] font-bold text-[#7A1526]" : "hover:bg-[#FCF9F5]"}`}>{x.fullName}<span className="block text-[11.5px] font-normal text-[#8C7A6B]">{x.rank ?? "—"} · {dep(x)}</span></button></li>
              ))}
            </ul>
          </section>
          <section className={`${card} p-4 flex flex-col gap-3`} aria-label="Eligible subjects">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-serif font-bold text-lg text-[#3D0D19]">{f?.fullName}</h2><p className="text-[12.5px] text-[#6B5B51]">{f?.rank ?? "—"} · Department {dep(f ?? ({ departments: [] } as unknown as FacultyRow))} · Specialization: {f?.specialization ?? "not recorded"}</p></div>
              <div className="flex gap-2"><span className="self-center text-[13px] text-[#6B5B51]">{count} eligible subject(s)</span><button type="button" className={primary} disabled={!dirty || busy} onClick={() => void save()}>{busy ? "Saving…" : "Save eligibility"}</button></div>
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <input className={`${input} w-64`} placeholder="Search subjects" aria-label="Search subjects" value={sq} onChange={(e) => setSq(e.target.value)} />
              <button type="button" className={ghost} onClick={() => bulk({ canTheory: true })}>Theory for all shown</button>
              <button type="button" className={ghost} onClick={() => bulk({ canTheory: true, canPractical: true })}>Theory + practical for all shown</button>
              <button type="button" className={ghost} onClick={() => bulk({ canTheory: false, canPractical: false })}>Clear shown</button>
            </div>
            <div className="overflow-x-auto"><table className="w-full border-collapse"><thead><tr><th className={th}>Code</th><th className={th}>Subject</th><th className={th}>Theory</th><th className={th}>Practical</th><th className={th}>Preference</th></tr></thead>
              <tbody>{shown.map((s) => { const e = rows.get(s.id); return (
                <tr key={s.id} className={e && (e.canTheory || e.canPractical) ? "bg-[#FFFBF0]" : ""}>
                  <td className={`${td} font-mono`}>{s.code}</td><td className={td}>{s.name}</td>
                  <td className={td}><input type="checkbox" aria-label={`${s.code} theory`} checked={!!e?.canTheory} onChange={(ev) => set(s.id, { canTheory: ev.target.checked })} /></td>
                  <td className={td}><input type="checkbox" aria-label={`${s.code} practical`} checked={!!e?.canPractical} onChange={(ev) => set(s.id, { canPractical: ev.target.checked })} /></td>
                  <td className={td}><select aria-label={`${s.code} preference`} className={`${input} w-24`} value={e?.preference ?? 0} disabled={!e || (!e.canTheory && !e.canPractical)} onChange={(ev) => set(s.id, { preference: Number(ev.target.value) })}>{[-2, -1, 0, 1, 2, 3].map((n) => <option key={n} value={n}>{n === 0 ? "Normal" : n > 0 ? `Preferred +${n}` : `Less ${n}`}</option>)}</select></td>
                </tr>); })}
                {shown.length === 0 && <tr><td className={td} colSpan={5}>{subjects.length === 0 ? <>No subjects exist yet. Create them under Academic Master → Subjects.</> : "No subject matches the search."}</td></tr>}
              </tbody></table></div>
          </section>
        </div>
      )}
      <span className="hidden">{cfg.semesterId}</span>
    </TeachingFrame>
  );
};

/* ───────────────────────── Workload ───────────────────────── */
interface WRow { faculty: FacultyRow; profile: { maxClassGroups: number | null; maxDailyPeriods: number | null; maxWeeklyPeriods: number | null; targetWeeklyPeriods: number | null; otherResponsibilityPeriods: number; notes: string | null } | null; eligibleSubjects: number; assignedClasses: number; assignedPeriods: number; otherPeriods: number; maxWeeklyPeriods: number | null; remainingCapacity: number | null; utilisationPct: number | null; unavailableEntries: number; assignmentsWithoutRequirement: number }

export const WorkloadPage: React.FC = () => {
  const cfg = useConfig();
  const [rows, setRows] = useState<WRow[] | null>(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<WRow | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const load = useCallback(async () => { if (!cfg.semesterId) return; try { setRows((await api<{ items: WRow[] }>(`/api/v1/teaching/workload?semesterId=${cfg.semesterId}`)).items); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } }, [cfg.semesterId]);
  useEffect(() => { void load(); }, [load]);
  const shown = (rows ?? []).filter((r) => !q || r.faculty.fullName.toLowerCase().includes(q.toLowerCase()));
  const maxBar = Math.max(1, ...(rows ?? []).map((r) => Math.max(r.maxWeeklyPeriods ?? 0, r.assignedPeriods + r.otherPeriods)));
  const tot = (rows ?? []).reduce((a, r) => ({ assigned: a.assigned + r.assignedPeriods, cap: a.cap + (r.maxWeeklyPeriods ?? 0), configured: a.configured + (r.maxWeeklyPeriods !== null ? 1 : 0) }), { assigned: 0, cap: 0, configured: 0 });

  return (
    <TeachingFrame module="planning" crumb="Workload" title="Faculty Workload" subtitle="Teaching capacity, assigned classes and weekly periods per instructor" semesters={cfg.config ? { list: cfg.config.semesters, value: cfg.semesterId, onChange: cfg.setSemesterId } : null}>
      {(msg || cfg.error) && <Notice kind={msg?.kind ?? "err"} onClose={() => setMsg(null)}>{msg?.text ?? cfg.error}</Notice>}
      {!rows ? <Loading /> : (
        <>
          <div className="flex flex-wrap gap-3">
            <Stat label="Active faculty" value={rows.length} />
            <Stat label="With weekly limit set" value={`${tot.configured}/${rows.length}`} tone={tot.configured === rows.length ? "good" : "warn"} />
            <Stat label="Assigned periods / week" value={tot.assigned} />
            <Stat label="Total weekly capacity" value={tot.configured ? tot.cap : "—"} sub={tot.configured ? "only faculty with a limit" : "no limits configured"} />
          </div>
          <section className={`${card} p-4`} aria-label="Workload chart">
            <h2 className="font-serif font-bold text-[#3D0D19] mb-2">Weekly periods: assigned vs maximum</h2>
            {rows.length === 0 ? <p className="text-sm text-[#6B5B51]">No faculty.</p> : (
              <div className="space-y-1.5" role="img" aria-label="Bar chart of assigned weekly periods against each faculty member's maximum">
                {shown.map((r) => { const used = r.assignedPeriods + r.otherPeriods; const over = r.maxWeeklyPeriods !== null && used > r.maxWeeklyPeriods; return (
                  <div key={r.faculty.id} className="grid grid-cols-[180px_1fr_90px] items-center gap-2 text-[12.5px]">
                    <span className="truncate" title={r.faculty.fullName}>{r.faculty.fullName}</span>
                    <div className="relative h-4 bg-[#F3EDE3] rounded">
                      {r.maxWeeklyPeriods !== null && <div className="absolute inset-y-0 left-0 border-r-2 border-[#C5A059] bg-[#EADFC8] rounded-l" style={{ width: `${(r.maxWeeklyPeriods / maxBar) * 100}%` }} title={`Maximum ${r.maxWeeklyPeriods}`} />}
                      <div className={`absolute inset-y-0 left-0 rounded ${over ? "bg-red-600" : "bg-[#7A1526]"}`} style={{ width: `${(used / maxBar) * 100}%` }} title={`${used} periods`} />
                    </div>
                    <span className="text-right tabular-nums">{used}{r.maxWeeklyPeriods !== null ? ` / ${r.maxWeeklyPeriods}` : ""}</span>
                  </div>); })}
                <p className="text-[11.5px] text-[#8C7A6B] pt-1">Dark bar = assigned (+ other responsibilities); pale bar = weekly maximum. Faculty without a maximum show only assigned periods.</p>
              </div>)}
          </section>
          <section className={`${card} overflow-x-auto`}>
            <div className="p-3"><input className={`${input} w-64`} placeholder="Search faculty" aria-label="Search faculty" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <table className="w-full border-collapse"><thead><tr><th className={th}>Faculty</th><th className={th}>Department</th><th className={th}>Eligible subjects</th><th className={th}>Assigned classes</th><th className={th}>Max class groups</th><th className={th}>Assigned periods</th><th className={th}>Max weekly</th><th className={th}>Available</th><th className={th}>Utilisation</th><th className={th}>Availability</th><th className={th}></th></tr></thead>
              <tbody>{shown.map((r) => (
                <tr key={r.faculty.id}>
                  <td className={`${td} font-semibold`}>{r.faculty.fullName}</td><td className={td}>{dep(r.faculty)}</td><td className={td}>{r.eligibleSubjects}</td><td className={td}>{r.assignedClasses}</td>
                  <td className={td}>{r.profile?.maxClassGroups ?? "—"}</td><td className={td}>{r.assignedPeriods}{r.assignmentsWithoutRequirement ? <span title="Assignments whose weekly hours are not configured" className="text-amber-700"> (+{r.assignmentsWithoutRequirement} unconfigured)</span> : null}</td>
                  <td className={td}>{r.maxWeeklyPeriods ?? <span className="italic text-[#8C7A6B]">not set</span>}</td><td className={td}>{r.remainingCapacity ?? "—"}</td>
                  <td className={td}>{r.utilisationPct === null ? "—" : <span className={r.utilisationPct > 100 ? "text-red-700 font-bold" : ""}>{r.utilisationPct.toFixed(0)}%</span>}</td>
                  <td className={td}>{r.unavailableEntries ? <Link className="underline text-[#7A1526]" to="/teaching/availability">{r.unavailableEntries} block(s)</Link> : "Fully available"}</td>
                  <td className={td}><button type="button" className={ghost} onClick={() => setEdit(r)} aria-label={`Edit workload limits for ${r.faculty.fullName}`}>Edit limits</button></td>
                </tr>))}
                {shown.length === 0 && <tr><td className={td} colSpan={11}>No faculty to show.</td></tr>}
              </tbody></table>
          </section>
        </>
      )}
      {edit && <WorkloadDialog row={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); setMsg({ kind: "ok", text: "Workload limits saved" }); void load(); }} />}
    </TeachingFrame>
  );
};

const WorkloadDialog: React.FC<{ row: WRow; onClose: () => void; onSaved: () => void }> = ({ row, onClose, onSaved }) => {
  const p = row.profile;
  const [v, setV] = useState({ maxClassGroups: p?.maxClassGroups?.toString() ?? "", maxDailyPeriods: p?.maxDailyPeriods?.toString() ?? "", maxWeeklyPeriods: p?.maxWeeklyPeriods?.toString() ?? "", targetWeeklyPeriods: p?.targetWeeklyPeriods?.toString() ?? "", otherResponsibilityPeriods: String(p?.otherResponsibilityPeriods ?? 0), notes: p?.notes ?? "" });
  const [err, setErr] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const n = (s: string) => (s.trim() === "" ? null : Number(s));
  const save = async () => {
    setErr(null); setFe({});
    try { await api(`/api/v1/teaching/workload/${row.faculty.id}`, "PUT", { maxClassGroups: n(v.maxClassGroups), maxDailyPeriods: n(v.maxDailyPeriods), maxWeeklyPeriods: n(v.maxWeeklyPeriods), targetWeeklyPeriods: n(v.targetWeeklyPeriods), otherResponsibilityPeriods: Number(v.otherResponsibilityPeriods || 0), notes: v.notes || null }); onSaved(); }
    catch (e) { if (e instanceof ApiException && Array.isArray(e.details)) { const m: Record<string, string> = {}; for (const d of e.details as { field?: string; path?: string; message: string }[]) m[d.field ?? d.path ?? "_"] = d.message; setFe(m); } setErr(errorMessage(e)); }
  };
  const fld = (k: keyof typeof v, label: string, hint: string) => (
    <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">{label}</span>
      <input className={`${input} w-full`} inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/[^0-9]/g, "") })} aria-invalid={!!fe[k]} />
      <span className="block text-[11px] mt-1 text-[#8C7A6B]">{fe[k] ? <span role="alert" className="text-red-700">{fe[k]}</span> : hint}</span></label>);
  return (
    <Overlay title={`Workload limits — ${row.faculty.fullName}`} subtitle="Leave a limit blank for no limit. Class groups and periods are separate limits." onClose={onClose}>
      <div className="space-y-3">
        {err && <Notice kind="err">{err}</Notice>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {fld("maxWeeklyPeriods", "Maximum weekly periods", "Hard cap on periods taught per week")}
          {fld("targetWeeklyPeriods", "Target weekly periods", "The allocation engine balances toward this")}
          {fld("maxDailyPeriods", "Maximum daily periods", "Enforced by the timetable generator")}
          {fld("maxClassGroups", "Maximum distinct class groups", "Different from periods: 20 classes ≠ 20 periods")}
          {fld("otherResponsibilityPeriods", "Other responsibilities (periods/week)", "Reduces teaching capacity")}
        </div>
        <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Notes</span><input className={`${input} w-full`} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></label>
        <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={onClose}>Cancel</button><button type="button" className={primary} onClick={() => void save()}>Save limits</button></div>
      </div>
    </Overlay>
  );
};

/* ───────────────────────── Availability ───────────────────────── */
interface Un { dayOfWeek: number | null; periodNo: number | null; fromDate: string | null; toDate: string | null; reason: string | null }
export const AvailabilityPage: React.FC = () => {
  const cfg = useConfig();
  const [faculty, setFaculty] = useState<FacultyRow[]>([]);
  const [fid, setFid] = useState("");
  const [info, setInfo] = useState<{ workingDays: number[] | null; periods: { number: number; label: string; startTime: string; endTime: string; isBreak: boolean }[] } | null>(null);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [dated, setDated] = useState<Un[]>([]);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [problems, setProblems] = useState<{ index: number; message: string }[]>([]);
  useEffect(() => { listFaculty().then((f) => { setFaculty(f); if (f[0]) setFid(f[0].id); }).catch((e) => setMsg({ kind: "err", text: errorMessage(e) })); }, []);
  const load = useCallback(async () => {
    if (!fid) return;
    try {
      const r = await api<{ workingDays: number[] | null; periods: NonNullable<typeof info>["periods"]; items: (Un & { fromDate: string | null; toDate: string | null })[] }>(`/api/v1/teaching/availability/${fid}${cfg.semesterId ? `?semesterId=${cfg.semesterId}` : ""}`);
      setInfo({ workingDays: r.workingDays, periods: r.periods });
      const b = new Set<string>(); const d: Un[] = [];
      const teaching = r.periods.filter((p) => !p.isBreak).map((p) => p.number);
      for (const u of r.items) {
        if (u.fromDate || u.toDate) { d.push({ ...u, fromDate: u.fromDate?.slice(0, 10) ?? null, toDate: u.toDate?.slice(0, 10) ?? null }); continue; }
        for (const day of u.dayOfWeek ? [u.dayOfWeek] : r.workingDays ?? []) for (const p of u.periodNo ? [u.periodNo] : teaching) b.add(`${day}|${p}`);
      }
      setBlocked(b); setDated(d); setDirty(false); setProblems([]);
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [fid, cfg.semesterId]);
  useEffect(() => { void load(); }, [load]);

  const days = info?.workingDays ?? [];
  const teaching = (info?.periods ?? []).filter((p) => !p.isBreak);
  const toggle = (d: number, p: number) => { setBlocked((s) => { const n = new Set(s); const k = `${d}|${p}`; if (n.has(k)) n.delete(k); else n.add(k); return n; }); setDirty(true); };
  const toggleDay = (d: number) => { const all = teaching.every((p) => blocked.has(`${d}|${p.number}`)); setBlocked((s) => { const n = new Set(s); for (const p of teaching) { if (all) n.delete(`${d}|${p.number}`); else n.add(`${d}|${p.number}`); } return n; }); setDirty(true); };
  const save = async () => {
    setMsg(null); setProblems([]);
    // compress: a fully blocked day becomes one "day" entry; the rest are single periods
    const items: Un[] = [];
    for (const d of days) { const all = teaching.length > 0 && teaching.every((p) => blocked.has(`${d}|${p.number}`)); if (all) items.push({ dayOfWeek: d, periodNo: null, fromDate: null, toDate: null, reason: null }); else for (const p of teaching) if (blocked.has(`${d}|${p.number}`)) items.push({ dayOfWeek: d, periodNo: p.number, fromDate: null, toDate: null, reason: null }); }
    try { await api(`/api/v1/teaching/availability/${fid}`, "PUT", { items: [...items, ...dated] }); setMsg({ kind: "ok", text: "Availability saved" }); await load(); }
    catch (e) { if (e instanceof ApiException && Array.isArray(e.details)) setProblems(e.details as never); setMsg({ kind: "err", text: errorMessage(e) }); }
  };
  const f = faculty.find((x) => x.id === fid);
  const dayNames = cfg.config?.dayNames ?? [];

  return (
    <TeachingFrame module="planning" crumb="Availability" title="Faculty Availability" subtitle="Recurring unavailable periods and dated absences used by allocation and the timetable" semesters={cfg.config ? { list: cfg.config.semesters, value: cfg.semesterId, onChange: cfg.setSemesterId } : null}
      actions={<><button type="button" className={ghost} disabled={!dirty} onClick={() => void load()}>Discard changes</button><button type="button" className={primary} disabled={!dirty && problems.length === 0} onClick={() => void save()}>Save availability</button></>}>
      {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}{problems.length > 0 && <ul className="list-disc ml-5 mt-1">{problems.map((p, i) => <li key={i}>{p.message}</li>)}</ul>}</Notice>}
      <label className="block max-w-sm"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Faculty member</span>
        <select aria-label="Faculty member" className={`${input} w-full`} value={fid} onChange={(e) => { if (dirty && !window.confirm("Discard unsaved changes?")) return; setFid(e.target.value); }}>{faculty.map((x) => <option key={x.id} value={x.id}>{x.fullName}</option>)}</select></label>
      {!info ? <Loading /> : days.length === 0 || teaching.length === 0 ? (
        <Notice kind="warn">The working days and teaching periods must be configured first: <Link className="underline" to="/timetable/calendar">Academic Calendar</Link> · <Link className="underline" to="/timetable/periods">Teaching Periods</Link>.</Notice>
      ) : (
        <section className={`${card} p-4 overflow-x-auto`} aria-label={`Availability grid for ${f?.fullName ?? ""}`}>
          <p className="text-[12.5px] text-[#6B5B51] mb-2">Click a cell to mark that period <strong>unavailable</strong> (red). Click a day heading to block or free the whole day.</p>
          <table className="border-collapse"><thead><tr><th className={th}>Period</th>{days.map((d) => <th key={d} className={th}><button type="button" className="font-bold underline-offset-2 hover:underline" onClick={() => toggleDay(d)}>{dayNames[d]}</button></th>)}</tr></thead>
            <tbody>{(info.periods).map((p) => (
              <tr key={p.number}><th scope="row" className={`${td} bg-[#FAF6EE] text-left whitespace-nowrap`}>{p.label}<span className="block text-[11px] text-[#8C7A6B]">{p.startTime}–{p.endTime}</span></th>
                {days.map((d) => p.isBreak ? <td key={d} className={`${td} bg-stone-100 text-center text-[11px] text-stone-500`}>Break</td> : (
                  <td key={d} className={`${td} p-0`}><button type="button" aria-pressed={blocked.has(`${d}|${p.number}`)} aria-label={`${dayNames[d]} ${p.label}: ${blocked.has(`${d}|${p.number}`) ? "unavailable" : "available"}`} onClick={() => toggle(d, p.number)} className={`w-full h-10 min-w-[84px] text-[11.5px] font-semibold ${blocked.has(`${d}|${p.number}`) ? "bg-red-100 text-red-800 hover:bg-red-200" : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"}`}>{blocked.has(`${d}|${p.number}`) ? "Unavailable" : "Available"}</button></td>))}
              </tr>))}</tbody></table>
        </section>
      )}
      <section className={`${card} p-4`} aria-label="Dated absences">
        <div className="flex items-center justify-between mb-2"><h2 className="font-serif font-bold text-[#3D0D19]">Dated absences (leave, courses)</h2><button type="button" className={ghost} onClick={() => { setDated([...dated, { dayOfWeek: null, periodNo: null, fromDate: "", toDate: "", reason: "" }]); setDirty(true); }}>Add absence</button></div>
        {dated.length === 0 ? <p className="text-sm text-[#6B5B51]">No dated absences.</p> : (
          <table className="w-full border-collapse"><thead><tr><th className={th}>From</th><th className={th}>To</th><th className={th}>Reason</th><th className={th}></th></tr></thead><tbody>
            {dated.map((d, i) => (<tr key={i}>
              <td className={td}><input type="date" aria-label="From date" className={input} value={d.fromDate ?? ""} onChange={(e) => { const n = [...dated]; n[i] = { ...d, fromDate: e.target.value }; setDated(n); setDirty(true); }} /></td>
              <td className={td}><input type="date" aria-label="To date" className={input} value={d.toDate ?? ""} onChange={(e) => { const n = [...dated]; n[i] = { ...d, toDate: e.target.value }; setDated(n); setDirty(true); }} /></td>
              <td className={td}><input aria-label="Reason" className={`${input} w-full`} value={d.reason ?? ""} onChange={(e) => { const n = [...dated]; n[i] = { ...d, reason: e.target.value }; setDated(n); setDirty(true); }} /></td>
              <td className={td}><button type="button" className={ghost} onClick={() => { setDated(dated.filter((_, k) => k !== i)); setDirty(true); }}>Remove</button></td></tr>))}
          </tbody></table>)}
      </section>
    </TeachingFrame>
  );
};

/* ───────────────────────── Teaching requirements ───────────────────────── */
interface Req { id: string; classGroupId: string; subjectId: string; theorySessions: number; practicalSessions: number; theoryPeriods: number; practicalPeriods: number; roomType: string; practicalRoomType: string; classSize: number | null; mandatory: boolean }
interface ReqData { classes: { id: string; code: string; name: string; cadets: number }[]; subjects: { id: string; code: string; name: string; credits: number | null }[]; candidates: { classGroupId: string; subjectId: string }[]; requirements: Req[]; streamsWithoutCurriculum: string[]; note: string }
interface Issue { code: string; severity: "ERROR" | "WARNING"; message: string; link?: string }

export const RequirementsPage: React.FC = () => {
  const cfg = useConfig();
  const [data, setData] = useState<ReqData | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [selC, setSelC] = useState<Set<string>>(new Set());
  const [selS, setSelS] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ theorySessions: "3", theoryPeriods: "1", practicalSessions: "0", practicalPeriods: "2", roomType: "CLASSROOM", practicalRoomType: "LABORATORY", classSize: "" });
  const [msg, setMsg] = useState<{ kind: "ok" | "err" | "warn"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!cfg.semesterId) return;
    try {
      const [d, v] = await Promise.all([api<ReqData>(`/api/v1/teaching/requirements?semesterId=${cfg.semesterId}`), api<{ issues: Issue[] }>(`/api/v1/teaching/requirements/validate?semesterId=${cfg.semesterId}`)]);
      setData(d); setIssues(v.issues);
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [cfg.semesterId]);
  useEffect(() => { setSelC(new Set()); setSelS(new Set()); void load(); }, [load]);

  const byKey = useMemo(() => new Map((data?.requirements ?? []).map((r) => [`${r.classGroupId}|${r.subjectId}`, r])), [data]);
  const cand = useMemo(() => new Set((data?.candidates ?? []).map((c) => `${c.classGroupId}|${c.subjectId}`)), [data]);
  const classes = (data?.classes ?? []).filter((c) => !q || `${c.code} ${c.name}`.toLowerCase().includes(q.toLowerCase()));
  const toggle = (s: Set<string>, id: string, set: (x: Set<string>) => void) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); set(n); };
  const configured = (data?.requirements ?? []).filter((r) => r.theorySessions + r.practicalSessions > 0).length;
  const apply = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ created: number; updated: number; refused: { reason: string }[] }>("/api/v1/teaching/requirements/bulk", "PUT", { semesterId: cfg.semesterId, classGroupIds: [...selC], subjectIds: [...selS], values: { theorySessions: Number(form.theorySessions), theoryPeriods: Number(form.theoryPeriods), practicalSessions: Number(form.practicalSessions), practicalPeriods: Number(form.practicalPeriods), roomType: form.roomType, practicalRoomType: form.practicalRoomType, ...(form.classSize ? { classSize: Number(form.classSize) } : {}) } });
      setMsg({ kind: r.refused.length ? "warn" : "ok", text: `${r.created} created, ${r.updated} updated${r.refused.length ? `; ${r.refused.length} refused (${r.refused[0]!.reason})` : ""}` }); await load();
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } finally { setBusy(false); }
  };
  const num = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value.replace(/[^0-9]/g, "") });
  const canApply = selC.size > 0 && selS.size > 0 && Number(form.theorySessions) + Number(form.practicalSessions) > 0;

  return (
    <TeachingFrame module="planning" crumb="Teaching Requirements" title="Teaching Requirements" subtitle="Weekly theory and practical sessions per class and subject — configured, never inferred from credits" semesters={cfg.config ? { list: cfg.config.semesters, value: cfg.semesterId, onChange: cfg.setSemesterId } : null}>
      {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
      {!data ? <Loading /> : (
        <>
          <div className="flex flex-wrap gap-3"><Stat label="Classes" value={data.classes.length} /><Stat label="Subjects" value={data.subjects.length} /><Stat label="Configured" value={`${configured}/${data.candidates.length}`} tone={configured === data.candidates.length && configured > 0 ? "good" : "warn"} sub="class × subject pairs" /><Stat label="Blocking issues" value={issues.filter((i) => i.severity === "ERROR").length} tone={issues.some((i) => i.severity === "ERROR") ? "bad" : "good"} /></div>
          {data.classes.length === 0 && <Notice kind="warn">This semester has no active class groups. Create them under <Link className="underline" to="/academics/classes">Academic Master → Classes</Link>.</Notice>}
          {data.streamsWithoutCurriculum.length > 0 && <Notice kind="warn">No CONFIRMED curriculum for this semester for class(es): {data.streamsWithoutCurriculum.join(", ")}. Subjects are suggested only from a confirmed curriculum — <Link className="underline" to="/academics/curriculum">open Curriculum</Link>.</Notice>}
          <section className={`${card} p-4 space-y-3`} aria-label="Apply to selection">
            <h2 className="font-serif font-bold text-[#3D0D19]">Apply to selected classes and subjects</h2>
            <p className="text-[12.5px] text-[#6B5B51]">Tick the class rows and subject columns below, set the weekly pattern once, and apply it to every selected combination. {selC.size} class(es) × {selS.size} subject(s) selected.</p>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 items-end">
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Theory sessions / week</span><input className={`${input} w-full`} inputMode="numeric" value={form.theorySessions} onChange={num("theorySessions")} /></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Periods per theory session</span><input className={`${input} w-full`} inputMode="numeric" value={form.theoryPeriods} onChange={num("theoryPeriods")} /></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Practical sessions / week</span><input className={`${input} w-full`} inputMode="numeric" value={form.practicalSessions} onChange={num("practicalSessions")} /></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Consecutive periods per practical</span><input className={`${input} w-full`} inputMode="numeric" value={form.practicalPeriods} onChange={num("practicalPeriods")} /></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Theory room type</span><select className={`${input} w-full`} value={form.roomType} onChange={(e) => setForm({ ...form, roomType: e.target.value })}>{roomTypes.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Practical room type</span><select className={`${input} w-full`} value={form.practicalRoomType} onChange={(e) => setForm({ ...form, practicalRoomType: e.target.value })}>{roomTypes.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Class size (blank = actual)</span><input className={`${input} w-full`} inputMode="numeric" value={form.classSize} onChange={num("classSize")} /></label>
              <button type="button" className={primary} disabled={!canApply || busy} onClick={() => void apply()}>{busy ? "Applying…" : "Apply to selection"}</button>
            </div>
          </section>
          <section className={`${card} overflow-x-auto`} aria-label="Class and subject matrix">
            <div className="p-3 flex items-center gap-3"><input className={`${input} w-64`} placeholder="Search classes" aria-label="Search classes" value={q} onChange={(e) => setQ(e.target.value)} />
              <button type="button" className={ghost} onClick={() => setSelC(new Set(classes.map((c) => c.id)))}>Select all classes shown</button><button type="button" className={ghost} onClick={() => setSelS(new Set(data.subjects.map((s) => s.id)))}>Select all subjects</button><button type="button" className={ghost} onClick={() => { setSelC(new Set()); setSelS(new Set()); }}>Clear</button></div>
            <table className="border-collapse w-full"><thead><tr><th className={th}>Class</th><th className={th}>Cadets</th>{data.subjects.map((s) => (
              <th key={s.id} className={`${th} text-center`}><label className="flex flex-col items-center gap-1 cursor-pointer"><input type="checkbox" aria-label={`Select subject ${s.code}`} checked={selS.has(s.id)} onChange={() => toggle(selS, s.id, setSelS)} /><span title={s.name}>{s.code}</span></label></th>))}</tr></thead>
              <tbody>{classes.map((c) => (
                <tr key={c.id} className={selC.has(c.id) ? "bg-[#FFFBF0]" : ""}>
                  <td className={`${td} font-semibold whitespace-nowrap`}><label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" aria-label={`Select class ${c.code}`} checked={selC.has(c.id)} onChange={() => toggle(selC, c.id, setSelC)} />{c.code}</label></td>
                  <td className={td}>{c.cadets}</td>
                  {data.subjects.map((s) => { const r = byKey.get(`${c.id}|${s.id}`); const inCur = cand.has(`${c.id}|${s.id}`); return (
                    <td key={s.id} className={`${td} text-center text-[12px] ${!inCur && !r ? "bg-stone-50 text-stone-300" : ""}`}>{r && r.theorySessions + r.practicalSessions > 0 ? <span className="font-semibold text-[#3D0D19]" title={`${r.theorySessions} theory × ${r.theoryPeriods} period(s)${r.practicalSessions ? `; ${r.practicalSessions} practical × ${r.practicalPeriods}` : ""}`}>T{r.theorySessions}{r.practicalSessions ? ` · P${r.practicalSessions}` : ""}</span> : inCur ? <span className="italic text-amber-700">not set</span> : "—"}</td>); })}
                </tr>))}</tbody></table>
          </section>
          {issues.length > 0 && (
            <section className={`${card} p-4`} aria-label="Validation"><h2 className="font-serif font-bold text-[#3D0D19] mb-2">Missing or inconsistent configuration ({issues.length})</h2>
              <ul className="space-y-1 text-[13px] max-h-64 overflow-y-auto">{issues.slice(0, 80).map((i, k) => <li key={k} className={i.severity === "ERROR" ? "text-red-800" : "text-amber-900"}>{i.severity === "ERROR" ? "● " : "○ "}{i.message}{i.link && <> — <Link className="underline" to={i.link}>fix</Link></>}</li>)}{issues.length > 80 && <li className="text-[#6B5B51]">…and {issues.length - 80} more</li>}</ul></section>)}
          <p className="text-[11.5px] text-[#8C7A6B]">{data.note}</p>
        </>
      )}
      <span className="hidden">{btn}</span>
    </TeachingFrame>
  );
};
