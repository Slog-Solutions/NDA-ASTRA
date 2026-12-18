import React, { useEffect, useState } from "react";
import { Info, Loader2 } from "lucide-react";
import { apiRequest, errorMessage } from "../../../lib/api";
import { subjectColour } from "../../teaching/kit";

const card = "bg-[#FCF9F5] rounded-2xl border border-[#E8DEC8] shadow-sm";
const Note: React.FC<{ title: string; text: string }> = ({ title, text }) => (
  <div className={`${card} p-8 text-center space-y-2`}><Info className="w-8 h-8 text-[#7A1526]/70 mx-auto" /><h3 className="text-sm font-serif font-bold text-[#2A1810]">{title}</h3><p className="text-xs text-[#7A6451] max-w-md mx-auto">{text}</p></div>
);
function useGet<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { apiRequest<T>(url).then(setData).catch((e) => setErr(errorMessage(e))); }, [url]);
  return { data, err };
}
const Wait: React.FC = () => <div className={`${card} p-10 text-center`}><Loader2 className="w-7 h-7 animate-spin text-[#7A1526] mx-auto" /></div>;
const Err: React.FC<{ m: string }> = ({ m }) => <div role="alert" className={`${card} p-5 text-xs text-red-700`}>{m}</div>;

interface Subj { id: string; code: string; name: string; credits: number; isElective: boolean; instructors: { name: string; rank: string | null; covers: string }[]; theorySessionsPerWeek: number | null; practicalSessionsPerWeek: number | null; hasPractical: boolean | null }
export const MySubjects: React.FC = () => {
  const { data, err } = useGet<{ available: boolean; reason: string | null; class: { code: string; name: string } | null; semester: { label: string } | null; basis?: string; subjects: Subj[] }>("/api/v1/portal/subjects");
  if (err) return <Err m={err} />;
  if (!data) return <Wait />;
  if (!data.available || data.subjects.length === 0) return <Note title="My Subjects" text={data.reason ?? "No subjects have been published for your class yet."} />;
  return (
    <div className="space-y-3">
      <p className="text-xs text-[#7A6451]">{data.class?.code} · {data.semester?.label} · {data.basis}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {data.subjects.map((s) => { const [bg, fg] = subjectColour(s.code); return (
          <article key={s.id} className={`${card} p-4 border-l-4`} style={{ borderLeftColor: fg }}>
            <div className="flex items-start justify-between gap-2"><div><span className="font-mono text-xs px-1.5 py-0.5 rounded" style={{ background: bg, color: fg }}>{s.code}</span><h3 className="font-serif font-bold text-[#2A1810] mt-1">{s.name}</h3></div><div className="text-right text-xs text-[#7A6451]"><span className="block text-lg font-serif font-bold text-[#7A1526]">{s.credits}</span>credits{s.isElective && <span className="block">Elective</span>}</div></div>
            <p className="text-xs text-[#7A6451] mt-2">Instructor: {s.instructors.length ? s.instructors.map((i) => `${i.rank ? i.rank + " " : ""}${i.name}`).join(", ") : "not yet assigned"}</p>
            <p className="text-xs text-[#7A6451]">{s.theorySessionsPerWeek === null ? "Weekly sessions not yet configured" : `${s.theorySessionsPerWeek} theory session(s) per week${s.hasPractical ? `, ${s.practicalSessionsPerWeek} practical` : ", no practical"}`}</p>
          </article>); })}
      </div>
    </div>
  );
};

