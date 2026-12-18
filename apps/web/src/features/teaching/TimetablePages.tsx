import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarClock, Download, Printer, Wand2, ShieldCheck, RefreshCw, Trash2, Send, X, Info } from "lucide-react";
import { Overlay } from "../../components/NdaUi";
import { ApiException } from "../../lib/api";
import { subjectColour, TeachingFrame, useConfig, api, errorMessage, Notice, Loading, Stat, primary, ghost, input, card, th, td, listFaculty, roomTypes, type Config, type Period, type Room, type FacultyRow } from "./kit";
import { TimetableGrid, MasterOverview, ViewBar, ViewContext, DayTabs, useNarrow, resolveRef, filterSessions, useViewState, type TtSession, type TtPeriod } from "./TimetableGrid";
import { useClassInfo, useUnavailability } from "./useClassInfo";

type Msg = { kind: "ok" | "err" | "warn"; text: string } | null;
const MsgBar: React.FC<{ m: Msg; clear: () => void }> = ({ m, clear }) => (m ? <Notice kind={m.kind} onClose={clear}>{m.text}</Notice> : null);
const semProps = (cfg: ReturnType<typeof useConfig>) => (cfg.config ? { list: cfg.config.semesters, value: cfg.semesterId, onChange: cfg.setSemesterId } : null);

interface Readiness { ready: boolean; blockers: { code: string; message: string; link: string }[]; warnings: { code: string; message: string; link?: string }[]; counts: { sessions: number; rooms: number; teachingPeriods: number; workingDays: number } }
interface TtView { id: string; semesterId: string; version: number; name: string; status: string; rev: number; report: { stats?: { required: number; placed: number; coveragePct: number; ejections: number }; unresolved?: { sessionId: string; label: string; reasons: { code: string; message: string }[] }[]; noFaculty?: { classCode: string; subjectCode: string; kind: string; sessions: number }[]; droppedLocked?: number } | null; createdAt: string; publishedAt: string | null; supersedesId: string | null; revisionNote: string | null }
interface TtFull extends TtView { workingDays: number[] | null; dayNames: string[]; periods: TtPeriod[]; sessions: TtSession[] }
interface Warn { code: string; severity: string; message: string; sessionIds?: string[]; link?: string; date?: string }
interface Validation { rev: number; valid: boolean; publishable: boolean; errors: Warn[]; warnings: Warn[]; coverage: { required: number; scheduled: number; missing: { classCode: string; subjectCode: string; kind: string; missingSessions: number }[] } }
interface Overview { readiness: Readiness; published: TtView | null; draft: TtView | null; figures: { requiredSessions: number; scheduledSessions: number; unscheduledSessions: number; availableFaculty: number; availableRooms: number; hardConflicts: number; warnings: number } }

/* ───────────────────────── Overview ───────────────────────── */
export const TimetableOverviewPage: React.FC = () => {
  const cfg = useConfig();
  const [o, setO] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (!cfg.semesterId) return; setO(null); api<Overview>(`/api/v1/timetable/overview?semesterId=${cfg.semesterId}`).then(setO).catch((e) => setErr(errorMessage(e))); }, [cfg.semesterId]);
  const f = o?.figures;
  return (
    <TeachingFrame module="timetable" crumb="Overview" title="Timetable Management" subtitle="Calendar, rooms, automatic generation, editing and publication of the teaching timetable" semesters={semProps(cfg)}>
      {(err || cfg.error) && <Notice kind="err">{err ?? cfg.error}</Notice>}
      {!o ? <Loading /> : (
        <>
          <div className="flex flex-wrap gap-3">
            <Stat label="Required sessions" value={f!.requiredSessions} sub="from requirements + assignments" />
            <Stat label="Scheduled" value={f!.scheduledSessions} tone={f!.scheduledSessions === f!.requiredSessions && f!.requiredSessions > 0 ? "good" : "plain"} />
            <Stat label="Unscheduled" value={f!.unscheduledSessions} tone={f!.unscheduledSessions ? "warn" : "good"} />
            <Stat label="Available faculty" value={f!.availableFaculty} sub="with eligibility" />
            <Stat label="Available rooms" value={f!.availableRooms} />
            <Stat label="Hard conflicts" value={f!.hardConflicts} tone={f!.hardConflicts ? "bad" : "good"} />
            <Stat label="Warnings" value={f!.warnings} tone={f!.warnings ? "warn" : "good"} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className={`${card} p-4`} aria-label="Published timetable"><h2 className="font-serif font-bold text-[#3D0D19]">Current published version</h2>
              {o.published ? <p className="text-[13px] mt-1">Version <strong>{o.published.version}</strong> — {o.published.name}, published {o.published.publishedAt ? new Date(o.published.publishedAt).toLocaleString() : ""}. <Link className="underline text-[#7A1526]" to="/timetable/published">Open</Link></p> : <p className="text-[13px] mt-1 text-[#6B5B51]">Nothing has been published for this semester. Cadets see no timetable until one is published.</p>}</section>
            <section className={`${card} p-4`} aria-label="Draft timetable"><h2 className="font-serif font-bold text-[#3D0D19]">Draft status</h2>
              {o.draft ? <p className="text-[13px] mt-1">Draft v{o.draft.version} ({o.draft.name}) — coverage {o.draft.report?.stats?.coveragePct ?? "—"}%. <Link className="underline text-[#7A1526]" to="/timetable/editor">Open editor</Link></p> : <p className="text-[13px] mt-1 text-[#6B5B51]">No draft. <Link className="underline text-[#7A1526]" to="/timetable/generate">Generate one</Link>.</p>}</section>
          </div>
          <section className={`${card} p-4`} aria-label="Prerequisites"><h2 className="font-serif font-bold text-[#3D0D19] mb-1">Prerequisites</h2>
            {o.readiness.blockers.length === 0 ? <p className="text-[13px] text-emerald-800">All prerequisites are in place: {o.readiness.counts.sessions} sessions to place, {o.readiness.counts.rooms} rooms, {o.readiness.counts.teachingPeriods} teaching periods, {o.readiness.counts.workingDays} working days.</p>
              : <ul className="text-[13px] text-red-800 space-y-0.5">{o.readiness.blockers.map((b) => <li key={b.code}>● {b.message} — <Link className="underline" to={b.link}>set up</Link></li>)}</ul>}
            {o.readiness.warnings.slice(0, 6).map((w, i) => <p key={i} className="text-[12.5px] text-amber-900">○ {w.message}{w.link && <> — <Link className="underline" to={w.link}>fix</Link></>}</p>)}</section>
        </>
      )}
    </TeachingFrame>
  );
};

