import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Eye } from "lucide-react";
import { CompilationBatch } from "../../types/results.types";

interface Props {
  batches: CompilationBatch[];
  statusFilter?: string;
  onStatusFilter?: (s: string) => void;
  onNavigateCompile?: () => void;
}

const STATE_LABEL: Record<string, string> = {
  PENDING: "Pending", VALIDATING: "Validating", COMPILING: "Calculating", COMPILED: "Calculated", UNDER_REVIEW: "Under review", MODERATION_PENDING: "In moderation",
  APPROVED: "Approved", PUBLISHED: "Published", SUPERSEDED: "Superseded", FAILED: "Failed", VALIDATION_FAILED: "Validation failed",
};
const BADGE: Record<string, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-800", APPROVED: "bg-blue-100 text-blue-800", MODERATION_PENDING: "bg-indigo-100 text-indigo-800", UNDER_REVIEW: "bg-amber-100 text-amber-800",
  COMPILED: "bg-purple-100 text-purple-800", SUPERSEDED: "bg-stone-200 text-stone-700", FAILED: "bg-red-100 text-red-800", VALIDATION_FAILED: "bg-red-100 text-red-800",
};
const POSITION: Record<string, string> = {
  AWAITING_VERIFICATION: "Awaiting verification", AWAITING_PRINCIPAL: "Awaiting Principal review", AWAITING_DCCI: "Awaiting DCCI review",
};
const PAGE_SIZE = 10;
const sel = "border border-[#D5C6AF] rounded-lg px-2 py-1.5 text-xs bg-white";