interface Sess { dayOfWeek: number; day: string; startPeriod: number; periods: number; kind: string; startTime: string | null; endTime: string | null; subjectCode: string; subjectName: string; faculty: string | null; room: string | null }
interface Tt { published: boolean; reason?: string; version?: number; publishedAt?: string; class?: { code: string; name: string }; workingDays?: number[]; periods?: { number: number; label: string; startTime: string; endTime: string; isBreak: boolean }[]; today?: { date: string; weekday: string; holiday: string | null; sessions: Sess[] }; sessions: Sess[] }
const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SessionCard: React.FC<{ s: Sess }> = ({ s }) => { const [bg, fg] = subjectColour(s.subjectCode); return (
  <div className="rounded-lg px-2.5 py-2 text-xs border-l-4" style={{ background: bg, borderLeftColor: fg }}>
    <div className="flex justify-between gap-2"><span className="font-bold" style={{ color: fg }}>{s.subjectCode}{s.kind === "PRACTICAL" ? " · Practical" : ""}</span><span className="font-mono text-[#6B5B51]">{s.startTime}–{s.endTime}</span></div>
    <div className="text-[#2A1810]">{s.subjectName}</div><div className="text-[#6B5B51]">{s.faculty ?? "Instructor to be announced"} · {s.room ?? "Room to be announced"}</div>
  </div>); };

export const MyTimetable: React.FC = () => {
  const { data, err } = useGet<Tt>("/api/v1/portal/timetable");
  if (err) return <Err m={err} />;
  if (!data) return <Wait />;
  if (!data.published) return <Note title="My Timetable" text={data.reason ?? "Your class timetable will appear here once it is published."} />;
  const days = data.workingDays ?? [];
  const periods = data.periods ?? [];
  return (
    <div className="space-y-4">
      <p className="text-xs text-[#7A6451]">Class {data.class?.code} · Published timetable version {data.version}{data.publishedAt ? `, published ${new Date(data.publishedAt).toLocaleDateString()}` : ""}</p>
      <section aria-label="Today's classes" className={`${card} p-4`}>
        <h3 className="font-serif font-bold text-[#2A1810] mb-2">Today — {data.today?.weekday}, {data.today?.date}</h3>
        {data.today?.holiday ? <p className="text-sm text-[#7A6451]">Holiday: {data.today.holiday}. No classes.</p> : (data.today?.sessions.length ?? 0) === 0 ? <p className="text-sm text-[#7A6451]">No classes today.</p> : <div className="space-y-2">{data.today!.sessions.map((s, i) => <SessionCard key={i} s={s} />)}</div>}
      </section>
      {/* weekly: a table on wide screens, a per-day list on phones */}
      <section aria-label="Weekly timetable" className="hidden md:block overflow-x-auto"><table className="w-full border-collapse text-xs bg-white rounded-xl overflow-hidden"><thead><tr><th className="text-left p-2 bg-[#FAF6EE] border-b border-[#E8DEC8]">Period</th>{days.map((d) => <th key={d} className="p-2 bg-[#FAF6EE] border-b border-[#E8DEC8]">{DAYS[d]}</th>)}</tr></thead>
        <tbody>{periods.map((p) => <tr key={p.number}><th scope="row" className="text-left p-2 border-b border-[#F0E6D8] whitespace-nowrap">{p.label}<span className="block font-normal text-[#8C7A6B]">{p.startTime}–{p.endTime}</span></th>{days.map((d) => p.isBreak ? <td key={d} className="bg-stone-100 text-center text-stone-500 border-b border-[#F0E6D8]">Break</td> : <td key={d} className="p-1 align-top border-b border-[#F0E6D8]">{data.sessions.filter((s) => s.dayOfWeek === d && p.number >= s.startPeriod && p.number < s.startPeriod + s.periods).map((s, i) => p.number === s.startPeriod ? <SessionCard key={i} s={s} /> : <div key={i} className="text-[11px] text-[#8C7A6B] px-2">↳ {s.subjectCode} continues</div>)}</td>)}</tr>)}</tbody></table></section>
      <section aria-label="Weekly timetable by day" className="md:hidden space-y-3">{days.map((d) => <div key={d} className={`${card} p-3`}><h4 className="font-serif font-bold text-[#2A1810] mb-2">{DAYS[d]}</h4><div className="space-y-2">{data.sessions.filter((s) => s.dayOfWeek === d).map((s, i) => <SessionCard key={i} s={s} />)}{data.sessions.every((s) => s.dayOfWeek !== d) && <p className="text-xs text-[#7A6451]">No classes.</p>}</div></div>)}</section>
    </div>
  );
};