/* ───────────────────────── Calendar ───────────────────────── */
export const CalendarPage: React.FC = () => {
  const cfg = useConfig();
  const [days, setDays] = useState<Set<number>>(new Set());
  const [sem, setSem] = useState({ startDate: "", endDate: "" });
  const [hol, setHol] = useState({ date: "", name: "" });
  const [extra, setExtra] = useState({ date: "", name: "", follows: "1" });
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => { if (cfg.config) setDays(new Set(cfg.config.workingDays ?? [])); }, [cfg.config]);
  useEffect(() => { setSem({ startDate: cfg.semester?.startDate?.slice(0, 10) ?? "", endDate: cfg.semester?.endDate?.slice(0, 10) ?? "" }); }, [cfg.semester]);
  const run = async (fn: () => Promise<void>, ok: string) => { setMsg(null); try { await fn(); setMsg({ kind: "ok", text: ok }); await cfg.reload(); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } };
  const names = cfg.config?.dayNames ?? [];
  const c = cfg.config;
  return (
    <TeachingFrame module="timetable" crumb="Academic Calendar" title="Academic Calendar" subtitle="Working days, semester dates, holidays and extra working days" semesters={semProps(cfg)}>
      <MsgBar m={msg} clear={() => setMsg(null)} />
      {!c ? <Loading /> : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <section className={`${card} p-4 space-y-3`} aria-label="Working days"><h2 className="font-serif font-bold text-[#3D0D19]">Working days</h2>
            {!c.workingDays && <Notice kind="warn">Working days are not configured yet. The institution decides them; none is assumed.</Notice>}
            <div className="flex flex-wrap gap-3">{[1, 2, 3, 4, 5, 6, 7].map((d) => <label key={d} className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" checked={days.has(d)} onChange={() => setDays((s) => { const n = new Set(s); if (n.has(d)) n.delete(d); else n.add(d); return n; })} />{names[d]}</label>)}</div>
            <button type="button" className={primary} disabled={days.size === 0} onClick={() => void run(async () => { await api("/api/v1/timetable/calendar/working-days", "PUT", { days: [...days].sort() }); }, "Working days saved")}>Save working days</button></section>
          <section className={`${card} p-4 space-y-3`} aria-label="Semester dates"><h2 className="font-serif font-bold text-[#3D0D19]">Semester dates — {cfg.semester?.label ?? "select a semester"}</h2>
            <div className="flex flex-wrap gap-3 items-end"><label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Start</span><input type="date" className={input} value={sem.startDate} onChange={(e) => setSem({ ...sem, startDate: e.target.value })} /></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">End</span><input type="date" className={input} value={sem.endDate} onChange={(e) => setSem({ ...sem, endDate: e.target.value })} /></label>
              <button type="button" className={primary} disabled={!sem.startDate || !sem.endDate || !cfg.semesterId} onClick={() => void run(async () => { await api(`/api/v1/timetable/calendar/semesters/${cfg.semesterId}`, "PATCH", sem); }, "Semester dates saved")}>Save dates</button></div>
            <p className="text-[12px] text-[#6B5B51]">Holiday and examination checks run across these dates.</p></section>
          <section className={`${card} p-4 space-y-3`} aria-label="Holidays"><h2 className="font-serif font-bold text-[#3D0D19]">Holidays</h2>
            <div className="flex flex-wrap gap-2 items-end"><input type="date" aria-label="Holiday date" className={input} value={hol.date} onChange={(e) => setHol({ ...hol, date: e.target.value })} /><input aria-label="Holiday name" placeholder="Name" className={`${input} min-w-[200px]`} value={hol.name} onChange={(e) => setHol({ ...hol, name: e.target.value })} />
              <button type="button" className={primary} disabled={!hol.date || !hol.name} onClick={() => void run(async () => { await api("/api/v1/timetable/calendar/holidays", "POST", hol); setHol({ date: "", name: "" }); }, "Holiday added")}>Add holiday</button></div>
            <table className="w-full border-collapse"><thead><tr><th className={th}>Date</th><th className={th}>Name</th><th className={th}></th></tr></thead><tbody>{c.holidays.map((h) => <tr key={h.id}><td className={td}>{h.date}</td><td className={td}>{h.name}</td><td className={td}><button type="button" className={ghost} onClick={() => void run(async () => { await api(`/api/v1/timetable/calendar/holidays/${h.id}`, "DELETE"); }, "Holiday removed")}>Remove</button></td></tr>)}{c.holidays.length === 0 && <tr><td className={td} colSpan={3}>No holidays recorded.</td></tr>}</tbody></table></section>
          <section className={`${card} p-4 space-y-3`} aria-label="Extra working days"><h2 className="font-serif font-bold text-[#3D0D19]">Calendar exceptions — extra working days</h2>
            <p className="text-[12px] text-[#6B5B51]">A normally non-working date that follows another weekday's timetable (for example a working Saturday following Monday).</p>
            <div className="flex flex-wrap gap-2 items-end"><input type="date" aria-label="Extra working date" className={input} value={extra.date} onChange={(e) => setExtra({ ...extra, date: e.target.value })} /><input aria-label="Reason" placeholder="Reason" className={input} value={extra.name} onChange={(e) => setExtra({ ...extra, name: e.target.value })} />
              <select aria-label="Follows weekday" className={input} value={extra.follows} onChange={(e) => setExtra({ ...extra, follows: e.target.value })}>{[1, 2, 3, 4, 5, 6, 7].map((d) => <option key={d} value={d}>Follows {names[d]}</option>)}</select>
              <button type="button" className={primary} disabled={!extra.date || !extra.name} onClick={() => void run(async () => { await api("/api/v1/timetable/calendar/extra-working-days", "PUT", { items: [...c.extraWorkingDays, { date: extra.date, name: extra.name, follows: Number(extra.follows) }] }); setExtra({ date: "", name: "", follows: "1" }); }, "Extra working day saved")}>Add</button></div>
            <ul className="text-[13px] space-y-1">{c.extraWorkingDays.map((e) => <li key={e.date} className="flex items-center justify-between">{e.date} — {e.name} (follows {names[e.follows]})<button type="button" className={ghost} onClick={() => void run(async () => { await api("/api/v1/timetable/calendar/extra-working-days", "PUT", { items: c.extraWorkingDays.filter((x) => x.date !== e.date) }); }, "Removed")}>Remove</button></li>)}{c.extraWorkingDays.length === 0 && <li className="text-[#6B5B51]">None.</li>}</ul></section>
        </div>
      )}
    </TeachingFrame>
  );
};

