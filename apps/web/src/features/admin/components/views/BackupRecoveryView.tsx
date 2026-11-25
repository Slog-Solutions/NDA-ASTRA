import React from "react";
import { Database, HardDrive, CheckCircle2, AlertTriangle, Shield, Download, RefreshCw } from "lucide-react";
import { BackupRecord } from "../../types/admin.types";

interface BackupRecoveryViewProps {
  backups: BackupRecord[];
  onTriggerBackup: () => void;
}

export const BackupRecoveryView: React.FC<BackupRecoveryViewProps> = ({
  backups,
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
              Disaster Recovery & Air-Gapped Database Snapshots
            </h2>
            <p className="text-xs text-[#7A6451]">
              Automated cryptographic dumps, SHA-256 integrity verification, and cold storage tape replication.
            </p>
          </div>
        </div>

        <button
          onClick={onTriggerBackup}
          className="w-full sm:w-auto px-4 py-2 rounded-lg text-xs font-bold bg-[#7A1526] text-[#FCF9F5] hover:bg-[#60101E] flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          <Database className="w-4 h-4" />
          <span>Execute Manual Snapshot</span>
        </button>
      </div>

      {/* Storage Architecture Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Primary Storage</span>
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
          </div>
          <div className="text-sm font-bold text-[#2A1810]">PostgreSQL 16 NVMe RAID-10</div>
          <div className="text-xs text-[#7A6451]">Redundant hardware controllers on NDA Core Academic Server</div>
        </div>
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Air-Gapped NAS</span>
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
          </div>
          <div className="text-sm font-bold text-[#2A1810]">Isolated Synology RS3621xs+</div>
          <div className="text-xs text-[#7A6451]">Daily encrypted sync via unidirectional optical diode</div>
        </div>
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Cold Storage Archive</span>
            <span className="w-2 h-2 rounded-full bg-blue-600" />
          </div>
          <div className="text-sm font-bold text-[#2A1810]">LTO-8 Magnetic Tape Cartridges</div>
          <div className="text-xs text-[#7A6451]">End-of-term physical vaulting under Quartermaster custody</div>
        </div>
      </div>

      {/* Backups Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#E8DEC8] flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#2A1810] uppercase tracking-wider">
            Verified Snapshot History ({backups.length})
          </h3>
          <span className="text-[11px] text-[#7A6451]">
            All archives sealed with SHA-256 HMAC
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Archive Filename</th>
                <th className="py-2.5 px-4">Created Timestamp</th>
                <th className="py-2.5 px-4">Size</th>
                <th className="py-2.5 px-4">Backup Type</th>
                <th className="py-2.5 px-4">Storage Destination</th>
                <th className="py-2.5 px-4 text-center">Integrity Status</th>
                <th className="py-2.5 px-4 font-mono text-[11px]">SHA-256 Checksum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {backups.map((bk) => (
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
                  <td className="py-3 px-4 text-[#7A6451]">{bk.storageTarget}</td>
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
