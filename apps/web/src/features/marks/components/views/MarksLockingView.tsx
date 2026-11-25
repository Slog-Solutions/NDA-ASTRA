import React, { useState } from "react";
import { Lock, Unlock, Plus, Search, ShieldCheck } from "lucide-react";
import { MarksLockRecord } from "../../types/marks.types";

interface MarksLockingViewProps {
  locks: MarksLockRecord[];
  onOpenCreateLock: () => void;
  onUnlock: (id: string, reason: string) => void;
}

export const MarksLockingView: React.FC<MarksLockingViewProps> = ({
  locks,
  onOpenCreateLock,
  onUnlock,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [unlockTargetId, setUnlockTargetId] = useState<string | null>(null);
  const [unlockReason, setUnlockReason] = useState("");

  const filtered = locks.filter(
    (l) =>
      l.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.lockedBy.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.scope.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleConfirmUnlock = (id: string) => {
    if (!unlockReason.trim()) return;
    onUnlock(id, unlockReason);
    setUnlockTargetId(null);
    setUnlockReason("");
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Marks Locking & Access Controls
            </h2>
            <p className="text-xs text-[#7A6451]">
              Statutory exam lockdowns, automatic cutoff enforcement, and controlled unlocking.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <input
              type="text"
              placeholder="Search lock records..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
            />
            <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            onClick={onOpenCreateLock}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7A1526] hover:bg-[#63101E] text-white font-sans text-xs font-semibold shadow-sm border border-[#8E1B2D] shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Apply Lock</span>
          </button>
        </div>
      </div>

      {/* Locks Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6EFE5] text-[#5C4533] text-[11px] font-bold uppercase tracking-wider border-b border-[#E8DEC8]">
                <th className="py-3 px-4">Lock Scope</th>
                <th className="py-3 px-4">Scope Target</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Enforced By</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-xs font-sans text-[#2A1810]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#F7F1E6]">
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#FAF2E6] text-[#7A1526] border border-[#C5A059]/40">
                      {item.scope}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#111827]">
                    {item.title}
                  </td>
                  <td className="py-3 px-4 max-w-xs text-[#4B5563] text-[11px]">
                    {item.reason}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#111827]">{item.lockedBy}</div>
                    <div className="text-[10px] text-[#7A6451]">{item.lockedAt}</div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        item.active
                          ? "bg-[#DEF7EC] text-[#03543F]"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {item.active ? "ACTIVE LOCK" : "RELEASED"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {item.active ? (
                      <button
                        onClick={() => setUnlockTargetId(item.id)}
                        className="px-2.5 py-1 rounded bg-white hover:bg-red-50 text-[#9B1C1C] border border-[#F8B4B4] text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        Unlock
                      </button>
                    ) : (
                      <span className="text-[10px] text-gray-400 italic">Unlocked</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Unlock Dialog */}
      {unlockTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#FCF9F5] rounded-xl border border-[#D5C6AF] p-5 w-full max-w-md shadow-xl">
            <h3 className="font-serif font-bold text-base text-[#7A1526] mb-2 flex items-center gap-2">
              <Unlock className="w-4 h-4 text-[#C5A059]" />
              Authorized Unlock Request
            </h3>
            <p className="text-xs text-[#6C533E] mb-3">
              Please record the official authorization reason for reopening marks entry.
            </p>
            <textarea
              rows={3}
              required
              value={unlockReason}
              onChange={(e) => setUnlockReason(e.target.value)}
              placeholder="e.g. Reopened per DCCI order for verified makeup examinations."
              className="w-full p-2.5 bg-white border border-[#D5C6AF] rounded-lg text-xs"
            />
            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => {
                  setUnlockTargetId(null);
                  setUnlockReason("");
                }}
                className="px-3.5 py-1.5 bg-white border border-[#D5C6AF] rounded text-xs"
              >
                Cancel
              </button>
              <button
                disabled={!unlockReason.trim()}
                onClick={() => handleConfirmUnlock(unlockTargetId)}
                className="px-4 py-1.5 bg-[#7A1526] text-white rounded text-xs font-semibold disabled:opacity-50"
              >
                Confirm Unlock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