/* ───────────────────────── Teaching periods ───────────────────────── */
export const PeriodsPage: React.FC = () => {
  const cfg = useConfig();
  const [rows, setRows] = useState<Period[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const [probs, setProbs] = useState<{ number: number; message: string }[]>([]);
  useEffect(() => { if (cfg.config) setRows(cfg.config.periods.map((p) => ({ number: p.number, label: p.label, startTime: p.startTime, endTime: p.endTime, isBreak: p.isBreak }))); }, [cfg.config]);
  const upd = (i: number, patch: Partial<Period>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const add = () => { const last = rows[rows.length - 1]; setRows([...rows, { number: (last?.number ?? 0) + 1, label: `Period ${(last?.number ?? 0) + 1}`, startTime: last?.endTime ?? "08:00", endTime: "", isBreak: false }]); };
  const save = async () => {
    setMsg(null); setProbs([]);
    try { await api("/api/v1/timetable/calendar/periods", "PUT", { periods: rows }); setMsg({ kind: "ok", text: "Teaching periods saved" }); await cfg.reload(); }
    catch (e) { if (e instanceof ApiException && Array.isArray(e.details)) setProbs(e.details as never); setMsg({ kind: "err", text: errorMessage(e) }); }
  };
  return (
    <TeachingFrame module="timetable" crumb="Teaching Periods" title="Teaching Periods" subtitle="The daily period structure and breaks used by every timetable"
      actions={<><button type="button" className={ghost} onClick={add}>Add period</button><button type="button" className={primary} onClick={() => void save()}>Save periods</button></>}>
      <MsgBar m={msg} clear={() => setMsg(null)} />
      {probs.length > 0 && <Notice kind="err"><ul className="list-disc ml-5">{probs.map((p, i) => <li key={i}>{p.number ? `Period ${p.number}: ` : ""}{p.message}</li>)}</ul></Notice>}
      {!cfg.config ? <Loading /> : (
        <section className={`${card} overflow-x-auto`}>
          {rows.length === 0 && <div className="p-4"><Notice kind="warn">No periods are configured. Add the periods and breaks of the institutional day; none is assumed.</Notice></div>}
          <table className="w-full border-collapse"><thead><tr><th className={th}>No.</th><th className={th}>Label</th><th className={th}>Start (24h)</th><th className={th}>End (24h)</th><th className={th}>Break</th><th className={th}></th></tr></thead>
            <tbody>{rows.map((r, i) => (<tr key={i} className={r.isBreak ? "bg-stone-50" : ""}>
              <td className={td}><input aria-label="Period number" className={`${input} w-16`} inputMode="numeric" value={r.number} onChange={(e) => upd(i, { number: Number(e.target.value.replace(/[^0-9]/g, "")) })} /></td>
              <td className={td}><input aria-label="Label" className={input} value={r.label} onChange={(e) => upd(i, { label: e.target.value })} /></td>
              <td className={td}><input aria-label="Start time" type="time" className={input} value={r.startTime} onChange={(e) => upd(i, { startTime: e.target.value })} /></td>
              <td className={td}><input aria-label="End time" type="time" className={input} value={r.endTime} onChange={(e) => upd(i, { endTime: e.target.value })} /></td>
              <td className={td}><input aria-label="Is a break" type="checkbox" checked={r.isBreak} onChange={(e) => upd(i, { isBreak: e.target.checked })} /></td>
              <td className={td}><button type="button" className={ghost} onClick={() => setRows(rows.filter((_, k) => k !== i))}>Remove</button></td></tr>))}</tbody></table>
        </section>)}
    </TeachingFrame>
  );
};

/* ───────────────────────── Rooms ───────────────────────── */
export const RoomsPage: React.FC = () => {
  const cfg = useConfig();
  const [edit, setEdit] = useState<Partial<Room> | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [type, setType] = useState("");
  const save = async () => {
    if (!edit) return;
    try {
      const body = { code: edit.code, name: edit.name, roomType: edit.roomType ?? "CLASSROOM", capacity: Number(edit.capacity ?? 0), active: edit.active ?? true };
      if (edit.id) await api(`/api/v1/timetable/rooms/${edit.id}`, "PATCH", body); else await api("/api/v1/timetable/rooms", "POST", body);
      setEdit(null); setMsg({ kind: "ok", text: "Room saved" }); await cfg.reload();
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  };
  const rooms = (cfg.config?.rooms ?? []).filter((r) => !type || r.roomType === type);
  const types = [...new Set((cfg.config?.rooms ?? []).map((r) => r.roomType))];
  return (
    <TeachingFrame module="timetable" crumb="Rooms & Laboratories" title="Rooms & Laboratories" subtitle="Teaching rooms, their type and capacity" actions={<button type="button" className={primary} onClick={() => setEdit({ roomType: "CLASSROOM", capacity: 40, active: true })}>Add room</button>}>
      <MsgBar m={msg} clear={() => setMsg(null)} />
      {!cfg.config ? <Loading /> : (
        <>
          <div className="flex flex-wrap gap-3"><Stat label="Rooms" value={cfg.config.rooms.filter((r) => r.active).length} sub="active" />{types.map((t) => <Stat key={t} label={t.toLowerCase()} value={cfg.config!.rooms.filter((r) => r.active && r.roomType === t).length} sub={`seats ${cfg.config!.rooms.filter((r) => r.active && r.roomType === t).reduce((n, r) => n + r.capacity, 0)}`} />)}</div>
          <section className={`${card} overflow-x-auto`}>
            <div className="p-3"><select aria-label="Filter room type" className={input} value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{types.map((t) => <option key={t}>{t}</option>)}</select></div>
            <table className="w-full border-collapse"><thead><tr><th className={th}>Code</th><th className={th}>Name</th><th className={th}>Type</th><th className={th}>Capacity</th><th className={th}>Status</th><th className={th}></th></tr></thead>
              <tbody>{rooms.map((r) => <tr key={r.id}><td className={`${td} font-mono`}>{r.code}</td><td className={td}>{r.name}</td><td className={td}>{r.roomType.toLowerCase()}</td><td className={td}>{r.capacity}</td><td className={td}>{r.active ? "Active" : "Inactive"}</td><td className={td}><button type="button" className={ghost} onClick={() => setEdit(r)}>Edit</button></td></tr>)}
                {rooms.length === 0 && <tr><td className={td} colSpan={6}>No rooms yet. Add classrooms and laboratories — the timetable generator needs at least one room of each type your requirements use.</td></tr>}</tbody></table>
          </section>
        </>)}
      {edit && (
        <Overlay title={edit.id ? `Edit room ${edit.code}` : "Add room"} onClose={() => setEdit(null)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Code</span><input className={`${input} w-full`} value={edit.code ?? ""} onChange={(e) => setEdit({ ...edit, code: e.target.value })} /></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Name</span><input className={`${input} w-full`} value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Type</span><input list="room-types" className={`${input} w-full`} value={edit.roomType ?? ""} onChange={(e) => setEdit({ ...edit, roomType: e.target.value.toUpperCase().replace(/[^A-Z_]/g, "_") })} /><datalist id="room-types">{roomTypes.map((t) => <option key={t} value={t} />)}</datalist></label>
              <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Capacity (seats)</span><input className={`${input} w-full`} inputMode="numeric" value={edit.capacity ?? ""} onChange={(e) => setEdit({ ...edit, capacity: Number(e.target.value.replace(/[^0-9]/g, "")) })} /></label>
            </div>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={edit.active ?? true} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />Active</label>
            <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={() => setEdit(null)}>Cancel</button><button type="button" className={primary} disabled={!edit.code || !edit.name} onClick={() => void save()}>Save room</button></div>
          </div>
        </Overlay>)}
    </TeachingFrame>
  );
};

/* ───────────────────────── helpers shared by generate / editor / published ───────────────────────── */
async function currentDraft(semesterId: string): Promise<TtFull | null> {
  const l = await api<{ items: TtView[] }>(`/api/v1/timetable/timetables?semesterId=${semesterId}`);
  const d = l.items.find((t) => t.status === "DRAFT");
  return d ? api<TtFull>(`/api/v1/timetable/timetables/${d.id}`) : null;
}

/* ───────────────────────── Generate ───────────────────────── */
export const GeneratePage: React.FC = () => {
  const cfg = useConfig();
  const nav = useNavigate();
  const [rd, setRd] = useState<Readiness | null>(null);
  const [draft, setDraft] = useState<TtFull | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const load = useCallback(async () => {
    if (!cfg.semesterId) return;
    try { const [r, d] = await Promise.all([api<Readiness>(`/api/v1/timetable/readiness?semesterId=${cfg.semesterId}`), currentDraft(cfg.semesterId)]); setRd(r); setDraft(d); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); }
  }, [cfg.semesterId]);
  useEffect(() => { setDraft(undefined); void load(); }, [load]);
  const gen = async () => {
    setBusy(true); setMsg(null);
    try {
      const t = await api<TtFull>("/api/v1/timetable/timetables/generate", "POST", { semesterId: cfg.semesterId, ...(draft ? { draftId: draft.id, rev: draft.rev } : {}) });
      setDraft(t);
      const cov = t.report?.stats?.coveragePct ?? 0;
      setMsg(cov === 100 ? { kind: "ok", text: `Draft generated with every session placed (${t.sessions.length}). Nothing is published; review it in the editor.` } : { kind: "warn", text: `Draft generated with ${cov}% coverage. ${t.report?.unresolved?.length ?? 0} session(s) could not be placed — reasons are listed below. The draft cannot be published until they are resolved.` });
    } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } finally { setBusy(false); }
  };
  const un = draft?.report?.unresolved ?? [];
  return (
    <TeachingFrame module="timetable" crumb="Generate Timetable" title="Generate Timetable" subtitle="Automatic, constraint-based scheduling — a draft is produced for review, never published automatically" semesters={semProps(cfg)}>
      <MsgBar m={msg} clear={() => setMsg(null)} />
      {!rd ? <Loading /> : (
        <>
          <section className={`${card} p-4 flex flex-wrap items-center justify-between gap-4`} aria-label="Prerequisites">
            <div className="flex-1 min-w-[260px]"><h2 className="font-serif font-bold text-lg text-[#3D0D19]">Scheduling prerequisites</h2>
              {rd.blockers.length === 0 ? <p className="text-[13px] text-emerald-800">Ready: {rd.counts.sessions} session(s), {rd.counts.rooms} room(s), {rd.counts.teachingPeriods} teaching period(s) per day, {rd.counts.workingDays} working day(s).</p> : <ul className="text-[13px] text-red-800 space-y-0.5">{rd.blockers.map((b) => <li key={b.code}>● {b.message} — <Link className="underline" to={b.link}>go to setup</Link></li>)}</ul>}
              {rd.warnings.slice(0, 5).map((w, i) => <p key={i} className="text-[12.5px] text-amber-900">○ {w.message}{w.link && <> — <Link className="underline" to={w.link}>fix</Link></>}</p>)}
              {rd.warnings.length > 5 && <p className="text-[12px] text-[#6B5B51]">…and {rd.warnings.length - 5} more notice(s).</p>}</div>
            <button type="button" className={`${primary} h-11 px-5 text-[14px]`} disabled={!rd.ready || busy} onClick={() => void gen()}><Wand2 className="w-4 h-4" />{busy ? "Generating…" : draft ? "Regenerate draft (keeps fixed sessions)" : "Generate Timetable"}</button>
          </section>
          {draft && (
            <>
              <div className="flex flex-wrap gap-3"><Stat label="Draft" value={`v${draft.version}`} /><Stat label="Required" value={draft.report?.stats?.required ?? "—"} /><Stat label="Placed" value={draft.report?.stats?.placed ?? draft.sessions.length} /><Stat label="Coverage" value={`${draft.report?.stats?.coveragePct ?? "—"}%`} tone={draft.report?.stats?.coveragePct === 100 ? "good" : "warn"} /><Stat label="Unresolved" value={un.length} tone={un.length ? "bad" : "good"} /></div>
              {(draft.report?.noFaculty?.length ?? 0) > 0 && <Notice kind="warn">{draft.report!.noFaculty!.length} class/subject component(s) have no assigned instructor and cannot be scheduled. <Link className="underline" to="/teaching/allocation">Allocate faculty</Link>.</Notice>}
              {un.length > 0 && <section className={`${card} p-4`} aria-label="Unresolved sessions"><h2 className="font-serif font-bold text-red-800 mb-2">Unresolved sessions ({un.length})</h2><ul className="space-y-1 text-[13px] max-h-72 overflow-y-auto">{un.map((u) => <li key={u.sessionId}><strong>{u.label}</strong>: {u.reasons.map((r) => r.message).join("; ")}</li>)}</ul></section>}
              <div className="flex gap-2"><button type="button" className={primary} onClick={() => nav("/timetable/editor")}>Review in editor</button></div>
            </>)}
          {draft === null && rd.ready && <Notice kind="info">No draft exists for this semester yet.</Notice>}
        </>)}
    </TeachingFrame>
  );
};

/* ───────────────────────── Editor ───────────────────────── */
export const EditorPage: React.FC = () => {
  const cfg = useConfig();
  const [tt, setTt] = useState<TtFull | null | undefined>(undefined);
  const [val, setVal] = useState<Validation | null>(null);
  const [sel, setSel] = useState<TtSession | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [view, setView] = useViewState("nda_tt_editor_view");
  const [faculty, setFaculty] = useState<FacultyRow[]>([]);
  const [elig, setElig] = useState<{ facultyId: string; subjectId: string; canTheory: boolean; canPractical: boolean; active: boolean }[]>([]);
  const [publish, setPublish] = useState(false);
  const [note, setNote] = useState("");
  const [add, setAdd] = useState<{ classCode: string; subjectCode: string; kind: string; day: string; start: string; room: string; faculty: string } | null>(null);
  const [problems, setProblems] = useState<Warn[]>([]);
  const [busy, setBusy] = useState(false);
  const [excReason, setExcReason] = useState("");
  const [subPick, setSubPick] = useState<Record<string, string>>({});
  const [policy, setPolicy] = useState<{ configured: boolean; authority: string | null } | null>(null);
  const [authText, setAuthText] = useState("");
  const nav = useNavigate();
  const classes = useClassInfo();
  const [validating, setValidating] = useState(false);
  const [dayFocus, setDayFocus] = useState(1);
  const [ask, setAsk] = useState<null | "regen" | "discard">(null);
  const [published, setPublished] = useState<{ version: number } | null>(null);
  const [form, setForm] = useState<{ day: number; start: number; periods: number; room: string; faculty: string; locked: boolean } | null>(null);
  useEffect(() => { setProblems([]); }, [sel?.id, view.mode, view.ref]);
  useEffect(() => { setForm(sel ? { day: sel.dayOfWeek, start: sel.startPeriod, periods: sel.periods, room: sel.roomId ?? "", faculty: sel.facultyId, locked: sel.locked } : null); }, [sel]);

  const load = useCallback(async () => { if (!cfg.semesterId) return; try { const d = await currentDraft(cfg.semesterId); setTt(d); setSel(null); if (d) { setValidating(true); try { setVal({ ...(await api<Validation>(`/api/v1/timetable/timetables/${d.id}/validate`, "POST")) }); } finally { setValidating(false); } } else setVal(null); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } }, [cfg.semesterId]);
  useEffect(() => { setTt(undefined); void load(); }, [load]);
  useEffect(() => { listFaculty().then(setFaculty).catch(() => undefined); api<{ items: typeof elig }>("/api/v1/teaching/eligibility").then((r) => setElig(r.items.filter((e) => e.active))).catch(() => undefined); }, []);

  useEffect(() => { api<{ configured: boolean; authority: string | null }>("/api/v1/timetable/exam-overlap-policy").then(setPolicy).catch(() => setPolicy(null)); }, []);
  const recordExc = async (items: { sessionId: string; date: string; action: "CANCEL" | "SUBSTITUTE"; substituteFacultyId?: string; reason: string }[], okText: string) => {
    if (!tt) return; setBusy(true); setMsg(null);
    try { await api(`/api/v1/timetable/timetables/${tt.id}/exceptions`, "POST", { items }); setMsg({ kind: "ok", text: okText }); await load(); }
    catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } finally { setBusy(false); }
  };
  const saveAuthority = async () => { try { const r2 = await api<{ configured: boolean; authority: string | null }>("/api/v1/timetable/exam-overlap-policy", "PUT", { authority: authText.trim() || null, reason: "Recorded from the timetable editor" }); setPolicy(r2); setAuthText(""); setMsg({ kind: "ok", text: r2.configured ? "Authority recorded: overlaps with published examinations are now reported as warnings." : "Authority removed: overlaps with published examinations block publication." }); await load(); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } };
  const conflictIds = useMemo(() => new Set((val?.errors ?? []).flatMap((e) => e.sessionIds ?? [])), [val]);
  const refreshAfterEdit = async (rev: number) => { if (!tt) return; const d = await api<TtFull>(`/api/v1/timetable/timetables/${tt.id}`); setTt({ ...d, rev }); setValidating(true); try { setVal(await api<Validation>(`/api/v1/timetable/timetables/${tt.id}/validate`, "POST")); } finally { setValidating(false); } setSel((s) => d.sessions.find((x) => x.id === s?.id) ?? null); };
  const edit = async (sessionId: string, patch: Record<string, unknown>, okText?: string) => {
    if (!tt) return; setProblems([]); setMsg(null);
    try { const r = await api<{ rev: number }>(`/api/v1/timetable/timetables/${tt.id}/sessions/${sessionId}`, "PATCH", { rev: tt.rev, ...patch }); await refreshAfterEdit(r.rev); if (okText) setMsg({ kind: "ok", text: okText }); }
    catch (e) {
      if (e instanceof ApiException && e.code === "TIMETABLE_INVALID") { setProblems((e.details as Warn[]) ?? []); setMsg({ kind: "err", text: "That change was refused: it would break a scheduling rule (details below)." }); }
      else if (e instanceof ApiException && e.code === "STALE_DRAFT") { setMsg({ kind: "err", text: "The draft was changed by someone else. It has been reloaded; repeat your change." }); await load(); }
      else setMsg({ kind: "err", text: errorMessage(e) });
    }
  };
  const remove = async (s: TtSession) => { if (!tt || !window.confirm(`Remove ${s.subjectCode} (${s.classCode}) from the draft?`)) return; try { const r = await api<{ rev: number }>(`/api/v1/timetable/timetables/${tt.id}/sessions/${s.id}?rev=${tt.rev}`, "DELETE"); await refreshAfterEdit(r.rev); setMsg({ kind: "ok", text: "Session removed from the draft" }); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } };
  const regen = async () => { if (!tt) return; setProblems([]); setBusy(true); try { await api("/api/v1/timetable/timetables/generate", "POST", { semesterId: cfg.semesterId, draftId: tt.id, rev: tt.rev }); setMsg({ kind: "ok", text: "Unfixed sessions regenerated; fixed sessions were kept." }); await load(); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } finally { setBusy(false); } };
  const doPublish = async () => {
    if (!tt) return; setBusy(true);
    try { await api(`/api/v1/timetable/timetables/${tt.id}/publish`, "POST", { rev: tt.rev, ...(note ? { note } : {}) }); setPublish(false); setPublished({ version: tt.version }); setMsg(null); await load(); }
    catch (e) { setPublish(false); if (e instanceof ApiException && Array.isArray(e.details)) setProblems((e.details as Warn[]).filter((d) => d.message)); setMsg({ kind: "err", text: errorMessage(e) }); } finally { setBusy(false); }
  };
  const discard = async () => { if (!tt) return; try { await api(`/api/v1/timetable/timetables/${tt.id}/discard`, "POST"); setMsg({ kind: "ok", text: "Draft discarded" }); await load(); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } };
  const submitAdd = async () => {
    if (!tt || !add) return; const m = val!.coverage.missing.find((x) => `${x.classCode}|${x.subjectCode}|${x.kind}` === `${add.classCode}|${add.subjectCode}|${add.kind}`);
    const ids = await api<{ classes: { id: string; code: string }[]; subjects: { id: string; code: string }[]; requirements: { classGroupId: string; subjectId: string; theoryPeriods: number; practicalPeriods: number }[] }>(`/api/v1/teaching/requirements?semesterId=${cfg.semesterId}`);
    const cls = ids.classes.find((c) => c.code === add.classCode)!, sub = ids.subjects.find((s) => s.code === add.subjectCode)!; const rq = ids.requirements.find((r) => r.classGroupId === cls.id && r.subjectId === sub.id)!;
    try { const r = await api<{ rev: number }>(`/api/v1/timetable/timetables/${tt.id}/sessions`, "POST", { rev: tt.rev, classGroupId: cls.id, subjectId: sub.id, kind: add.kind, facultyId: add.faculty, dayOfWeek: Number(add.day), startPeriod: Number(add.start), periods: add.kind === "THEORY" ? rq.theoryPeriods : rq.practicalPeriods, roomId: add.room || null }); setAdd(null); await refreshAfterEdit(r.rev); setMsg({ kind: "ok", text: "Session added" }); void m; }
    catch (e) { if (e instanceof ApiException && e.code === "TIMETABLE_INVALID") setProblems((e.details as Warn[]) ?? []); setMsg({ kind: "err", text: errorMessage(e) }); }
  };

  const days = tt?.workingDays ?? [];
  const narrow = useNarrow();
  const dayShown = days.includes(dayFocus) ? dayFocus : days[0] ?? 1;
  const gridDays = narrow ? [dayShown] : days;
  const shown = tt ? filterSessions(tt.sessions, view) : [];
  const facName = new Map(faculty.map((f) => [f.id, f.fullName]));
  const facOptions = (s: TtSession) => { const ids = elig.filter((e) => e.subjectId === s.subjectId && (s.kind === "THEORY" ? e.canTheory : e.canPractical)).map((e) => e.facultyId); return [...new Set([s.facultyId, ...ids])]; };
  const periodNos = (tt?.periods ?? []).filter((p) => !p.isBreak).map((p) => p.number);
  const rooms = cfg.config?.rooms.filter((r) => r.active) ?? [];
  const unav = useUnavailability(tt && view.mode === "faculty" ? resolveRef(tt.sessions, view) : null, days, periodNos);
  const focusSession = (id: string | undefined) => { const s = tt?.sessions.find((x) => x.id === id); if (!s) return; setView({ mode: "class", ref: s.classGroupId }); setSel(s); setDayFocus(s.dayOfWeek); };
  const staleVal = !!tt && !!val && val.rev !== tt.rev;
  const warnCount = val?.warnings.filter((w) => w.severity === "WARNING").length ?? 0;
  const vState = validating ? { t: "Validating…", c: "bg-sky-50 border-sky-300 text-sky-900" } : !val ? { t: "Not validated", c: "bg-stone-100 border-stone-300 text-stone-700" } : staleVal ? { t: "Stale — validate again", c: "bg-amber-50 border-amber-400 text-amber-900" } : val.errors.length || val.coverage.missing.length ? { t: `Blocking issues (${val.errors.length + val.coverage.missing.length})`, c: "bg-red-50 border-red-300 text-red-800" } : warnCount ? { t: `Valid · ${warnCount} warning(s)`, c: "bg-amber-50 border-amber-300 text-amber-900" } : { t: "Validated — no conflicts", c: "bg-emerald-50 border-emerald-300 text-emerald-800" };
  const fixedN = tt?.sessions.filter((s) => s.locked).length ?? 0;
  const apply = () => {
    if (!sel || !form) return; const patch: Record<string, unknown> = {};
    if (form.day !== sel.dayOfWeek) patch.dayOfWeek = form.day; if (form.start !== sel.startPeriod) patch.startPeriod = form.start; if (form.periods !== sel.periods) patch.periods = form.periods;
    if ((form.room || null) !== sel.roomId) patch.roomId = form.room || null; if (form.faculty !== sel.facultyId) patch.facultyId = form.faculty; if (form.locked !== sel.locked) patch.locked = form.locked;
    if (!Object.keys(patch).length) { setMsg({ kind: "warn", text: "Nothing was changed." }); return; }
    void edit(sel.id, patch, "Session updated and revalidated");
  };
  const formDirty = !!sel && !!form && (form.day !== sel.dayOfWeek || form.start !== sel.startPeriod || form.periods !== sel.periods || (form.room || null) !== sel.roomId || form.faculty !== sel.facultyId || form.locked !== sel.locked);
  const lab = "block text-[11.5px] font-semibold text-[#6B5B51] mb-1";
  const pubDone = published;

  return (
    <TeachingFrame module="timetable" crumb="Timetable Editor" title="Timetable Editor" subtitle="Review and adjust the draft. Every change is validated by the server before it is accepted" semesters={semProps(cfg)}
      actions={tt ? <><button type="button" className={`${ghost} !border-[#C5A059]`} disabled={busy || validating} onClick={() => void load()}><ShieldCheck className="w-4 h-4" />{validating ? "Validating…" : "Validate"}</button><button type="button" className={ghost} disabled={busy} onClick={() => setAsk("regen")}><RefreshCw className="w-4 h-4" />Regenerate unfixed</button><button type="button" className={`${ghost} !text-red-800 !border-red-300`} disabled={busy} onClick={() => setAsk("discard")}><Trash2 className="w-4 h-4" />Discard draft</button><button type="button" className={primary} disabled={busy || !val || staleVal || val.errors.length > 0 || val.coverage.missing.length > 0} onClick={() => setPublish(true)} title={!val ? "Validate first" : staleVal ? "Validate again first" : val.errors.length || val.coverage.missing.length ? "Resolve blocking issues first" : undefined}><Send className="w-4 h-4" />Publish timetable</button></> : undefined}>
      <MsgBar m={msg} clear={() => setMsg(null)} />
      {pubDone && (
        <section className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-[13px] text-emerald-900" role="status" aria-label="Published">
          <strong>Timetable v{pubDone.version} is published.</strong> Cadets of the affected classes can now see it. View it as:
          <span className="ml-2 inline-flex flex-wrap gap-2 align-middle">
            {(["class", "faculty", "room"] as const).map((m) => <button key={m} type="button" className={ghost} onClick={() => { sessionStorage.setItem("nda_tt_published_view_v2", JSON.stringify({ mode: m, ref: "" })); nav("/timetable/published"); }}>Published {m} timetable</button>)}
            <Link className={ghost} to="/timetable/history">Publication history</Link></span>
        </section>)}
      {problems.length > 0 && !sel && <Notice kind="err" onClose={() => setProblems([])}><ul className="list-disc ml-5">{problems.map((p, i) => <li key={i}>{p.message}</li>)}</ul></Notice>}
      {tt === undefined ? <Loading /> : tt === null ? <Notice kind="info">There is no draft for this semester. <Link className="underline" to="/timetable/generate">Generate one</Link> — or open <Link className="underline" to="/timetable/published">Published Timetables</Link> to start a controlled revision.</Notice> : (
        <>
          <section className={`${card} px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2`} aria-label="Draft summary">
            <span className="px-2 py-0.5 rounded-full text-[12px] font-bold bg-[#FFF4D6] border border-[#C5A059] text-[#6B4A00]" title={tt.revisionNote ? `Revision: ${tt.revisionNote}` : undefined}>Draft V{tt.version}</span>
            {([["Sessions placed", val ? `${val.coverage.scheduled} / ${val.coverage.required}` : String(tt.sessions.length), ""], ["Coverage", val && val.coverage.required ? `${Math.round((val.coverage.scheduled / val.coverage.required) * 100)}%` : "—", val?.coverage.missing.length ? "text-amber-700" : "text-emerald-700"], ["Unresolved", val ? String(val.coverage.missing.reduce((n, m) => n + m.missingSessions, 0)) : "—", val?.coverage.missing.length ? "text-amber-700" : ""], ["Hard conflicts", val ? String(val.errors.length) : "—", val?.errors.length ? "text-red-700" : "text-emerald-700"], ["Warnings", val ? String(warnCount) : "—", warnCount ? "text-amber-700" : ""], ["Fixed sessions", String(fixedN), ""]] as [string, string, string][]).map(([k, v, c]) => <div key={k} className="leading-tight"><div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#8C7A6B]">{k}</div><div className={`text-[17px] font-serif font-bold tabular-nums ${c || "text-[#3D0D19]"}`}>{v}</div></div>)}
            <span className={`ml-auto px-2.5 py-1 rounded-full text-[12px] font-semibold border ${vState.c}`} role="status" aria-label="Validation status">{vState.t}</span>
          </section>
          {val && val.coverage.required > 0 && val.coverage.scheduled === val.coverage.required && val.errors.length > 0 && <Notice kind="warn">All sessions are placed, but {val.errors.length} hard conflict(s) still block publication — placement alone does not prove the timetable is valid.</Notice>}
          <ViewBar sessions={tt.sessions} value={view} onChange={setView} classes={classes} extra={<span className="text-[12px] text-[#6B5B51]">Select a session to edit it, or drag it onto another slot.</span>} />
          {narrow && days.length > 1 && view.mode !== "master" && <DayTabs days={days} dayNames={tt.dayNames} value={dayShown} onChange={setDayFocus} />}
          <ViewContext view={view} all={tt.sessions} periods={tt.periods} days={days} classes={classes} rooms={cfg.config?.rooms ?? []} meta={{ academicYear: cfg.semester?.academicYear.label, semester: cfg.semester?.label, version: tt.version, status: tt.status }} unavailable={view.mode === "faculty" ? unav : undefined} />
          <div className={`grid gap-4 ${sel ? "xl:grid-cols-[minmax(0,1fr)_340px]" : ""}`}>
            <div className="min-w-0">
              {view.mode === "master"
                ? <MasterOverview sessions={tt.sessions} periods={tt.periods} days={days} dayNames={tt.dayNames} classes={classes} selectedId={sel?.id} conflictIds={conflictIds} onSelect={setSel} />
                : <TimetableGrid sessions={shown} periods={tt.periods} days={gridDays} dayNames={tt.dayNames} mode={view.mode} selectedId={sel?.id} conflictIds={conflictIds} unavailable={view.mode === "faculty" ? unav.cells : undefined} onSelect={setSel} onDropSession={(id, d, p) => { const s = tt.sessions.find((x) => x.id === id); if (s) void edit(id, { dayOfWeek: d, startPeriod: p }, `${s.subjectCode} moved`); }} />}
            </div>
            {sel && form && (
              <aside aria-label="Session details" className="space-y-3 fixed top-0 right-0 bottom-0 z-40 w-[360px] max-w-full overflow-y-auto bg-[#FAF6EE] p-3 shadow-2xl border-l border-[#E8DEC8] xl:static xl:z-auto xl:w-auto xl:overflow-visible xl:shadow-none xl:border-0 xl:bg-transparent xl:p-0">
                <section className={`${card} p-3 space-y-3`}>
                  <div className="flex items-center justify-between"><h2 className="font-serif font-bold text-lg text-[#3D0D19]">Edit session</h2><button type="button" className="p-1 rounded hover:bg-[#F3E9D6]" onClick={() => setSel(null)} aria-label="Close panel"><X className="w-5 h-5" /></button></div>
                  <div className="rounded-lg px-3 py-2 text-[13px]" style={{ background: subjectColour(sel.subjectCode)[0], borderLeft: `4px solid ${subjectColour(sel.subjectCode)[1]}` }}>
                    <div className="font-bold">{sel.subjectCode} · {sel.subjectName}</div>
                    <div className="text-[12px]">Class {sel.classCode} · {sel.kind === "PRACTICAL" ? "Practical" : "Theory"} · {sel.periods} period(s) · {tt.dayNames[sel.dayOfWeek]} {sel.startTime}–{sel.endTime}</div>
                    <div className="text-[12px] text-[#6B5B51]">{sel.facultyName} · {sel.roomCode ?? "no room"}</div></div>
                  {problems.length > 0 && <div role="alert" className="rounded-lg border border-red-300 bg-red-50 text-red-800 p-2 text-[12.5px]"><strong>Refused by the server:</strong><ul className="list-disc ml-4">{problems.slice(0, 4).map((p, i) => <li key={i}>{p.message}</li>)}</ul></div>}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block"><span className={lab}>Day</span><select aria-label="Day" className={`${input} w-full`} value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })}>{days.map((d) => <option key={d} value={d}>{tt.dayNames[d]}</option>)}</select></label>
                    <label className="block"><span className={lab}>Start period</span><select aria-label="Start period" className={`${input} w-full`} value={form.start} onChange={(e) => setForm({ ...form, start: Number(e.target.value) })}>{periodNos.map((p) => <option key={p} value={p}>{tt.periods.find((x) => x.number === p)?.label} ({tt.periods.find((x) => x.number === p)?.startTime})</option>)}</select></label>
                    <label className="block"><span className={lab}>Duration (periods)</span><select aria-label="Duration" className={`${input} w-full`} value={form.periods} onChange={(e) => setForm({ ...form, periods: Number(e.target.value) })}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
                    <label className="block"><span className={lab}>Room</span><select aria-label="Room" className={`${input} w-full`} value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })}><option value="">No room</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.code} ({r.roomType.toLowerCase()}, {r.capacity})</option>)}</select></label>
                  </div>
                  <label className="block"><span className={lab}>Instructor (eligible only)</span><select aria-label="Instructor" className={`${input} w-full`} value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })}>{facOptions(sel).map((id) => <option key={id} value={id}>{facName.get(id) ?? sel.facultyName}</option>)}</select></label>
                  <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={form.locked} onChange={(e) => setForm({ ...form, locked: e.target.checked })} />Fix session<span title="A fixed session is kept in place when the unfixed sessions are regenerated" className="inline-flex"><Info className="w-4 h-4 text-[#8C7A6B]" /></span></label>
                  <p className="text-[11.5px] text-[#8C7A6B]">The server enforces class, instructor and room collisions, eligibility, availability, working days, breaks, duration, room type and capacity. Subject-specific laboratory suitability is not yet part of the backend rules.</p>
                  <div className="flex flex-wrap gap-2"><button type="button" className={primary} disabled={!formDirty} onClick={apply}>Apply change</button><button type="button" className={ghost} onClick={() => { setProblems([]); setForm({ day: sel.dayOfWeek, start: sel.startPeriod, periods: sel.periods, room: sel.roomId ?? "", faculty: sel.facultyId, locked: sel.locked }); }}>Cancel</button><button type="button" className={`${ghost} ml-auto !text-red-800`} onClick={() => void remove(sel)}>Remove</button></div>
                </section>
              </aside>)}
          </div>
          {(val?.coverage.missing.length ?? 0) > 0 && (
                <section className={`${card} p-3`} aria-label="Unscheduled"><h2 className="font-serif font-bold text-[#3D0D19] mb-1">Unscheduled ({val!.coverage.missing.length})</h2>
                  <ul className="text-[12.5px] space-y-1 max-h-48 overflow-y-auto">{val!.coverage.missing.map((m, i) => <li key={i} className="flex items-center justify-between gap-2"><span>{m.classCode} {m.subjectCode} {m.kind.toLowerCase()} ×{m.missingSessions}</span><button type="button" className={ghost} onClick={() => setAdd({ classCode: m.classCode, subjectCode: m.subjectCode, kind: m.kind, day: String(days[0] ?? 1), start: String(periodNos[0] ?? 1), room: "", faculty: "" })}>Place…</button></li>)}</ul></section>)}

          {val && (val.errors.length > 0 || val.warnings.length > 0) && (
            <section className={`${card} p-4 space-y-3`} aria-label="Conflicts and warnings"><h2 className="font-serif font-bold text-[#3D0D19]">Validation</h2>
              {val.errors.some((e) => e.date) && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-[12.5px] space-y-2" aria-label="Resolve dated clashes">
                  <p><strong>Dated clashes</strong> (a published examination or a teacher's absence on a specific date) block publication. Resolve each for that date only — the weekly pattern is not changed.</p>
                  <input aria-label="Reason for the exception" className={`${input} w-full`} placeholder="Reason recorded with the exception (min 5 characters), e.g. Mid-term examination" value={excReason} onChange={(e) => setExcReason(e.target.value)} />
                  <button type="button" className={ghost} disabled={busy || excReason.trim().length < 5} onClick={() => void recordExc(val.errors.filter((e) => e.code === "EXAM_CLASH" && e.date && e.sessionIds?.[0]).map((e) => ({ sessionId: e.sessionIds![0]!, date: e.date!, action: "CANCEL" as const, reason: excReason.trim() })), "Clashing sessions cancelled for their dates")} >Cancel every session that clashes with a published examination</button>
                </div>)}
              <ul className="text-[13px] space-y-1 max-h-72 overflow-y-auto">
                {val.errors.map((e, i) => {
                  const sid = e.sessionIds?.[0]; const ses = tt.sessions.find((x) => x.id === sid); const key = `${sid}|${e.date}`;
                  return (
                    <li key={`e${i}`} className="text-red-800">● {e.message}{sid && ses && <button type="button" className="ml-2 underline text-[12px] font-semibold" onClick={() => focusSession(sid)}>Show session</button>}
                      {e.date && sid && ses && (e.code === "EXAM_CLASH" || e.code === "FACULTY_DATED_UNAVAILABLE" || e.code === "SUBSTITUTE_INVALID") && (
                        <span className="ml-2 inline-flex flex-wrap items-center gap-1 align-middle">
                          <button type="button" className={ghost} disabled={busy || excReason.trim().length < 5} title="Enter a reason above first" onClick={() => void recordExc([{ sessionId: sid, date: e.date!, action: "CANCEL", reason: excReason.trim() }], `Session cancelled on ${e.date}`)}>Cancel on {e.date}</button>
                          {e.code !== "EXAM_CLASH" && (<>
                            <select aria-label={`Substitute for ${e.date}`} className={input} value={subPick[key] ?? ""} onChange={(ev) => setSubPick({ ...subPick, [key]: ev.target.value })}><option value="">Substitute…</option>{facOptions(ses).filter((f) => f !== ses.facultyId).map((f) => <option key={f} value={f}>{facName.get(f) ?? f}</option>)}</select>
                            <button type="button" className={ghost} disabled={busy || !subPick[key] || excReason.trim().length < 5} onClick={() => void recordExc([{ sessionId: sid, date: e.date!, action: "SUBSTITUTE", substituteFacultyId: subPick[key]!, reason: excReason.trim() }], `Substitute recorded for ${e.date}`)}>Use substitute</button></>)}
                        </span>)}
                    </li>);
                })}
                {val.warnings.map((w, i) => <li key={`w${i}`} className={w.severity === "INFO" ? "text-[#6B5B51]" : "text-amber-900"}>{w.severity === "INFO" ? "ℹ " : "○ "}{w.message}{w.link && <> — <Link className="underline" to={w.link}>open</Link></>}</li>)}
              </ul>
              <details className="text-[12.5px]"><summary className="cursor-pointer font-semibold">Teaching during published examinations — authority</summary>
                <p className="mt-1">{policy?.configured ? <>Overlaps are permitted as warnings under: <strong>{policy.authority}</strong>.</> : "No authority is recorded, so a session overlapping a published examination blocks publication unless it is cancelled for that date."}</p>
                <div className="flex gap-2 mt-1"><input aria-label="Examination-overlap authority" className={`${input} flex-1`} placeholder="NDA order / reference that permits it (leave empty to remove)" value={authText} onChange={(e) => setAuthText(e.target.value)} /><button type="button" className={ghost} onClick={() => void saveAuthority()}>Save</button></div></details>
            </section>
          )}
        </>)}
      {publish && tt && val && (() => {
        const facts: [string, string][] = [["Academic year", cfg.semester?.academicYear.label ?? "—"], ["Semester", cfg.semester?.label ?? "—"], ["Draft version", `v${tt.version}`], ["Class groups", String(new Set(tt.sessions.map((s) => s.classGroupId)).size)], ["Instructors", String(new Set(tt.sessions.map((s) => s.facultyId)).size)], ["Scheduled sessions", `${val.coverage.scheduled} of ${val.coverage.required}`], ["Coverage", val.coverage.required ? `${Math.round((val.coverage.scheduled / val.coverage.required) * 100)}%` : "—"], ["Blocking errors", String(val.errors.length)], ["Remaining warnings", String(warnCount)]];
        return (
        <Overlay title="Publish timetable" subtitle={`Draft version ${tt.version} → published`} onClose={() => setPublish(false)}>
          <div className="space-y-3 text-[13px]">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-[#6B5B51]">{k}</dt><dd className="font-semibold text-right">{v}</dd></div>)}</dl>
            <p>Publishing makes this timetable visible to the cadets and instructors of the affected classes. A previously published version is kept in history, not overwritten, and later changes need a controlled revision. Publishing is recorded in the audit log.</p>
            {warnCount > 0 && <Notice kind="warn">{warnCount} non-blocking warning(s) remain; they do not prevent publication.</Notice>}
            <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Note (required when replacing a published version)</span><input className={`${input} w-full`} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={() => setPublish(false)}>Cancel</button><button type="button" className={primary} disabled={busy} onClick={() => void doPublish()}>{busy ? "Publishing…" : "Publish now"}</button></div></div>
        </Overlay>); })()}
      {ask && tt && (
        <Overlay title={ask === "regen" ? "Regenerate unfixed sessions?" : "Discard this draft?"} subtitle="Regeneration is not publication" onClose={() => setAsk(null)}>
          <div className="space-y-3 text-[13px]">
            {ask === "regen" ? <p>Sessions you marked <strong>fixed</strong> ({fixedN}) stay exactly where they are. All other sessions — including any manual moves you did not fix — may be rescheduled by the engine. Published versions are not affected and nothing is published.</p> : <p>The draft (v{tt.version}) and every manual change in it will be discarded. Published timetables are not affected.</p>}
            <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={() => setAsk(null)}>Cancel</button><button type="button" className={ask === "discard" ? `${primary} !bg-red-700` : primary} onClick={() => { const a = ask; setAsk(null); void (a === "regen" ? regen() : discard()); }}>{ask === "regen" ? "Regenerate unfixed" : "Discard draft"}</button></div>
          </div>
        </Overlay>)}
      {add && tt && (
        <Overlay title={`Place ${add.classCode} ${add.subjectCode} (${add.kind.toLowerCase()})`} onClose={() => setAdd(null)}>
          <div className="space-y-3"><div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Day</span><select className={`${input} w-full`} value={add.day} onChange={(e) => setAdd({ ...add, day: e.target.value })}>{days.map((d) => <option key={d} value={d}>{tt.dayNames[d]}</option>)}</select></label>
            <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Start period</span><select className={`${input} w-full`} value={add.start} onChange={(e) => setAdd({ ...add, start: e.target.value })}>{periodNos.map((p) => <option key={p} value={p}>{tt.periods.find((x) => x.number === p)?.label}</option>)}</select></label>
            <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Room</span><select className={`${input} w-full`} value={add.room} onChange={(e) => setAdd({ ...add, room: e.target.value })}><option value="">No room</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}</select></label>
            <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Instructor</span><select className={`${input} w-full`} value={add.faculty} onChange={(e) => setAdd({ ...add, faculty: e.target.value })}><option value="">Choose…</option>{faculty.map((f) => <option key={f.id} value={f.id}>{f.fullName}</option>)}</select></label></div>
            <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={() => setAdd(null)}>Cancel</button><button type="button" className={primary} disabled={!add.faculty} onClick={() => void submitAdd()}>Place session</button></div></div>
        </Overlay>)}
    </TeachingFrame>
  );
};

