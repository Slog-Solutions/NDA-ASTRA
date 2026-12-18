import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Globe, CheckCircle2, ClipboardCheck } from "lucide-react";
import { CompilationBatch } from "../../types/results.types";
import type { AdvanceTarget } from "../../services/results.service";
import { useAuth } from "../../../../context/AuthContext";

interface Props { batches: CompilationBatch[]; onAdvance: (batchId: string, to: AdvanceTarget) => Promise<void> | void }

const STATE_LABEL: Record<string, string> = {
  COMPILED: "Compiled — awaiting review", UNDER_REVIEW: "Under review", APPROVED: "Approved — ready to publish", PUBLISHED: "Published", SUPERSEDED: "Superseded",
  FAILED: "Failed", VALIDATION_FAILED: "Validation failed", PENDING: "Pending", VALIDATING: "Validating", COMPILING: "Compiling",
};
const btn = "px-3 py-1 rounded text-xs font-semibold flex items-center gap-1 mx-auto shadow disabled:opacity-50";
const primary = `${btn} bg-[#7A1526] hover:bg-[#8C1B2E] text-white`;

/** Result lifecycle: compiled → under review → (moderation) → approved by a different person → published. Each step needs its own permission; the server enforces separation of duties. */
export const ResultPublicationView: React.FC<Props> = ({ batches, onAdvance }) => {
  const { permissions } = useAuth();
  const can = (p: string) => permissions.includes(p);
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (id: string, to: AdvanceTarget) => { setBusy(id); try { await onAdvance(id, to); } finally { setBusy(null); } };
  const rows = batches.filter((b) => !["SUPERSEDED", "FAILED", "VALIDATION_FAILED"].includes(b.rawState) || b.isPublished);

  const open = (b: CompilationBatch, label: string) => <Link to={`/results/batch/${b.id}`} className="text-[11px] underline font-semibold text-[#7A1526]">{label}</Link>;
  const POSITION: Record<string, string> = { AWAITING_VERIFICATION: "Awaiting result verification", AWAITING_PRINCIPAL: "Awaiting Principal review", AWAITING_DCCI: "Awaiting DCCI review" };
  const action = (b: CompilationBatch) => {
    switch (b.rawState) {
      case "COMPILED":
        return (
          <div className="flex flex-col items-center gap-1">
            {can("results.review") ? <button className={primary} disabled={busy === b.id} onClick={() => void run(b.id, "UNDER_REVIEW")}><ClipboardCheck className="w-3 h-3" /><span>Send for review</span></button> : <span className="text-[11px] text-[#7A6451]">Awaiting review</span>}
            {open(b, "Open batch")}
          </div>
        );
      case "UNDER_REVIEW":
        return <div className="flex flex-col items-center gap-1"><span className="text-[11px] text-[#5C4533]">{POSITION[b.chainPosition ?? ""] ?? "In review"}</span>{open(b, "Open review workspace")}</div>;
      case "MODERATION_PENDING":
        return <div className="flex flex-col items-center gap-1"><Link to="/moderation/queue" className="text-[11px] underline text-[#7A1526]">Moderation queue</Link>{open(b, "Open batch")}</div>;
      case "APPROVED":
        return <div className="flex flex-col items-center gap-1"><span className="text-[11px] text-[#5C4533]">Review chain complete</span>{open(b, can("results.publish") ? "Open to publish" : "Open batch")}</div>;
      case "PUBLISHED":
        return <div className="flex flex-col items-center gap-1"><span className="text-xs text-[#7A6451] font-semibold">Live in Portal</span>{open(b, "View history")}</div>;
      default:
        return <span className="text-[11px] text-[#7A6451]">—</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center"><Globe className="w-5 h-5 text-[#7A1526]" /></div>
        <div>
          <h2 className="text-base font-serif font-bold text-[#2A1810]">Result Review, Approval and Publication</h2>
          <p className="text-xs text-[#7A6451]">Compiled results are sent for review and must be verified, reviewed by the Principal and approved by the DCCI (each by a different person) before they are released to the restricted Cadet Result Portal. Publication produces immutable, time-stamped records.</p>
        </div>
      </div>
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Batch Code</th><th className="py-2.5 px-4 text-center">Cadets</th><th className="py-2.5 px-4 text-center">Pass %</th>
                <th className="py-2.5 px-4 text-center">Lifecycle State</th><th className="py-2.5 px-4 text-center">Publication Status</th><th className="py-2.5 px-4 text-center">Next step</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {rows.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-[#7A6451]">No compiled result batches yet. Compile results first.</td></tr>}
              {rows.map((b) => {
                const passPercent = b.totalCadets && b.passedCount != null ? ((b.passedCount / b.totalCadets) * 100).toFixed(1) + "%" : "—";
                return (
                  <tr key={b.id} className="hover:bg-[#F6EFE5] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">{b.batchCode}</td>
                    <td className="py-3 px-4 text-center font-bold">{b.totalCadets ?? "—"}</td>
                    <td className="py-3 px-4 text-center font-semibold text-emerald-700">{passPercent}</td>
                    <td className="py-3 px-4 text-center"><span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800">{STATE_LABEL[b.rawState] ?? b.rawState}</span></td>
                    <td className="py-3 px-4 text-center">
                      {b.isPublished ? <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5" /><span>Published ({b.publishedAt || "Active"})</span></span> : <span className="text-[11px] text-[#7A6451]">Unpublished</span>}
                    </td>
                    <td className="py-3 px-4 text-center">{action(b)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
