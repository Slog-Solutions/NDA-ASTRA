import React, { useEffect, useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { subjectColour, card, input, type Room } from "./kit";
import { courseLabel, type ClassInfo } from "./AllocationParts";

export interface TtSession {
  id: string; classGroupId: string; classCode: string; subjectId: string; subjectCode: string; subjectName: string; facultyId: string; facultyName: string;
  roomId: string | null; roomCode: string | null; dayOfWeek: number; startPeriod: number; periods: number; kind: "THEORY" | "PRACTICAL"; locked: boolean; startTime: string | null; endTime: string | null;
}
export interface TtPeriod { number: number; label: string; startTime: string; endTime: string; isBreak: boolean }
export type ViewMode = "class" | "faculty" | "room" | "master";

/** True below the tablet breakpoint: the calendar then shows one day at a time. */
export const useNarrow = () => {
  const q = "(max-width: 767px)";
  const [n, setN] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const f = () => setN(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return n;
};

/** Calendar-style weekly grid for ONE class, instructor or room: days are columns, configured periods are rows, breaks are full-width bands.
 *  A practical spanning consecutive periods is rendered as a single continuous block. */
export const TimetableGrid: React.FC<{
  sessions: TtSession[]; periods: TtPeriod[]; days: number[]; dayNames: string[]; mode: Exclude<ViewMode, "master">;
  selectedId?: string | null; conflictIds?: Set<string>; unavailable?: Set<string>; onSelect?: (s: TtSession) => void;
  onDropSession?: (sessionId: string, day: number, period: number) => void;
}> = ({ sessions, periods, days, dayNames, mode, selectedId, conflictIds, unavailable, onSelect, onDropSession }) => {
  const [dragOver, setDragOver] = useState<string | null>(null);
  const skip = new Map<number, number>(); // day -> rows still covered by a rowSpan
  const sub = (s: TtSession) => (mode === "faculty" ? s.classCode : mode === "class" ? s.facultyName : `${s.classCode} · ${s.facultyName}`);
  const chip = (s: TtSession) => {
    const [bg, fg] = subjectColour(s.subjectCode);
    const bad = conflictIds?.has(s.id);
    const last = periods.filter((p) => !p.isBreak && p.number >= s.startPeriod && p.number < s.startPeriod + s.periods).slice(-1)[0];
    return (
      <button type="button" key={s.id} draggable={!!onDropSession && !s.locked} onDragStart={(e) => { e.dataTransfer.setData("text/plain", s.id); e.dataTransfer.effectAllowed = "move"; }}
        onClick={() => onSelect?.(s)} aria-pressed={selectedId === s.id}
        aria-label={`${s.subjectCode} ${s.subjectName}, ${s.kind.toLowerCase()}${s.periods > 1 ? `, ${s.periods} periods` : ""}, ${s.facultyName}, class ${s.classCode}${s.roomCode ? `, room ${s.roomCode}` : ""}, ${dayNames[s.dayOfWeek]} ${s.startTime ?? ""}–${last?.endTime ?? s.endTime ?? ""}${s.locked ? ", fixed" : ""}${bad ? ", has a conflict" : ""}`}
        className={`w-full h-full min-h-[44px] text-left rounded-md px-2 py-1 text-[11.5px] leading-tight border-l-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] ${selectedId === s.id ? "ring-2 ring-[#7A1526]" : ""} ${bad ? "ring-2 ring-red-600" : ""}`}
        style={{ background: bg, color: "#231A17", borderLeftColor: fg }}>
        <span className="flex items-center justify-between gap-1"><span className="font-bold truncate" style={{ color: fg }}>{s.subjectCode}</span>
          <span className="flex items-center gap-1 shrink-0">{s.kind === "PRACTICAL" && <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: fg }}>Practical{s.periods > 1 ? ` · ${s.periods}p` : ""}</span>}{s.locked && <Lock className="w-3 h-3" aria-label="Fixed" />}</span></span>
        <span className="block truncate font-medium" title={s.subjectName}>{s.subjectName}</span>
        <span className="block truncate">{sub(s)}</span>
        <span className="block text-[#6B5B51] truncate">{s.roomCode ?? "No room"}{s.periods > 1 ? ` · ${s.startTime}–${last?.endTime ?? s.endTime}` : ""}</span>
      </button>
    );
  };
  return (
    <div className="max-h-[calc(100vh-250px)] min-h-[320px] overflow-auto rounded-xl border border-[#E8DDCE] bg-white" tabIndex={0} aria-label="Timetable (scrollable)">
      <table className={`w-full border-collapse table-fixed ${days.length > 1 ? "min-w-[820px]" : ""}`} aria-label="Weekly timetable">
        <thead className="sticky top-0 z-[3]"><tr><th scope="col" className="w-[104px] sticky left-0 z-[4] text-left px-3 py-2 bg-[#F3E9D6] border-b border-r border-[#E8DDCE] text-[11.5px] font-bold uppercase tracking-wide text-[#6B5B51]">Period</th>{days.map((d) => <th scope="col" key={d} className="text-center px-3 py-2 bg-[#F3E9D6] border-b border-[#E8DDCE] text-[12.5px] font-bold text-[#3D0D19]">{dayNames[d]}</th>)}</tr></thead>
        <tbody>
          {periods.map((p) => {
            if (p.isBreak) return <tr key={p.number}><th scope="row" className="sticky left-0 z-[1] text-left px-3 py-1 bg-[#EFE9DE] border-b border-r border-[#E8DDCE] text-[11px] font-bold text-[#6B5B51] whitespace-nowrap">{p.label}<span className="block font-normal text-[10.5px]">{p.startTime}–{p.endTime}</span></th><td colSpan={days.length} className="bg-[#EFE9DE] text-center text-[11px] font-semibold tracking-wide uppercase text-[#8C7A6B] border-b border-[#E8DDCE]">{p.label}</td></tr>;
            return (
              <tr key={p.number}>
                <th scope="row" className="sticky left-0 z-[1] text-left px-3 py-1.5 bg-[#FAF6EE] border-b border-r border-[#F0E6D8] text-[12px] font-semibold align-top whitespace-nowrap">{p.label}<span className="block text-[11px] font-normal text-[#8C7A6B]">{p.startTime}–{p.endTime}</span></th>
                {days.map((d) => {
                  const left = skip.get(d) ?? 0;
                  if (left > 0) { skip.set(d, left - 1); return null; }
                  const here = sessions.filter((s) => s.dayOfWeek === d && s.startPeriod === p.number);
                  // a practical never crosses a break, so the covered rows are consecutive teaching rows
                  let rows = 1;
                  if (here.length >= 1 && here[0]!.periods > 1) { let n = 0; rows = 0; for (const x of periods) { if (x.number < p.number) continue; if (n >= here[0]!.periods) break; rows++; if (!x.isBreak) n++; } rows = Math.max(1, rows); skip.set(d, rows - 1); }
                  const key = `${d}|${p.number}`; const un = unavailable?.has(key);
                  return (
                    <td key={d} rowSpan={rows} className={`align-top p-1 border-b border-r border-[#F0E6D8] ${dragOver === key ? "bg-[#FFF3D6]" : ""} ${un && here.length === 0 ? "bg-[repeating-linear-gradient(45deg,#F3EDE3,#F3EDE3_6px,#EAE0D0_6px,#EAE0D0_12px)]" : ""}`}
                      onDragOver={onDropSession ? (e) => { e.preventDefault(); setDragOver(key); } : undefined} onDragLeave={() => setDragOver(null)}
                      onDrop={onDropSession ? (e) => { e.preventDefault(); setDragOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) onDropSession(id, d, p.number); } : undefined}>
                      {here.length === 0 ? <div className="min-h-[44px] flex items-center justify-center text-[11px] text-[#B8A998]">{un ? <span className="font-semibold text-[#6B5B51]">Unavailable</span> : mode === "class" ? "—" : "Free"}</div> : <div className="h-full flex flex-col gap-1">{here.map((s) => chip(s))}</div>}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

/** Compact all-class overview for ONE day: a row per class group (grouped by course), a column per teaching period. */
export const MasterOverview: React.FC<{
  sessions: TtSession[]; periods: TtPeriod[]; days: number[]; dayNames: string[]; classes: Map<string, ClassInfo>;
  selectedId?: string | null; conflictIds?: Set<string>; onSelect?: (s: TtSession) => void;
}> = ({ sessions, periods, days, dayNames, classes, selectedId, conflictIds, onSelect }) => {
  const [day, setDay] = useState<number>(days[0] ?? 1);
  const [q, setQ] = useState("");
  useEffect(() => { if (!days.includes(day) && days.length) setDay(days[0]!); }, [days, day]);
  const teach = periods.filter((p) => !p.isBreak);
  const rows = useMemo(() => {
    const m = new Map<string, { id: string; code: string }>();
    for (const s of sessions) m.set(s.classGroupId, { id: s.classGroupId, code: s.classCode });
    return [...m.values()].map((r) => ({ ...r, info: classes.get(r.id) })).filter((r) => !q || `${r.code} ${r.info?.name ?? ""} ${courseLabel(r.info)}`.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => courseLabel(a.info).localeCompare(courseLabel(b.info)) || a.code.localeCompare(b.code));
  }, [sessions, classes, q]);
  const todays = sessions.filter((s) => s.dayOfWeek === day);
  const classCount = new Set(sessions.map((s) => s.classGroupId)).size;
  return (
    <section className={`${card} min-w-0`} aria-label="Master overview">
      <div className="p-3 flex flex-wrap items-end gap-3 border-b border-[#F0E6D8]">
        <div role="tablist" aria-label="Day" className="inline-flex rounded-lg overflow-hidden border border-[#D5C6B5]">
          {days.map((d, i) => <button key={d} type="button" role="tab" aria-selected={day === d} onClick={() => setDay(d)} className={`h-9 px-3 text-[13px] font-semibold ${i ? "border-l border-[#D5C6B5]" : ""} ${day === d ? "bg-[#7A1526] text-white" : "bg-white text-[#3D2C28] hover:bg-[#FCF9F5]"}`}>{dayNames[d]}</button>)}
        </div>
        <label className="block"><span className="block text-[11px] font-semibold uppercase tracking-wide text-[#6B5B51] mb-0.5">Find class</span><input aria-label="Find class" className={`${input} w-56`} placeholder="Class code, name or course" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <p className="text-[12px] text-[#6B5B51] ml-auto">{classCount} class group(s) · {todays.length} session(s) on {dayNames[day]}. Select a cell for details. “·” = free.</p>
      </div>
      <div className="max-h-[calc(100vh-300px)] min-h-[260px] overflow-auto" tabIndex={0} aria-label="Master overview (scrollable)">
        <table className="border-collapse text-[11.5px] min-w-full">
          <thead className="sticky top-0 z-[3]"><tr><th scope="col" className="sticky left-0 z-[4] min-w-[170px] text-left px-3 py-2 bg-[#F3E9D6] border-b border-r border-[#E8DDCE] text-[11.5px] font-bold uppercase tracking-wide text-[#6B5B51]">Class group</th>
            {teach.map((p) => { const used = new Set(todays.filter((s) => p.number >= s.startPeriod && p.number < s.startPeriod + s.periods).map((s) => s.classGroupId)).size; return <th scope="col" key={p.number} className="min-w-[128px] px-2 py-1.5 bg-[#F3E9D6] border-b border-r border-[#E8DDCE] text-center text-[11.5px] font-bold text-[#3D0D19]">{p.label}<span className="block font-normal text-[10.5px] text-[#6B5B51]">{p.startTime}–{p.endTime}</span><span className="block font-normal text-[10.5px] text-[#8C7A6B]">{used}/{classCount} classes</span></th>; })}
            <th scope="col" className="px-2 py-1.5 bg-[#F3E9D6] border-b border-[#E8DDCE] text-center text-[11px] font-bold text-[#6B5B51]">Occupied</th></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const mine = todays.filter((s) => s.classGroupId === r.id); const covered = new Set<number>(); mine.forEach((s) => teach.forEach((p) => { if (p.number >= s.startPeriod && p.number < s.startPeriod + s.periods) covered.add(p.number); }));
              const prev = rows[i - 1]; const head = !prev || courseLabel(prev.info) !== courseLabel(r.info);
              const cells: React.ReactNode[] = []; let skipTo = -1;
              for (const p of teach) {
                if (p.number <= skipTo) continue;
                const s = mine.find((x) => x.startPeriod === p.number);
                if (!s) { cells.push(<td key={p.number} className="border-b border-r border-[#F0E6D8] text-center text-[#C9BBA9]" aria-label="free">·</td>); continue; }
                const span = teach.filter((x) => x.number >= s.startPeriod && x.number < s.startPeriod + s.periods).length; skipTo = s.startPeriod + s.periods - 1;
                const [bg, fg] = subjectColour(s.subjectCode);
                cells.push(<td key={p.number} colSpan={span} className="p-0.5 border-b border-r border-[#F0E6D8]"><button type="button" onClick={() => onSelect?.(s)} aria-pressed={selectedId === s.id}
                  aria-label={`${r.code}: ${s.subjectCode} ${s.subjectName}, ${s.kind.toLowerCase()}, ${s.facultyName}, ${s.roomCode ?? "no room"}`}
                  className={`w-full text-left rounded px-1.5 py-1 leading-tight border-l-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] ${selectedId === s.id ? "ring-2 ring-[#7A1526]" : ""} ${conflictIds?.has(s.id) ? "ring-2 ring-red-600" : ""}`} style={{ background: bg, borderLeftColor: fg }}>
                  <span className="flex justify-between gap-1 font-bold" style={{ color: fg }}><span className="truncate">{s.subjectCode}</span>{s.locked && <Lock className="w-3 h-3 shrink-0" aria-label="Fixed" />}</span>
                  <span className="block truncate text-[#231A17]">{s.facultyName}</span><span className="block truncate text-[#6B5B51]">{s.roomCode ?? "No room"}{s.kind === "PRACTICAL" ? " · Practical" : ""}</span></button></td>);
              }
              return (
                <React.Fragment key={r.id}>
                  {head && <tr><td colSpan={teach.length + 2} className="sticky left-0 px-3 py-1 text-[11.5px] font-bold text-[#3D0D19] bg-[#FAF1DE] border-b border-[#E8DDCE]">{courseLabel(r.info)}</td></tr>}
                  <tr><th scope="row" className="sticky left-0 z-[1] text-left px-3 py-1 bg-white border-b border-r border-[#F0E6D8] whitespace-nowrap"><span className="font-semibold">{r.code}</span>{r.info && r.info.name !== r.code && <span className="block text-[10.5px] font-normal text-[#8C7A6B]">{r.info.name}</span>}</th>{cells}<td className="px-2 text-center border-b border-[#F0E6D8] tabular-nums text-[#6B5B51]">{covered.size}/{teach.length}</td></tr>
                </React.Fragment>);
            })}
            {rows.length === 0 && <tr><td className="p-4 text-[13px] text-[#6B5B51]" colSpan={teach.length + 2}>No class matches.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const STORE_VERSION = "v2";
export const useViewState = (key: string) => {
  const k = `${key}_${STORE_VERSION}`;
  const [v, setV] = useState<{ mode: ViewMode; ref: string }>(() => { try { const x = JSON.parse(sessionStorage.getItem(k) ?? "") as { mode: ViewMode; ref: string }; if (x && ["class", "faculty", "room", "master"].includes(x.mode)) return x; } catch { /* default */ } return { mode: "class", ref: "" }; });
  const set = (n: { mode: ViewMode; ref: string }) => { sessionStorage.setItem(k, JSON.stringify(n)); setV(n); };
  return [v, set] as const;
};

const MODE_LABEL: Record<ViewMode, string> = { class: "Class-wise", faculty: "Faculty-wise", room: "Room-wise", master: "Master overview" };
/** View selector. The first class/instructor/room is selected automatically; a search box narrows long lists. */
export const ViewBar: React.FC<{ sessions: TtSession[]; value: { mode: ViewMode; ref: string }; onChange: (v: { mode: ViewMode; ref: string }) => void; classes?: Map<string, ClassInfo>; extra?: React.ReactNode }> = ({ sessions, value, onChange, classes, extra }) => {
  const [q, setQ] = useState("");
  const all = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sessions) {
      if (value.mode === "class") { const i = classes?.get(s.classGroupId); map.set(s.classGroupId, i && i.name !== s.classCode ? `${s.classCode} — ${i.name}` : s.classCode); }
      else if (value.mode === "faculty") map.set(s.facultyId, s.facultyName);
      else if (value.mode === "room" && s.roomId) map.set(s.roomId, s.roomCode ?? s.roomId);
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [sessions, value.mode, classes]);
  const o = value.mode === "master" ? [] : all.filter(([, n]) => !q || n.toLowerCase().includes(q.toLowerCase()));
  const ref = value.mode === "master" ? "" : all.some(([id]) => id === value.ref) ? value.ref : all[0]?.[0] ?? "";
  const shownRef = o.some(([id]) => id === ref) ? ref : o[0]?.[0] ?? "";
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Timetable view">
      <div className="inline-flex rounded-lg overflow-hidden border border-[#D5C6B5]">
        {(["class", "faculty", "room", "master"] as ViewMode[]).map((m, i) => (
          <button key={m} type="button" aria-pressed={value.mode === m} onClick={() => { setQ(""); onChange({ mode: m, ref: "" }); }} className={`h-9 px-3 text-[13px] font-semibold ${i ? "border-l border-[#D5C6B5]" : ""} ${value.mode === m ? "bg-[#7A1526] text-white" : "bg-white text-[#3D2C28] hover:bg-[#FCF9F5]"}`}>{MODE_LABEL[m]}</button>
        ))}
      </div>
      {value.mode !== "master" && (
        <>
          {all.length > 8 && <input aria-label={`Search ${value.mode}`} placeholder={`Search ${value.mode}…`} className={`${input} w-40`} value={q} onChange={(e) => { setQ(e.target.value); const first = all.filter(([, n]) => n.toLowerCase().includes(e.target.value.toLowerCase()))[0]; if (first) onChange({ mode: value.mode, ref: first[0] }); }} />}
          <select aria-label={`Choose ${value.mode}`} className={`${input} min-w-[230px]`} value={shownRef} onChange={(e) => onChange({ mode: value.mode, ref: e.target.value })}>{o.map(([id, name]) => <option key={id} value={id}>{name}</option>)}{o.length === 0 && <option value="">None found</option>}</select>
        </>)}
      {extra}
    </div>
  );
};

/** Resolve which class / instructor / room a non-master view currently shows. */
export const resolveRef = (sessions: TtSession[], v: { mode: ViewMode; ref: string }) => {
  if (v.mode === "master") return "";
  const key = v.mode === "class" ? "classGroupId" : v.mode === "faculty" ? "facultyId" : "roomId";
  const nameOf = (s: TtSession) => (v.mode === "class" ? s.classCode : v.mode === "faculty" ? s.facultyName : s.roomCode ?? "");
  const opts = new Map<string, string>();
  for (const s of sessions) if (s[key]) opts.set(String(s[key]), nameOf(s));
  const first = [...opts.entries()].sort((a, b) => a[1].localeCompare(b[1]))[0]?.[0];
  return v.ref && opts.has(v.ref) ? v.ref : first ?? "";
};
export const filterSessions = (sessions: TtSession[], v: { mode: ViewMode; ref: string }) => {
  if (v.mode === "master") return sessions;
  const key = v.mode === "class" ? "classGroupId" : v.mode === "faculty" ? "facultyId" : "roomId";
  const ref = resolveRef(sessions, v);
  return sessions.filter((s) => s[key] === ref);
};

/** Context header above the grid: identity of the class / instructor / room being shown, with real figures only. */
export const ViewContext: React.FC<{
  view: { mode: ViewMode; ref: string }; all: TtSession[]; periods: TtPeriod[]; days: number[]; classes: Map<string, ClassInfo>; rooms: Room[];
  meta: { academicYear?: string; semester?: string; version?: number; status?: string }; unavailable?: { cells: Set<string>; dated: number };
}> = ({ view, all, periods, days, classes, rooms, meta, unavailable }) => {
  if (view.mode === "master") return null;
  const ref = resolveRef(all, view); const mine = filterSessions(all, view);
  const teach = periods.filter((p) => !p.isBreak); const slots = teach.length * days.length;
  const occupied = new Set<string>(); for (const s of mine) for (const p of teach) if (p.number >= s.startPeriod && p.number < s.startPeriod + s.periods) occupied.add(`${s.dayOfWeek}|${p.number}`);
  const uniq = (f: (s: TtSession) => string | null) => [...new Set(mine.map(f).filter((x): x is string => !!x))];
  const unavailN = unavailable ? [...unavailable.cells].filter((c) => !occupied.has(c)).length : 0;
  const free = slots - occupied.size - unavailN;
  const info = view.mode === "class" ? classes.get(ref) : undefined; const room = view.mode === "room" ? rooms.find((r) => r.id === ref) : undefined;
  const title = view.mode === "class" ? `${mine[0]?.classCode ?? ""}${info && info.name !== mine[0]?.classCode ? ` — ${info.name}` : ""}` : view.mode === "faculty" ? mine[0]?.facultyName ?? "" : `${room?.code ?? mine[0]?.roomCode ?? ""}${room ? ` — ${room.name}` : ""}`;
  const chips: [string, string][] = [];
  if (meta.academicYear) chips.push(["Academic year", meta.academicYear]);
  if (meta.semester) chips.push(["Semester", meta.semester]);
  if (view.mode === "class") { if (info?.courseCode) chips.push(["Course", `${info.courseCode}${info.courseName ? ` — ${info.courseName}` : ""}`]); if (info?.stream) chips.push(["Stream", info.stream]); }
  if (view.mode === "room" && room) chips.push(["Type", room.roomType.charAt(0) + room.roomType.slice(1).toLowerCase()], ["Capacity", String(room.capacity)], ["Status", room.active ? "Active" : "Inactive"]);
  chips.push(["Scheduled", `${occupied.size} period(s)/week`], ["Free", `${Math.max(0, free)} period(s)`]);
  if (view.mode === "faculty") { chips.push(["Classes", uniq((s) => s.classCode).join(", ") || "—"], ["Subjects", uniq((s) => s.subjectCode).join(", ") || "—"], ["Rooms", uniq((s) => s.roomCode).join(", ") || "—"]); if (unavailable) chips.push(["Unavailable", `${unavailN} recurring period(s)${unavailable.dated ? ` · ${unavailable.dated} dated absence(s)` : ""}`]); }
  if (view.mode === "room") chips.push(["Classes", uniq((s) => s.classCode).join(", ") || "—"], ["Subjects", uniq((s) => s.subjectCode).join(", ") || "—"], ["Instructors", uniq((s) => s.facultyName).join(", ") || "—"]);
  if (view.mode === "class") chips.push(["Instructors", String(uniq((s) => s.facultyId).length)], ["Rooms", uniq((s) => s.roomCode).join(", ") || "—"]);
  return (
    <section className={`${card} px-4 py-3`} aria-label="Timetable identity">
      <div className="flex flex-wrap items-center gap-2"><h2 className="font-serif font-bold text-xl text-[#3D0D19]">{title || "No sessions"}</h2>
        {meta.version !== undefined && <span className="px-2 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#FFF4D6] border border-[#C5A059] text-[#6B4A00]">{meta.status === "PUBLISHED" ? "Published" : "Draft"} v{meta.version}</span>}</div>
      <dl className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px]">{chips.map(([k, v]) => <div key={k} className="flex gap-1.5"><dt className="text-[#8C7A6B]">{k}:</dt><dd className="font-semibold text-[#3D2C28]">{v}</dd></div>)}</dl>
    </section>
  );
};

/** One-day-at-a-time selector used on narrow screens. */
export const DayTabs: React.FC<{ days: number[]; dayNames: string[]; value: number; onChange: (d: number) => void }> = ({ days, dayNames, value, onChange }) => (
  <div role="tablist" aria-label="Day" className="flex overflow-x-auto rounded-lg border border-[#D5C6B5] bg-white">
    {days.map((d, i) => <button key={d} type="button" role="tab" aria-selected={value === d} onClick={() => onChange(d)} className={`flex-1 min-h-[44px] px-3 text-[13px] font-semibold ${i ? "border-l border-[#D5C6B5]" : ""} ${value === d ? "bg-[#7A1526] text-white" : "text-[#3D2C28]"}`}>{dayNames[d]!.slice(0, 3)}</button>)}
  </div>
);