/* ───────────────────────── Published ───────────────────────── */
export const PublishedPage: React.FC = () => {
  const cfg = useConfig();
  const nav = useNavigate();
  const [tt, setTt] = useState<TtFull | null | undefined>(undefined);
  const [view, setView] = useViewState("nda_tt_published_view");
  const [mode, setMode] = useState<"weekly" | "daily">("weekly");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [daily, setDaily] = useState<{ holiday: string | null; weekday: string; working: boolean; sessions: TtSession[] } | null>(null);
  const [revise, setRevise] = useState(false);
  const classes = useClassInfo();
  const narrow = useNarrow();
  const [dayFocus, setDayFocus] = useState(1);
  const pDays = tt?.workingDays ?? [];
  const pPeriodNos = (tt?.periods ?? []).filter((p) => !p.isBreak).map((p) => p.number);
  const unav = useUnavailability(tt && view.mode === "faculty" ? resolveRef(tt.sessions, view) : null, pDays, pPeriodNos);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => { if (!cfg.semesterId) return; setTt(undefined); api<{ timetable: TtFull | null }>(`/api/v1/timetable/published?semesterId=${cfg.semesterId}`).then((r) => setTt(r.timetable)).catch((e) => setMsg({ kind: "err", text: errorMessage(e) })); }, [cfg.semesterId]);
  useEffect(() => { if (mode === "daily" && cfg.semesterId) api<typeof daily>(`/api/v1/timetable/daily?semesterId=${cfg.semesterId}&date=${date}`).then(setDaily).catch((e) => setMsg({ kind: "err", text: errorMessage(e) })); }, [mode, date, cfg.semesterId]);
  const q = tt ? (() => { const f = filterSessions(tt.sessions, view); const key = view.mode === "class" ? "classGroupId" : view.mode === "faculty" ? "facultyId" : "roomId"; return view.mode === "master" ? "by=master" : `by=${view.mode}&ref=${(f[0]?.[key] ?? "") as string}`; })() : "";
  const startRevision = async () => { try { await api(`/api/v1/timetable/timetables/${tt!.id}/revise`, "POST", { note }); setRevise(false); nav("/timetable/editor"); } catch (e) { setRevise(false); setMsg({ kind: "err", text: errorMessage(e) }); } };
  return (
    <TeachingFrame module="timetable" crumb="Published Timetables" title="Published Timetables" subtitle="The timetable cadets and instructors see — never edited in place" semesters={semProps(cfg)}
      actions={tt ? <><button type="button" className={ghost} onClick={() => window.print()}><Printer className="w-4 h-4" />Print</button><a className={ghost} href={`/api/v1/timetable/timetables/${tt.id}/export?${q}&format=pdf`}><Download className="w-4 h-4" />PDF</a><a className={ghost} href={`/api/v1/timetable/timetables/${tt.id}/export?${q}&format=xlsx`}><Download className="w-4 h-4" />Excel</a><button type="button" className={primary} onClick={() => setRevise(true)}>Start revision</button></> : undefined}>
      <MsgBar m={msg} clear={() => setMsg(null)} />
      {tt === undefined ? <Loading /> : tt === null ? <Notice kind="info">No timetable has been published for this semester. Cadets will see “not published yet”. <Link className="underline" to="/timetable/generate">Generate a draft</Link>.</Notice> : (
        <>
          <div className="flex flex-wrap gap-3"><Stat label="Published version" value={`v${tt.version}`} /><Stat label="Published on" value={tt.publishedAt ? new Date(tt.publishedAt).toLocaleDateString() : "—"} /><Stat label="Sessions" value={tt.sessions.length} />{tt.revisionNote && <Stat label="Revision note" value={<span className="text-[13px] font-sans font-medium">{tt.revisionNote}</span>} />}</div>
          <div className="flex flex-wrap items-center gap-3 print:hidden"><div role="group" aria-label="Weekly or daily" className="flex"><button type="button" aria-pressed={mode === "weekly"} className={mode === "weekly" ? primary : ghost} onClick={() => setMode("weekly")}>Weekly</button><button type="button" aria-pressed={mode === "daily"} className={`ml-1 ${mode === "daily" ? primary : ghost}`} onClick={() => setMode("daily")}><CalendarClock className="w-4 h-4" />Daily</button></div>
            {mode === "weekly" ? <ViewBar sessions={tt.sessions} value={view} onChange={setView} classes={classes} /> : <input type="date" aria-label="Date" className={input} value={date} onChange={(e) => setDate(e.target.value)} />}</div>
          {mode === "weekly" ? (
            <>
              <ViewContext view={view} all={tt.sessions} periods={tt.periods} days={pDays} classes={classes} rooms={cfg.config?.rooms ?? []} meta={{ academicYear: cfg.semester?.academicYear.label, semester: cfg.semester?.label, version: tt.version, status: "PUBLISHED" }} unavailable={view.mode === "faculty" ? unav : undefined} />
              {narrow && pDays.length > 1 && view.mode !== "master" && <DayTabs days={pDays} dayNames={tt.dayNames} value={pDays.includes(dayFocus) ? dayFocus : pDays[0]!} onChange={setDayFocus} />}
              {view.mode === "master" ? <><MasterOverview sessions={tt.sessions} periods={tt.periods} days={pDays} dayNames={tt.dayNames} classes={classes} /><p className="text-[11.5px] text-[#8C7A6B]">The PDF/Excel export of the master overview lists every class; for a readable printed timetable export a single class, instructor or room.</p></>
                : <TimetableGrid sessions={filterSessions(tt.sessions, view)} periods={tt.periods} days={narrow ? [pDays.includes(dayFocus) ? dayFocus : pDays[0]!] : pDays} dayNames={tt.dayNames} mode={view.mode} unavailable={view.mode === "faculty" ? unav.cells : undefined} />}
            </>) : !daily ? <Loading /> : (
            <section className={`${card} p-4`}><h2 className="font-serif font-bold text-[#3D0D19]">{daily.weekday}, {date}</h2>
              {daily.holiday ? <p className="text-[13px] mt-2">Holiday: <strong>{daily.holiday}</strong> — no classes.</p> : !daily.working ? <p className="text-[13px] mt-2">Not a working day.</p> : (
                <ul className="mt-2 space-y-1.5 text-[13px]">{daily.sessions.sort((a, b) => a.startPeriod - b.startPeriod).map((s) => <li key={s.id} className="flex gap-3 border-b border-[#F0E6D8] pb-1"><span className="font-mono w-28">{s.startTime}–{s.endTime}</span><span><strong>{s.subjectCode}</strong> {s.subjectName} ({s.kind.toLowerCase()}) — {s.classCode}, {s.facultyName}, {s.roomCode ?? "no room"}</span></li>)}{daily.sessions.length === 0 && <li>No sessions.</li>}</ul>)}</section>)}
        </>)}
      {revise && <Overlay title="Start a controlled revision" subtitle="A copy of the published timetable becomes a draft; the published version stays live until the revision is published" onClose={() => setRevise(false)}>
        <div className="space-y-3"><label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Reason for revision (recorded in history)</span><input className={`${input} w-full`} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="flex justify-end gap-2"><button type="button" className={ghost} onClick={() => setRevise(false)}>Cancel</button><button type="button" className={primary} disabled={note.trim().length < 5} onClick={() => void startRevision()}>Create revision draft</button></div></div></Overlay>}
    </TeachingFrame>
  );
};

