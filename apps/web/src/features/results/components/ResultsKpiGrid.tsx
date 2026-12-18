import React from "react";
import { CheckCircle2, Clock, Globe, AlertTriangle, ClipboardList, Hourglass, UserX, Layers } from "lucide-react";
import type { ResultsSummary } from "../services/review.service";

interface Props { summary: ResultsSummary | null; onSelectMetric?: (filter: string) => void }

/** Every figure is a count of stored result runs (versions) with its definition shown; "—" means unavailable, never zero. */
export const ResultsKpiGrid: React.FC<Props> = ({ summary, onSelectMetric }) => {
  const v = (n: number | undefined) => (summary ? (n as number) : "—");
  const inReview = summary ? summary.awaitingVerification + summary.awaitingPrincipal + summary.awaitingDcci + summary.inModeration : "—";
  const cards = [
    { id: "ALL", title: "Total Result Runs", value: v(summary?.totalRuns), sub: `All versions ever compiled${summary ? ` (${summary.superseded} superseded)` : ""}`, icon: Layers, tone: "text-[#7A1526] bg-[#7A1526]/10", border: "border-[#7A1526]/20" },
    { id: "COMPILED", title: "Calculated, Not Yet In Review", value: v(summary?.compiledNotSubmitted), sub: "Awaiting submission for review", icon: ClipboardList, tone: "text-[#1E5F8A] bg-[#1E5F8A]/10", border: "border-[#1E5F8A]/20" },
    { id: "UNDER_REVIEW", title: "In Review Pipeline", value: inReview, sub: summary ? `Verification ${summary.awaitingVerification} · Principal ${summary.awaitingPrincipal} · DCCI ${summary.awaitingDcci} · Moderation ${summary.inModeration}` : "Verification · Principal · DCCI", icon: Clock, tone: "text-[#B8860B] bg-[#B8860B]/10", border: "border-[#B8860B]/20" },
    { id: "APPROVED", title: "Approved, Not Published", value: v(summary?.approvedNotPublished), sub: "Review chain complete", icon: CheckCircle2, tone: "text-emerald-700 bg-emerald-100", border: "border-emerald-200" },
    { id: "PUBLISHED", title: "Published", value: v(summary?.published), sub: "Live in the Cadet Portal", icon: Globe, tone: "text-[#B8860B] bg-[#B8860B]/10", border: "border-[#B8860B]/20" },
    { id: "WITHHELD", title: "Withheld Cadet Results", value: v(summary?.withheldCadets), sub: "Active withholdings (cadets)", icon: UserX, tone: "text-stone-700 bg-stone-200", border: "border-stone-300" },
    { id: "EXCEPTIONS", title: "Reconciliation Exceptions", value: v(summary?.reconciliationExceptions), sub: "Open blocking + warning findings in current runs", icon: AlertTriangle, tone: "text-[#C05621] bg-[#C05621]/10", border: "border-[#C05621]/20" },
    { id: "FAILED", title: "Failed / Blocked Compilations", value: v(summary ? summary.compilationFailed : undefined), sub: summary ? `${summary.compilingNow} still processing` : "Compilations that did not complete", icon: Hourglass, tone: "text-red-700 bg-red-100", border: "border-red-200" },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <button type="button" key={c.id} onClick={() => onSelectMetric?.(c.id)} className={`text-left bg-[#FCF9F5] rounded-xl border ${c.border} p-4 shadow-sm hover:shadow-md transition-all`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#7A6451] uppercase tracking-wider">{c.title}</span>
              <span className={`w-8 h-8 rounded-lg ${c.tone} flex items-center justify-center`}><Icon className="w-4 h-4" /></span>
            </div>
            <div className="text-2xl font-serif font-bold text-[#2A1810]">{c.value}</div>
            <p className="text-[11px] text-[#8C735D] mt-1">{c.sub}</p>
          </button>
        );
      })}
    </div>
  );
};
