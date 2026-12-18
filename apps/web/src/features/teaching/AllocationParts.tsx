import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { card, input, th, td } from "./kit";

/* ── Preview contract (mirrors the backend run result; nothing is derived that the backend does not send) ── */
export interface Comp { id: string; requirementId: string; classGroupId: string; classCode: string; subjectId: string; subjectCode: string; subjectName: string; kind: "THEORY" | "PRACTICAL"; periods: number; classSize: number | null }
export interface Asg { componentId: string; facultyId: string; fixed: boolean; edited?: boolean }
export interface Unas { componentId: string; reasons: { code: string; message: string }[] }
export interface Work { facultyId: string; name: string; periods: number; capacity: number | null; target: number | null; classGroups: number; maxClassGroups: number | null; utilisation: number | null }
export interface RunResult { assignments: Asg[]; unassigned: Unas[]; workload: Work[]; stats: { components: number; assigned: number; coveragePct: number; moves: number; repaired: number }; components: Comp[]; external: { assignmentId: string; facultyId: string; classGroupId: string; subjectId: string; covers: string; source: string }[]; skipped: { classCode: string; subjectCode: string; code: string; message: string }[]; problems: { code: string; message: string }[] }

/** Class / course identity from the master data (names are only shown when the master data supplied them). */
export interface ClassInfo { id: string; code: string; name: string; courseId: string | null; courseCode: string | null; courseName: string | null; stream: string | null }
export const courseLabel = (c?: ClassInfo) => (c?.courseCode ? `Course ${c.courseCode}${c.courseName ? ` — ${c.courseName}` : ""}${c.stream ? ` · ${c.stream}` : ""}` : "Class groups");

const util = (w: Work) => (w.capacity ? (w.periods / w.capacity) * 100 : null);
export const overCapacity = (w?: Work) => !!w && w.capacity !== null && w.periods > w.capacity;
export const overClasses = (w?: Work) => !!w && w.maxClassGroups !== null && w.classGroups > w.maxClassGroups;