interface Exam { id: string; title: string; examType: string; subject: { code: string; name: string } | null; startsAt: string; endsAt: string; venue: string | null; upcoming: boolean }
export const MyExams: React.FC = () => {
  const { data, err } = useGet<{ items: Exam[]; reason?: string }>("/api/v1/portal/examinations");
  if (err) return <Err m={err} />;
  if (!data) return <Wait />;
  if (data.items.length === 0) return <Note title="Examination Schedule" text={data.reason ?? "No examination schedule has been published for your class yet."} />;
  return <div className="space-y-2">{data.items.map((e) => <div key={e.id} className={`${card} p-3 flex flex-wrap justify-between gap-2 ${e.upcoming ? "" : "opacity-60"}`}><div><div className="font-semibold text-[#2A1810]">{e.title}</div><div className="text-xs text-[#7A6451]">{e.examType}{e.subject ? ` · ${e.subject.code} ${e.subject.name}` : ""}{e.venue ? ` · ${e.venue}` : ""}</div></div><div className="text-xs text-right text-[#2A1810]">{new Date(e.startsAt).toLocaleString()}<br />to {new Date(e.endsAt).toLocaleString()}{!e.upcoming && " (completed)"}</div></div>)}</div>;
};

interface Dash { class: { code: string; name: string; semester: string | null } | null; upcomingExaminations: { id: string; title: string; subject: { code: string; name: string } | null; startsAt: string; endsAt: string; venue: string | null }[]; results: { published: boolean; unlocked: boolean } }
export const HomeAcademics: React.FC = () => {
  const dash = useGet<Dash>("/api/v1/portal/academics");
  const tt = useGet<Tt>("/api/v1/portal/timetable");
  if (dash.err) return <Err m={dash.err} />;
  if (!dash.data) return <Wait />;
  const d = dash.data;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <section className={`${card} p-4`} aria-label="My class"><h3 className="font-serif font-bold text-[#2A1810]">My class</h3><p className="text-sm mt-1">{d.class ? `${d.class.code} — ${d.class.name}${d.class.semester ? ` (${d.class.semester})` : ""}` : "You have not been allotted to a class yet."}</p></section>
      <section className={`${card} p-4`} aria-label="Results availability"><h3 className="font-serif font-bold text-[#2A1810]">Results</h3><p className="text-sm mt-1">{!d.results.published ? "No result has been published for you yet." : d.results.unlocked ? "Your published result is available under My Results." : "A published result is waiting. Enter the access key you were given to view it."}</p></section>
      <section className={`${card} p-4 md:col-span-2`} aria-label="Today's classes"><h3 className="font-serif font-bold text-[#2A1810] mb-2">Today's classes</h3>
        {!tt.data ? <p className="text-xs text-[#7A6451]">Loading…</p> : !tt.data.published ? <p className="text-sm text-[#7A6451]">{tt.data.reason ?? "No timetable has been published yet."}</p> : tt.data.today?.holiday ? <p className="text-sm">Holiday: {tt.data.today.holiday}</p> : tt.data.today?.sessions.length ? <div className="grid sm:grid-cols-2 gap-2">{tt.data.today.sessions.map((s, i) => <SessionCard key={i} s={s} />)}</div> : <p className="text-sm text-[#7A6451]">No classes today.</p>}</section>
      <section className={`${card} p-4 md:col-span-2`} aria-label="Upcoming examinations"><h3 className="font-serif font-bold text-[#2A1810] mb-2">Upcoming examinations</h3>
        {d.upcomingExaminations.length === 0 ? <p className="text-sm text-[#7A6451]">None published.</p> : <ul className="text-sm space-y-1">{d.upcomingExaminations.map((e) => <li key={e.id}>{new Date(e.startsAt).toLocaleString()} — {e.title}{e.subject ? ` (${e.subject.code})` : ""}{e.venue ? `, ${e.venue}` : ""}</li>)}</ul>}</section>
    </div>
  );
};
