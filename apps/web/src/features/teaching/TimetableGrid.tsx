import React, { useState } from "react";
import { Lock } from "lucide-react";
import { subjectColour, th } from "./kit";

export interface TtSession {
  id: string; classGroupId: string; classCode: string; subjectId: string; subjectCode: string; subjectName: string; facultyId: string; facultyName: string;
  roomId: string | null; roomCode: string | null; dayOfWeek: number; startPeriod: number; periods: number; kind: "THEORY" | "PRACTICAL"; locked: boolean; startTime: string | null; endTime: string | null;
}
export interface TtPeriod { number: number; label: string; startTime: string; endTime: string; isBreak: boolean }
export type ViewMode = "class" | "faculty" | "room" | "master";

/** Calendar-style weekly grid: days are columns, configured teaching periods are rows. A practical spanning consecutive periods is one block. */
export const TimetableGrid: React.FC<{
  sessions: TtSession[]; periods: TtPeriod[]; days: number[]; dayNames: string[]; mode: ViewMode;
  selectedId?: string | null; conflictIds?: Set<string>; onSelect?: (s: TtSession) => void;
  onDropSession?: (sessionId: string, day: number, period: number) => void;
}> = ({ sessions, periods, days, dayNames, mode, selectedId, conflictIds, onSelect, onDropSession }) => {
  const [dragOver, setDragOver] = useState<string | null>(null);
  const skip = new Map<number, number>(); // day -> rows still covered by a rowSpan
  const label = (s: TtSession) => (mode === "faculty" ? s.classCode : mode === "class" ? s.facultyName : `${s.classCode} · ${s.facultyName}`);
  const chip = (s: TtSession, cont: boolean) => {
    const [bg, fg] = subjectColour(s.subjectCode);
    const bad = conflictIds?.has(s.id);
    return (
      <button type="button" key={s.id + (cont ? "c" : "")} draggable={!!onDropSession && !s.locked && !cont} onDragStart={(e) => { e.dataTransfer.setData("text/plain", s.id); e.dataTransfer.effectAllowed = "move"; }}
        onClick={() => onSelect?.(s)} aria-pressed={selectedId === s.id}
        aria-label={`${s.subjectCode} ${s.subjectName}, ${s.kind.toLowerCase()}, ${s.facultyName}, class ${s.classCode}${s.roomCode ? `, room ${s.roomCode}` : ""}, ${dayNames[s.dayOfWeek]} ${s.startTime ?? ""}–${s.endTime ?? ""}${s.locked ? ", fixed" : ""}`}
        className={`w-full text-left rounded-md px-2 py-1.5 text-[11.5px] leading-snug border-l-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] ${selectedId === s.id ? "ring-2 ring-[#7A1526]" : ""} ${bad ? "ring-2 ring-red-600" : ""} ${cont ? "opacity-70" : ""}`}
        style={{ background: bg, color: "#231A17", borderLeftColor: fg }}>
        <span className="flex items-center justify-between gap-1"><span className="font-bold" style={{ color: fg }}>{s.subjectCode}{s.kind === "PRACTICAL" ? " · Practical" : ""}</span>{s.locked && <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />}</span>
        {!cont && <><span className="block truncate" title={s.subjectName}>{s.subjectName}</span><span className="block truncate">{label(s)}</span><span className="block text-[#6B5B51]">{s.roomCode ?? "No room"} · {s.startTime}–{s.endTime}</span></>}
        {cont && <span className="block">(continued)</span>}
      </button>
    );
  };
  return (
    <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] bg-white">
      <table className="w-full border-collapse table-fixed min-w-[760px]" aria-label="Weekly timetable">
        <thead><tr><th className={`${th} w-[120px]`}>Period</th>{days.map((d) => <th key={d} className={`${th} text-center`}>{dayNames[d]}</th>)}</tr></thead>
        <tbody>
          {periods.map((p) => (
            <tr key={p.number}>
              <th scope="row" className="text-left px-3 py-2 bg-[#FAF6EE] border-b border-r border-[#F0E6D8] text-[12px] font-semibold align-top whitespace-nowrap">{p.label}<span className="block text-[11px] font-normal text-[#8C7A6B]">{p.startTime}–{p.endTime}</span></th>
              {days.map((d) => {
                const left = skip.get(d) ?? 0;
                if (left > 0) { skip.set(d, left - 1); return null; }
                if (p.isBreak) return <td key={d} className="bg-stone-100 text-center text-[11px] text-stone-500 border-b border-[#F0E6D8]">Break</td>;
                const here = sessions.filter((s) => s.dayOfWeek === d && s.startPeriod === p.number);
                const cont = mode === "master" ? sessions.filter((s) => s.dayOfWeek === d && s.startPeriod < p.number && p.number < s.startPeriod + s.periods) : [];
                const span = mode !== "master" && here.length === 1 ? here[0]!.periods : 1;
                if (span > 1) skip.set(d, span - 1);
                const key = `${d}|${p.number}`;
                return (
                  <td key={d} rowSpan={span} className={`align-top p-1 border-b border-r border-[#F0E6D8] ${dragOver === key ? "bg-[#FFF3D6]" : ""}`}
                    onDragOver={onDropSession ? (e) => { e.preventDefault(); setDragOver(key); } : undefined} onDragLeave={() => setDragOver(null)}
                    onDrop={onDropSession ? (e) => { e.preventDefault(); setDragOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) onDropSession(id, d, p.number); } : undefined}>
                    <div className="flex flex-col gap-1 min-h-[52px]">{here.map((s) => chip(s, false))}{cont.map((s) => chip(s, true))}</div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const useViewState = (key: string) => {
  const [v, setV] = useState<{ mode: ViewMode; ref: string }>(() => { try { return JSON.parse(sessionStorage.getItem(key) ?? "") as { mode: ViewMode; ref: string }; } catch { return { mode: "master", ref: "" }; } });
  const set = (n: { mode: ViewMode; ref: string }) => { sessionStorage.setItem(key, JSON.stringify(n)); setV(n); };
  return [v, set] as const;
};

/** View selector with sensible defaults: the first class/faculty/room is chosen automatically, so no mandatory filtering. */
export const ViewBar: React.FC<{ sessions: TtSession[]; value: { mode: ViewMode; ref: string }; onChange: (v: { mode: ViewMode; ref: string }) => void; extra?: React.ReactNode }> = ({ sessions, value, onChange, extra }) => {
  const opts = (m: ViewMode) => {
    const map = new Map<string, string>();
    for (const s of sessions) { if (m === "class") map.set(s.classGroupId, s.classCode); else if (m === "faculty") map.set(s.facultyId, s.facultyName); else if (m === "room" && s.roomId) map.set(s.roomId, s.roomCode ?? s.roomId); }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  };
  const o = value.mode === "master" ? [] : opts(value.mode);
  const ref = value.mode === "master" ? "" : o.some(([id]) => id === value.ref) ? value.ref : o[0]?.[0] ?? "";
  const sel = "h-9 rounded-lg bg-white border border-[#D5C6B5] px-2.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#C5A059]/40";
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Timetable view">
      {(["master", "class", "faculty", "room"] as ViewMode[]).map((m) => (
        <button key={m} type="button" aria-pressed={value.mode === m} onClick={() => onChange({ mode: m, ref: "" })} className={`h-9 px-3 rounded-lg text-[13px] font-semibold border ${value.mode === m ? "bg-[#7A1526] text-white border-[#7A1526]" : "bg-white text-[#3D2C28] border-[#D5C6B5] hover:bg-[#FCF9F5]"}`}>{m === "master" ? "Master" : m === "class" ? "Class-wise" : m === "faculty" ? "Faculty-wise" : "Room-wise"}</button>
      ))}
      {value.mode !== "master" && <select aria-label={`Choose ${value.mode}`} className={`${sel} min-w-[220px]`} value={ref} onChange={(e) => onChange({ mode: value.mode, ref: e.target.value })}>{o.map(([id, name]) => <option key={id} value={id}>{name}</option>)}{o.length === 0 && <option value="">None scheduled</option>}</select>}
      {extra}
    </div>
  );
};

export const filterSessions = (sessions: TtSession[], v: { mode: ViewMode; ref: string }) => {
  if (v.mode === "master") return sessions;
  const key = v.mode === "class" ? "classGroupId" : v.mode === "faculty" ? "facultyId" : "roomId";
  const nameOf = (s: TtSession) => (v.mode === "class" ? s.classCode : v.mode === "faculty" ? s.facultyName : s.roomCode ?? "");
  const opts = new Map<string, string>();
  for (const s of sessions) if (s[key]) opts.set(String(s[key]), nameOf(s));
  const first = [...opts.entries()].sort((a, b) => a[1].localeCompare(b[1]))[0]?.[0];
  const ref = v.ref && opts.has(v.ref) ? v.ref : first;
  return sessions.filter((s) => s[key] === ref);
};
