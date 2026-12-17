import React, { useState } from "react";
import { Globe, ShieldCheck, CheckCircle2, Lock, AlertTriangle, Send } from "lucide-react";
import { CompilationBatch } from "../../types/results.types";

interface ResultPublicationViewProps {
  batches: CompilationBatch[];
  onPublishBatch: (batchId: string) => void;
}

export const ResultPublicationView: React.FC<ResultPublicationViewProps> = ({
  batches,
  onPublishBatch,
}) => {
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);

  const approvedBatches = batches.filter((b) => b.lifecycleState === "Approved" || b.lifecycleState === "Validated" || b.isPublished);

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Globe className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Cadet Result Publication Command
            </h2>
            <p className="text-xs text-[#7A6451]">
              Authorized release of approved result batches to the restricted NDA Cadet Result Portal.
            </p>
          </div>
        </div>
      </div>

      {/* Batches Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E8DEC8]">
          <h3 className="text-sm font-serif font-bold text-[#2A1810]">
            Result Batches Eligible for Release
          </h3>
          <p className="text-xs text-[#7A6451]">
            Only moderated and approved batches can be released. Publication produces immutable time-stamped records.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Batch Code</th>
                <th className="py-2.5 px-4">Academic Scope</th>
                <th className="py-2.5 px-4 text-center">Cadets</th>
                <th className="py-2.5 px-4 text-center">Pass %</th>
                <th className="py-2.5 px-4 text-center">Lifecycle State</th>
                <th className="py-2.5 px-4 text-center">Publication Status</th>
                <th className="py-2.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {approvedBatches.map((b) => {
                const passPercent = b.totalCadets && b.passedCount != null ? ((b.passedCount / b.totalCadets) * 100).toFixed(1) : "—";
                return (
                  <tr key={b.id} className="hover:bg-[#F6EFE5] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">
                      {b.batchCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{b.course} • Sem {b.semester}</div>
                      <div className="text-[11px] text-[#7A6451]">{b.stream}</div>
                    </td>
                    <td className="py-3 px-4 text-center font-bold">{b.totalCadets ?? "—"}</td>
                    <td className="py-3 px-4 text-center font-semibold text-emerald-700">
                      {passPercent}%
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800">
                        {b.lifecycleState}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {b.isPublished ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Published ({b.publishedAt || "Active"})</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#7A6451]">Unpublished</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {b.isPublished ? (
                        <span className="text-xs text-[#7A6451] font-semibold">Live in Portal</span>
                      ) : (
                        <button
                          onClick={() => onPublishBatch(b.id)}
                          className="px-3 py-1 rounded text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center gap-1 mx-auto shadow"
                        >
                          <Send className="w-3 h-3" />
                          <span>Publish to Portal</span>
                        </button>
                      )}
                    </td>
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