/* ───────────────────────── History & conflicts ───────────────────────── */
export const HistoryPage: React.FC = () => {
  const cfg = useConfig();
  const [items, setItems] = useState<(TtView & { sessions: number; createdBy: string | null; publishedBy: string | null })[] | null>(null);
  const [val, setVal] = useState<{ id: string; v: Validation } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => { if (!cfg.semesterId) return; setItems(null); setVal(null); api<{ items: NonNullable<typeof items> }>(`/api/v1/timetable/timetables?semesterId=${cfg.semesterId}`).then((r) => setItems(r.items)).catch((e) => setMsg({ kind: "err", text: errorMessage(e) })); }, [cfg.semesterId]);
  const check = async (id: string) => { try { setVal({ id, v: await api<Validation>(`/api/v1/timetable/timetables/${id}/validate`, "POST") }); } catch (e) { setMsg({ kind: "err", text: errorMessage(e) }); } };
  const fmt = (s: string | null) => (s ? new Date(s).toLocaleString() : "—");
  const ex = val?.v.warnings.filter((w) => w.code === "EXAM_CLASH") ?? [];
  return (
    <TeachingFrame module="timetable" crumb="History & Conflicts" title="History & Conflicts" subtitle="Every timetable version, who published it, and conflicts with holidays and examinations" semesters={semProps(cfg)}>
      <MsgBar m={msg} clear={() => setMsg(null)} />
      {!items ? <Loading /> : (
        <section className={`${card} overflow-x-auto`}><table className="w-full border-collapse"><thead><tr><th className={th}>Version</th><th className={th}>Status</th><th className={th}>Sessions</th><th className={th}>Created</th><th className={th}>Published</th><th className={th}>Revision note</th><th className={th}></th></tr></thead>
          <tbody>{items.map((t) => <tr key={t.id}><td className={td}>v{t.version} — {t.name}</td><td className={td}>{t.status}</td><td className={td}>{t.sessions}</td><td className={td}>{fmt(t.createdAt)} by {t.createdBy ?? "—"}</td><td className={td}>{t.publishedAt ? `${fmt(t.publishedAt)} by ${t.publishedBy ?? "—"}` : "—"}</td><td className={td}>{t.revisionNote ?? "—"}</td>
            <td className={td}>{(t.status === "PUBLISHED" || t.status === "DRAFT") && <button type="button" className={ghost} onClick={() => void check(t.id)}>Check conflicts</button>}</td></tr>)}
            {items.length === 0 && <tr><td className={td} colSpan={7}>No timetable has been generated for this semester.</td></tr>}</tbody></table></section>)}
      {val && (
        <section className={`${card} p-4 space-y-2`} aria-label="Conflict report"><h2 className="font-serif font-bold text-[#3D0D19]">Conflict report</h2>
          <p className="text-[13px]">{val.v.errors.length} hard conflict(s) · {ex.length} examination clash(es) · {val.v.warnings.filter((w) => w.code === "HOLIDAY").length} holiday(s) affecting sessions · {val.v.coverage.missing.length} unscheduled component(s)</p>
          <ul className="text-[13px] space-y-1 max-h-96 overflow-y-auto">{val.v.errors.map((e, i) => <li key={`e${i}`} className="text-red-800">● {e.message}</li>)}{val.v.warnings.map((w, i) => <li key={`w${i}`} className={w.severity === "INFO" ? "text-[#6B5B51]" : "text-amber-900"}>○ {w.message}</li>)}{val.v.errors.length + val.v.warnings.length === 0 && <li className="text-emerald-800">No conflicts found.</li>}</ul>
          <p className="text-[11.5px] text-[#8C7A6B]">Examination clashes are reported, never hidden. A published timetable is not changed automatically: use a controlled revision to move affected sessions.</p></section>)}
    </TeachingFrame>
  );
};

export type { Config };
