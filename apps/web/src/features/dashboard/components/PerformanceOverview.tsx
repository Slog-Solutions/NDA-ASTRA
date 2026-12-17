import React from "react";
import { Calendar } from "lucide-react";
import type { RunPerformance } from "../types/dashboard.types";

interface Props {
  /** undefined = loading; null = unavailable (failed / not permitted); [] = genuinely no runs */
  runs?: RunPerformance[] | null;
  unavailableReason?: string;
}

const card = "rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,0,0,0.04)]";

export const PerformanceOverview: React.FC<Props> = ({ runs, unavailableReason }) => {
  const header = (
    <div className="flex items-center gap-2 mb-4">
      <div className="p-1.5 rounded-lg bg-[#50131E]/10 dark:bg-[#50131E]/30 text-[#89001D] dark:text-[#E5A95D]"><Calendar className="w-4 h-4" /></div>
      <h3 className="font-serif font-bold text-base sm:text-lg text-[#231A17] dark:text-[#FAF5EE]">Academic Performance Overview</h3>
    </div>
  );
  if (runs === null || runs === undefined)
    return <div className={card}>{header}<p className="text-sm text-[#7A6E65]">{unavailableReason ? `Unavailable: ${unavailableReason}` : "Performance statistics are not available for your role."}</p></div>;
  if (runs.length === 0)
    return <div className={card}>{header}<p className="text-sm text-[#7A6E65] dark:text-[#A89C8F]">No result runs yet. Performance statistics appear here once results have been compiled.</p></div>;

  return (
    <div className={card}>
      {header}
      <p className="text-xs text-[#8A7C72] mb-3">Latest compiled result runs. Figures are read from the persisted results; runs marked PROVISIONAL were computed under a grading policy that is not confirmed.</p>
      <div className="space-y-3">
        {runs.map((r) => (
          <div key={r.runId}>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="font-semibold text-[#231A17] dark:text-[#FAF5EE] truncate">{r.label}</span>
              <span className="text-[#7A6E65] shrink-0">{r.state.replace(/_/g, " ")} · {r.cadets} cadets{r.provisional ? " · PROVISIONAL" : ""}</span>
            </div>
            <div className="mt-1 flex items-center gap-3">
              <div className="flex-1 h-3 rounded bg-[#EFE5D4] overflow-hidden" role="img" aria-label={`Pass rate ${r.passRate ?? "not available"}`}>
                {r.passRate !== null && <div className={`h-full ${r.provisional ? "bg-[#C5A059]" : "bg-[#7A1526]"}`} style={{ width: `${Math.min(100, r.passRate)}%` }} />}
              </div>
              <span className="w-40 text-right text-xs tabular-nums text-[#4A3B33] dark:text-[#E8DDD0]">
                Pass {r.passRate === null ? "—" : `${r.passRate}%`} · Avg SGPA {r.averageSgpa === null ? "—" : r.averageSgpa.toFixed(2)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