/* ───────────── Workload analytics ───────────── */
type Sort = "name" | "high" | "low" | "periods" | "classes";
export const WorkloadAnalytics: React.FC<{ work: Work[] }> = ({ work }) => {
  const [sort, setSort] = useState<Sort>("high");
  const [all, setAll] = useState(false);
  const rows = useMemo(() => {
    const r = work.filter((w) => w.periods > 0 || w.classGroups > 0);
    const u = (w: Work) => util(w) ?? -1;
    r.sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "high" ? u(b) - u(a) || b.periods - a.periods : sort === "low" ? u(a) - u(b) || a.periods - b.periods : sort === "periods" ? b.periods - a.periods : b.classGroups - a.classGroups || b.periods - a.periods);
    return r;
  }, [work, sort]);
  const scale = Math.max(1, ...rows.map((w) => Math.max(w.periods, w.capacity ?? 0)));
  const shown = all ? rows : rows.slice(0, 8);
  const avg = rows.filter((w) => util(w) !== null);
  const meanUtil = avg.length ? avg.reduce((s, w) => s + (util(w) ?? 0), 0) / avg.length : null;
  return (
    <section className={`${card} p-4`} aria-label="Workload distribution">
      <div className="flex flex-wrap items-end justify-between gap-2 mb-2">
        <div><h2 className="font-serif font-bold text-lg text-[#3D0D19]">Workload analytics</h2>
          <p className="text-[12px] text-[#6B5B51]">Weekly teaching periods against each instructor's own configured maximum. Equal period counts do not mean equal load — compare utilisation, not raw periods. Class-group limits are a separate limit.{meanUtil !== null && <> Mean utilisation: <strong>{meanUtil.toFixed(0)}%</strong> across {avg.length} instructor(s) with a configured maximum.</>}</p></div>
        <label className="text-[12px] text-[#6B5B51]">Sort by <select aria-label="Sort workload" className={`${input} ml-1`} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="high">Highest utilisation</option><option value="low">Lowest utilisation</option><option value="periods">Assigned periods</option><option value="classes">Assigned class count</option><option value="name">Faculty name</option></select></label>
      </div>
      {rows.length === 0 ? <p className="text-sm text-[#6B5B51]">No instructor has been assigned.</p> : (
        <>
          <ul className="divide-y divide-[#F0E6D8]">
            {shown.map((w) => {
              const u = util(w); const over = overCapacity(w); const overC = overClasses(w);
              return (
                <li key={w.facultyId} className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2 text-[12.5px]">
                  <span className="font-semibold truncate" title={w.name}>{w.name}</span>
                  <div>
                    <div className="relative h-3.5 bg-[#F3EDE3] rounded" role="img" aria-label={`${w.name}: ${w.periods} of ${w.capacity ?? "no maximum"} weekly periods`}>
                      <div className={`absolute inset-y-0 left-0 rounded ${over ? "bg-red-700" : "bg-[#7A1526]"}`} style={{ width: `${(w.periods / scale) * 100}%` }} />
                      {w.capacity !== null && <div className="absolute -top-0.5 -bottom-0.5 w-[3px] bg-[#C5A059]" style={{ left: `calc(${(w.capacity / scale) * 100}% - 1.5px)` }} title={`Maximum ${w.capacity} periods`} />}
                    </div>
                    <div className="text-[11.5px] text-[#6B5B51] mt-0.5 tabular-nums">
                      <span className={over ? "text-red-700 font-semibold" : ""}>{w.periods}{w.capacity !== null ? ` / ${w.capacity}` : ""} weekly periods{u !== null ? ` — ${u.toFixed(0)}% utilisation` : " — no maximum configured"}{over ? " (exceeds maximum)" : ""}</span>
                      {w.capacity !== null && !over && <span> · {w.capacity - w.periods} period(s) free</span>}
                    </div>
                  </div>
                  <div className={`text-[12px] tabular-nums md:text-right ${overC ? "text-red-700 font-semibold" : "text-[#3D2C28]"}`}>
                    {w.classGroups}{w.maxClassGroups !== null ? ` / ${w.maxClassGroups}` : ""} class groups{overC ? " (exceeds limit)" : ""}
                    {w.maxClassGroups !== null && <div className="mt-0.5 flex gap-0.5 md:justify-end" aria-hidden="true">{Array.from({ length: Math.min(w.maxClassGroups, 12) }, (_, i) => <span key={i} className={`h-1.5 w-3 rounded-sm ${i < w.classGroups ? (overC ? "bg-red-700" : "bg-[#C5A059]") : "bg-[#E8DDCE]"}`} />)}</div>}
                  </div>
                </li>);
            })}
          </ul>
          {rows.length > 8 && <button type="button" onClick={() => setAll(!all)} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#7A1526] hover:underline">{all ? <>Show fewer <ChevronUp className="w-4 h-4" /></> : <>Show all {rows.length} instructors <ChevronDown className="w-4 h-4" /></>}</button>}
          <p className="mt-2 text-[11.5px] text-[#8C7A6B]">Bar scale: 0 to {scale} periods (the largest value shown). Gold marker = configured maximum. Red appears only where a configured limit is actually exceeded.</p>
        </>)}
    </section>
  );
};