export const CompilationOverviewView: React.FC<Props> = ({ batches, statusFilter = "", onStatusFilter, onNavigateCompile }) => {
  const [q, setQ] = useState(""); const [year, setYear] = useState(""); const [course, setCourse] = useState(""); const [stream, setStream] = useState("");
  const [semester, setSemester] = useState(""); const [policy, setPolicy] = useState(""); const [sort, setSort] = useState("newest"); const [page, setPage] = useState(1);
  const opts = (f: (b: CompilationBatch) => string | undefined | null) => [...new Set(batches.map(f).filter((x): x is string => !!x))].sort();

  const rows = useMemo(() => {
    const list = batches.filter((b) =>
      (!statusFilter || b.rawState === statusFilter) && (!year || b.academicYear === year) && (!course || b.scope?.course === course) && (!stream || b.stream === stream) &&
      (!semester || b.semester === semester) && (!policy || b.policyLabel === policy) &&
      (!q || `${b.batchCode} ${b.scope?.classCode ?? ""} ${b.compiledBy}`.toLowerCase().includes(q.toLowerCase())));
    return sort === "oldest" ? [...list].reverse() : sort === "code" ? [...list].sort((a, b) => a.batchCode.localeCompare(b.batchCode)) : list;
  }, [batches, statusFilter, year, course, stream, semester, policy, q, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const view = rows.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <div className="space-y-4">
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-serif font-bold text-[#2A1810]">Result Runs</h2>
            <p className="text-xs text-[#7A6451]">Each row is one compiled version for a class and semester. Open a run to see cadet-wise results, approvals and history.</p>
          </div>
          {onNavigateCompile && (
            <button onClick={onNavigateCompile} className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center gap-1.5 shadow shrink-0">
              <span>Compile Results</span><ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="p-3 flex flex-wrap gap-2 border-b border-[#E8DEC8]">
          <input aria-label="Search result runs" value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search batch, class or compiler" className={`${sel} min-w-[200px]`} />
          <select aria-label="Filter by status" value={statusFilter} onChange={(e) => { onStatusFilter?.(e.target.value); setPage(1); }} className={sel}>
            <option value="">All statuses</option>{Object.entries(STATE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select aria-label="Filter by academic year" value={year} onChange={(e) => reset(setYear)(e.target.value)} className={sel}><option value="">All years</option>{opts((b) => b.academicYear).map((o) => <option key={o}>{o}</option>)}</select>
          <select aria-label="Filter by course" value={course} onChange={(e) => reset(setCourse)(e.target.value)} className={sel}><option value="">All courses</option>{opts((b) => b.scope?.course).map((o) => <option key={o}>{o}</option>)}</select>
          <select aria-label="Filter by stream" value={stream} onChange={(e) => reset(setStream)(e.target.value)} className={sel}><option value="">All streams</option>{opts((b) => b.stream).map((o) => <option key={o}>{o}</option>)}</select>
          <select aria-label="Filter by semester" value={semester} onChange={(e) => reset(setSemester)(e.target.value)} className={sel}><option value="">All semesters</option>{opts((b) => b.semester).map((o) => <option key={o}>{o}</option>)}</select>
          <select aria-label="Filter by policy" value={policy} onChange={(e) => reset(setPolicy)(e.target.value)} className={sel}><option value="">All policies</option>{opts((b) => b.policyLabel).map((o) => <option key={o}>{o}</option>)}</select>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className={sel}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="code">Batch code</option></select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Batch</th><th className="py-2.5 px-4">Scope</th><th className="py-2.5 px-4">Grading policy</th>
                <th className="py-2.5 px-4 text-center">Cadets</th><th className="py-2.5 px-4 text-center">Pass / Fail</th><th className="py-2.5 px-4 text-center">Avg SGPA</th>
                <th className="py-2.5 px-4 text-center">Status</th><th className="py-2.5 px-4 text-center">Compiled</th><th className="py-2.5 px-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {batches.length === 0 ? (
                <tr><td colSpan={9} className="py-12 px-4 text-center"><p className="font-serif font-bold text-base text-[#7A1526]">No result runs yet</p><p className="text-xs text-[#6B5B51] mt-1">Open Compile Results to calculate the first semester result.</p></td></tr>
              ) : view.length === 0 ? (
                <tr><td colSpan={9} className="py-8 text-center text-[#7A6451]">No result runs match the current filters.</td></tr>
              ) : view.map((b) => (
                <tr key={b.id} className="hover:bg-[#F6EFE5] transition-colors">
                  <td className="py-3 px-4"><Link to={`/results/batch/${b.id}`} className="font-mono font-bold text-[#7A1526] underline">{b.batchCode}</Link><div className="text-[10px] text-[#8C735D]">Version {b.version ?? "—"}</div></td>
                  <td className="py-3 px-4"><div>{[b.scope?.course, b.stream].filter(Boolean).join(" · ") || "—"}</div><div className="text-[10px] text-[#8C735D]">{[b.academicYear, b.semester].filter(Boolean).join(" · ")}</div></td>
                  <td className="py-3 px-4 text-[#5C4533] text-[11px]">{b.policyCode}</td>
                  <td className="py-3 px-4 text-center font-bold">{b.totalCadets ?? "—"}</td>
                  <td className="py-3 px-4 text-center"><span className="text-emerald-700 font-semibold">{b.passedCount ?? "—"} P</span> / <span className="text-red-700 font-semibold">{b.failedCount ?? "—"} F</span>{(b.withheldCount ?? 0) > 0 && <span className="text-amber-700 font-semibold"> ({b.withheldCount} W)</span>}</td>
                  <td className="py-3 px-4 text-center font-bold text-[#7A1526]">{b.averageSgpa == null ? "—" : b.averageSgpa.toFixed(2)}</td>
                  <td className="py-3 px-4 text-center"><span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${BADGE[b.rawState] ?? "bg-stone-100 text-stone-700"}`}>{STATE_LABEL[b.rawState] ?? b.rawState}</span>{POSITION[b.chainPosition ?? ""] && <div className="text-[10px] text-[#8C735D] mt-0.5">{POSITION[b.chainPosition!]}</div>}</td>
                  <td className="py-3 px-4 text-center text-[#7A6451] text-[11px]">{b.compiledAt}</td>
                  <td className="py-3 px-4"><Link to={`/results/batch/${b.id}`} className="inline-flex items-center gap-1 text-[#7A1526] font-semibold"><Eye className="w-3.5 h-3.5" />View Details</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-3 flex items-center justify-between text-xs text-[#5C4533] border-t border-[#E8DEC8]">
          <span>{rows.length} run{rows.length === 1 ? "" : "s"} · page {cur} of {pages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={cur <= 1} onClick={() => setPage(cur - 1)} className="px-3 py-1 rounded border border-[#D5C6AF] disabled:opacity-40">Previous</button>
            <button type="button" disabled={cur >= pages} onClick={() => setPage(cur + 1)} className="px-3 py-1 rounded border border-[#D5C6AF] disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
};
