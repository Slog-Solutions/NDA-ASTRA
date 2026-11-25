import React, { useState } from "react";
import { History, Search, FileText, Download, Filter, ChevronRight, X } from "lucide-react";
import { AuditLogEntry } from "../../types/admin.types";

interface AuditLogsViewProps {
  logs: AuditLogEntry[];
}

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({ logs }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  const filtered = logs.filter(
    (l) =>
      l.actorUsername.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.entityType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.entityId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.ipAddress.includes(searchTerm) ||
      l.requestId.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <History className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Institutional Security & Audit Trail
            </h2>
            <p className="text-xs text-[#7A6451]">
              Cryptographically signed chronological logs of marks entries, compilations, approvals, and system state transitions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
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
      </div>

      {/* Audit Log Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Operator & Role</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Target Entity</th>
                <th className="py-2.5 px-4">Workstation IP</th>
                <th className="py-2.5 px-4">Request Tracking ID</th>
                <th className="py-2.5 px-4 text-center">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-[#F6EFE5] transition-colors">
                  <td className="py-3 px-4 font-mono text-[11px] text-[#5C4533] whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#2A1810]">{log.actorUsername}</div>
                    <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#FAF6EE] border border-[#D5C6AF] text-[#7A1526]">
                      {log.actorRole}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-xs text-[#7A1526]">
                    {log.action}
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-xs font-semibold text-[#2A1810]">{log.entityType}</div>
                    <div className="text-[10px] font-mono text-[#7A6451]">{log.entityId}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[#5C4533]">
                    {log.ipAddress}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#8C735D]">
                    {log.requestId}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button
                      onClick={() => setSelectedEntry(log)}
                      className="p-1 rounded hover:bg-[#E8DEC8] text-[#7A1526] transition-colors inline-flex items-center"
                      title="Inspect Details"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Drawer / Modal */}
      {selectedEntry && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FCF9F5] border border-[#E8DEC8] rounded-xl shadow-2xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8DEC8] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#7A1526]" />
                <h3 className="font-serif font-bold text-base text-[#2A1810]">
                  Audit Entry Details
                </h3>
              </div>
              <button
                onClick={() => setSelectedEntry(null)}
                className="p-1 rounded-lg hover:bg-[#E8DEC8] text-[#5C4533]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-[#FAF6EE] p-3 rounded-lg border border-[#E8DEC8]">
                <div>
                  <span className="text-[10px] text-[#8C735D] block uppercase font-bold">Event ID</span>
                  <span className="font-mono font-bold text-[#2A1810]">{selectedEntry.id}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#8C735D] block uppercase font-bold">Request ID</span>
                  <span className="font-mono font-bold text-[#2A1810]">{selectedEntry.requestId}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#8C735D] block uppercase font-bold">Operator</span>
                  <span className="font-semibold text-[#2A1810]">{selectedEntry.actorUsername} ({selectedEntry.actorRole})</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#8C735D] block uppercase font-bold">Client IP</span>
                  <span className="font-mono text-[#2A1810]">{selectedEntry.ipAddress}</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-[#8C735D] block uppercase font-bold mb-1">Action & Target</span>
                <div className="p-2.5 rounded bg-white border border-[#E8DEC8] font-mono text-[#7A1526] font-bold">
                  {selectedEntry.action} :: {selectedEntry.entityType} ({selectedEntry.entityId})
                </div>
              </div>

              {selectedEntry.reason && (
                <div>
                  <span className="text-[10px] text-[#8C735D] block uppercase font-bold mb-1">Reason / Officer Justification</span>
                  <div className="p-2.5 rounded bg-white border border-[#E8DEC8] text-[#5C4533] italic">
                    "{selectedEntry.reason}"
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#E8DEC8] flex justify-end">
              <button
                onClick={() => setSelectedEntry(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#7A1526] text-[#FCF9F5] hover:bg-[#60101E]"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
