import React, { useState } from "react";
import { X, Lock, ShieldCheck } from "lucide-react";

interface MarksLockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: {
    scope: "GLOBAL" | "ASSESSMENT" | "CLASS_SUBJECT" | "USER";
    reason: string;
  }) => void;
  defaultScope?: "GLOBAL" | "ASSESSMENT" | "CLASS_SUBJECT" | "USER";
}

export const MarksLockModal: React.FC<MarksLockModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  defaultScope = "ASSESSMENT",
}) => {
  const [scope, setScope] = useState<"GLOBAL" | "ASSESSMENT" | "CLASS_SUBJECT" | "USER">(
    defaultScope
  );
  const [reason, setReason] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    onConfirm({ scope, reason });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-5 py-4 flex items-center justify-between border-b border-[#761C2C]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#E5C378]" />
            </div>
            <div>
              <h2 className="text-base font-serif font-bold text-[#F8F2E8]">
                Lock Marks Entry
              </h2>
              <p className="text-xs text-[#E0D3C1]">
                Enforce Statutory Access Lockdown
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs text-[#2A1810]">
          <div>
            <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
              Lockout Scope
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as any)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
            >
              <option value="ASSESSMENT">Current Assessment (CSE201 Theory)</option>
              <option value="CLASS_SUBJECT">Class & Subject (Class B-1, CSE201)</option>
              <option value="GLOBAL">Global Academy Lockdown</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
              Statutory Lockdown Reason
            </label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Assessment deadline expired; marks sealed for Result Moderation Board review."
              className="w-full bg-white border border-[#D5C6AF] rounded-lg p-2.5 focus:ring-1 focus:ring-[#7A1526]"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E8DEC8]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#D5C6AF] bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!reason.trim()}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[#7A1526] hover:bg-[#63101E] disabled:opacity-50 text-white font-semibold shadow-sm border border-[#8E1B2D]"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Confirm & Enforce Lock</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

