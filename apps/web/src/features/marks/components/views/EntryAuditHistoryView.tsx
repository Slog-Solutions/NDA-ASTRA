import React, { useState } from "react";
import { History, Search, ShieldCheck } from "lucide-react";
import { MarksAuditEvent } from "../../types/marks.types";

interface EntryAuditHistoryViewProps {
  auditEvents: MarksAuditEvent[];
}

export const EntryAuditHistoryView: React.FC<EntryAuditHistoryViewProps> = ({
  auditEvents,
}) => {
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = auditEvents.filter(
    (ev) =>
      ev.actorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ev.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ev.subjectCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (ev.cadetRef && ev.cadetRef.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <History className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Marks Entry & Modification Audit Trail
            </h2>
            <p className="text-xs text-[#7A6451]">
              Cryptographically verified event history tracking all drafts, submissions, locks and amendments.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Search audit trail..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
          />
          <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Audit Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6EFE5] text-[#5C4533] text-[11px] font-bold uppercase tracking-wider border-b border-[#E8DEC8]">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Assessment / Scope</th>
                <th className="py-3 px-4">Cadet Reference</th>
                <th className="py-3 px-4">Value Change</th>
                <th className="py-3 px-4">Justification & Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-xs font-sans text-[#2A1810]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#F7F1E6]">
                  <td className="py-3 px-4 font-mono text-[11px] text-[#4B5563]">
                    {item.timestamp}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#111827]">{item.actorName}</div>
                    <div className="text-[10px] text-[#7A6451]">{item.actorRole}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-0.5 rounded font-mono text-[10px] bg-[#FAF2E6] text-[#7A1526] border border-[#C5A059]/40 font-bold">
                      {item.action}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#111827]">{item.assessmentTitle}</div>
                    <div className="text-[10px] text-[#7A6451]">{item.subjectCode}</div>
                  </td>
                  <td className="py-3 px-4 text-[#4B5563]">
                    {item.cadetRef || "All Assigned Cadets"}
                  </td>
                  <td className="py-3 px-4">
                    {item.previousValue || item.newValue ? (
                      <span className="font-mono text-xs text-[#111827]">
                        {item.previousValue} → <strong className="text-[#7A1526]">{item.newValue}</strong>
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 max-w-xs text-[#4B5563] text-[11px]">
                    {item.reason || "System executed verification"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