/* ───────────── Instructor × class matrix ───────────── */
export const Matrix: React.FC<{ res: RunResult; fname: Map<string, string>; classes: Map<string, ClassInfo>; dept: Map<string, string> }> = ({ res, fname, classes, dept }) => {
  const [sel, setSel] = useState<{ f: string; c: string } | null>(null);
  const model = useMemo(() => {
    const comp = new Map(res.components.map((c) => [c.id, c]));
    const info = (id: string, code: string): ClassInfo => classes.get(id) ?? { id, code, name: code, courseId: null, courseCode: null, courseName: null, stream: null };
    const colMap = new Map<string, ClassInfo>();
    for (const c of res.components) colMap.set(c.classGroupId, info(c.classGroupId, c.classCode));
    const cols = [...colMap.values()].sort((a, b) => courseLabel(a).localeCompare(courseLabel(b)) || a.code.localeCompare(b.code));
    const groups: { label: string; cols: ClassInfo[] }[] = [];
    for (const c of cols) { const l = courseLabel(c); const g = groups[groups.length - 1]; if (g && g.label === l) g.cols.push(c); else groups.push({ label: l, cols: [c] }); }
    const cell = new Map<string, { comp: Comp; a: Asg }[]>();
    for (const a of res.assignments) { const c = comp.get(a.componentId); if (!c) continue; const k = `${a.facultyId}|${c.classGroupId}`; cell.set(k, [...(cell.get(k) ?? []), { comp: c, a }]); }
    const wMap = new Map(res.workload.map((w) => [w.facultyId, w]));
    const ids = new Set<string>([...res.assignments.map((a) => a.facultyId), ...res.workload.filter((w) => w.periods > 0).map((w) => w.facultyId)]);
    const facs = [...ids].sort((a, b) => (fname.get(a) ?? wMap.get(a)?.name ?? "").localeCompare(fname.get(b) ?? wMap.get(b)?.name ?? ""));
    const sum = (f: string, cid: string) => (cell.get(`${f}|${cid}`) ?? []).reduce((s, x) => s + x.comp.periods, 0);
    const max = Math.max(1, ...[...cell.keys()].map((k) => { const [f, cid] = k.split("|"); return sum(f!, cid!); }));
    return { cols, groups, cell, wMap, facs, sum, max };
  }, [res, fname, classes]);
  const level = (n: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((4 * n) / model.max)));
  const bg = ["", "#F6E9EC", "#E9C4CC", "#C9788A", "#7A1526"];
  const sticky = "sticky left-0 z-[2] bg-white border-r border-[#E8DDCE]";
  const selList = sel ? model.cell.get(`${sel.f}|${sel.c}`) ?? [] : [];
  const selClass = sel ? model.cols.find((c) => c.id === sel.c) : undefined;
  const colTotals = model.cols.map((c) => model.facs.reduce((s, f) => s + model.sum(f, c.id), 0));
  return (
    <div className="p-3 space-y-3 min-w-0">
      <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#3D2C28]" aria-label="Heatmap legend">
        <strong>Weekly periods per cell:</strong>
        {[0, 1, 2, 3, 4].map((l) => (<span key={l} className="inline-flex items-center gap-1"><span className="inline-block w-6 h-5 rounded border border-[#D5C6B5] text-center leading-5 text-[11px] font-bold" style={{ background: bg[l] || "#fff", color: l === 4 ? "#fff" : "#231A17", borderWidth: l >= 3 ? 2 : 1 }}>{l === 0 ? "" : l}</span>{l === 0 ? "none" : `${Math.max(1, Math.floor((model.max * (l - 1)) / 4) + 1)}–${Math.ceil((model.max * l) / 4)}`}</span>))}
        <span className="text-[#8C7A6B]">The number in each cell is the value; shading only helps scanning.</span>
      </div>
      <div className="max-h-[68vh] overflow-auto rounded-lg border border-[#E8DDCE] min-w-0" tabIndex={0} aria-label="Instructor by class matrix (scrollable)">
        <table className="border-collapse text-[12px]">
          <thead>
            <tr>
              <th rowSpan={2} className={`${th} sticky left-0 top-0 z-[4] min-w-[190px] border-r border-[#E8DDCE]`}>Instructor</th>
              {model.groups.map((g) => <th key={g.label} colSpan={g.cols.length} className={`${th} sticky top-0 z-[3] text-left border-l border-[#E8DDCE] bg-[#F3E9D6] text-[#3D0D19]`}><span className="sticky left-[200px] inline-block">{g.label}</span></th>)}
              {["Proposed", "Weekly total", "Maximum", "Utilisation", "Free", "Class groups"].map((h) => <th key={h} rowSpan={2} className={`${th} sticky top-0 z-[3] text-center border-l border-[#E8DDCE]`}>{h}</th>)}
            </tr>
            <tr>{model.groups.flatMap((g) => g.cols.map((c, i) => <th key={c.id} title={`${c.code} — ${c.name}`} className={`${th} sticky top-[33px] z-[3] text-center min-w-[96px] ${i === 0 ? "border-l border-[#E8DDCE]" : ""}`}>{c.code}</th>))}</tr>
          </thead>
          <tbody>
            {model.facs.map((f) => {
              const w = model.wMap.get(f); const rowSum = model.cols.reduce((s, c) => s + model.sum(f, c.id), 0);
              const u = w && w.capacity ? (w.periods / w.capacity) * 100 : null;
              return (
                <tr key={f}>
                  <td className={`${td} ${sticky} font-semibold whitespace-nowrap`}>{fname.get(f) ?? w?.name ?? "Instructor"}{dept.get(f) && <div className="text-[11px] font-normal text-[#8C7A6B]">{dept.get(f)}</div>}</td>
                  {model.cols.map((c) => { const n = model.sum(f, c.id); const l = level(n); const on = sel?.f === f && sel.c === c.id;
                    return <td key={c.id} className={`${td} p-0 text-center`}>{n ? <button type="button" aria-label={`${fname.get(f) ?? "Instructor"}, ${c.code}: ${n} weekly periods`} aria-pressed={on} onClick={() => setSel(on ? null : { f, c: c.id })} className={`w-full h-full min-h-[34px] tabular-nums font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C5A059] ${on ? "ring-2 ring-inset ring-[#C5A059]" : ""}`} style={{ background: bg[l], color: l === 4 ? "#fff" : "#231A17", boxShadow: l >= 3 ? "inset 0 0 0 1px #7A1526" : undefined }}>{n}</button> : <span className="text-[#C9BBA9]" aria-label="none">·</span>}</td>; })}
                  <td className={`${td} text-center tabular-nums border-l border-[#E8DDCE]`}>{rowSum}</td>
                  <td className={`${td} text-center tabular-nums font-bold`}>{w?.periods ?? "—"}</td>
                  <td className={`${td} text-center tabular-nums`}>{w?.capacity ?? "—"}</td>
                  <td className={`${td} text-center tabular-nums ${overCapacity(w) ? "text-red-700 font-bold" : ""}`}>{u === null ? "—" : `${u.toFixed(0)}%`}</td>
                  <td className={`${td} text-center tabular-nums`}>{w?.capacity != null ? Math.max(0, w.capacity - w.periods) : "—"}</td>
                  <td className={`${td} text-center tabular-nums ${overClasses(w) ? "text-red-700 font-bold" : ""}`}>{w ? `${w.classGroups}${w.maxClassGroups !== null ? ` / ${w.maxClassGroups}` : ""}` : "—"}</td>
                </tr>);
            })}
          </tbody>
          <tfoot>
            <tr className="bg-[#FAF6EE] font-bold"><td className={`${td} sticky left-0 bg-[#FAF6EE] border-r border-[#E8DDCE]`}>Proposed periods per class</td>{colTotals.map((n, i) => <td key={i} className={`${td} text-center tabular-nums`}>{n}</td>)}<td className={`${td} text-center tabular-nums border-l border-[#E8DDCE]`}>{colTotals.reduce((a, b) => a + b, 0)}</td><td className={td} colSpan={5} /></tr>
          </tfoot>
        </table>
      </div>
      <p className="text-[11.5px] text-[#8C7A6B]">Cells are the weekly periods proposed in this preview. “Weekly total” includes assignments that are kept from outside the preview, so it can exceed the proposed sum. Select a cell for details.</p>
      {sel && (
        <div className="rounded-lg border border-[#C5A059] bg-[#FFFBF0] p-3 text-[13px]" role="region" aria-label="Matrix cell details">
          <div className="flex justify-between gap-2"><strong>{fname.get(sel.f) ?? "Instructor"} — {selClass?.code}{selClass && selClass.name !== selClass.code ? ` (${selClass.name})` : ""}</strong><button type="button" className="font-bold" aria-label="Close details" onClick={() => setSel(null)}>×</button></div>
          <ul className="mt-1 space-y-0.5">{selList.map(({ comp, a }) => <li key={comp.id}><span className="font-mono text-[12px]">{comp.subjectCode}</span> {comp.subjectName} · {comp.kind === "THEORY" ? "Theory" : "Practical"} · {comp.periods} period(s)/week · {a.edited ? "manually changed" : a.fixed ? "fixed" : "proposed"}</li>)}</ul>
        </div>)}
    </div>
  );
};
