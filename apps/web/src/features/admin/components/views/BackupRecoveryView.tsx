import React from "react";
import { Database, CheckCircle2 } from "lucide-react";
import { BackupRecord } from "../../types/admin.types";

interface BackupRecoveryViewProps {
  backups: BackupRecord[];
  backupEngine?: string;
  onTriggerBackup: () => void;
}

export const BackupRecoveryView: React.FC<BackupRecoveryViewProps> = ({
  backups,
  backupEngine = "—",
  onTriggerBackup,
}) => {
  return (
    <div className="space-y-6">
      {/* Header & Trigger */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Database className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Database Backups &amp; Verification
            </h2>
            <p className="text-xs text-[#7A6451]">
              Encrypted database snapshots, SHA-256 verification, and retention management.
            </p>
          </div>
        </div>

        <button
          onClick={onTriggerBackup}
          className="w-full sm:w-auto px-4 py-2 rounded-lg text-xs font-bold bg-[#7A1526] text-[#FCF9F5] hover:bg-[#60101E] flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          <Database className="w-4 h-4" />
          <span>Execute Manual Backup</span>
        </button>
      </div>

      {/* Engine Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Active Backup Engine</div>
          <div className="text-sm font-mono font-bold text-[#2A1810]">{backupEngine}</div>
          <div className="text-xs text-[#7A6451]">Reported directly by /api/v1/admin/backups</div>
        </div>
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Integrity Verification</div>
          <div className="text-sm font-bold text-[#2A1810]">SHA-256 Digest + Archive Check</div>
          <div className="text-xs text-[#7A6451]">External offline media archival is managed by NDA IT operations</div>
        </div>
      </div>

      {/* Backups Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#E8DEC8] flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#2A1810] uppercase tracking-wider">
            Backup History ({backups.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Backup ID</th>
                <th className="py-2.5 px-4">Started</th>
                <th className="py-2.5 px-4">Size</th>
                <th className="py-2.5 px-4">Kind</th>
                <th className="py-2.5 px-4 text-center">Status</th>
                <th className="py-2.5 px-4 font-mono text-[11px]">SHA-256 Checksum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {backups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#7A6451]">
                    No backup records found.
                  </td>
                </tr>
              ) : (
                backups.map((bk) => (
                  <tr key={bk.id} className="hover:bg-[#F6EFE5] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">
                      {bk.filename}
                    </td>
                    <td className="py-3 px-4 text-[#5C4533]">{bk.timestamp}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#2A1810]">
                      {bk.sizeFormatted}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FAF6EE] border border-[#D5C6AF] text-[#5C4533]">
                        {bk.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3 h-3" />
                        {bk.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[10px] text-[#8C735D]">
                      {bk.checksum}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
