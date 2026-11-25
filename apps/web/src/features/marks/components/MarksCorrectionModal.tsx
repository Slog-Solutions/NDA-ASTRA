import React, { useState } from "react";
import { X, FileEdit, ArrowRight, ShieldCheck } from "lucide-react";
import { CadetMarkRow } from "../types/marks.types";

interface MarksCorrectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  cadet: CadetMarkRow | null;
  maxMarks: number;
  onConfirm: (data: {
    marksEntryId: string;
    newMarks: number | null;
    newAbsent: boolean;
    reason: string;
  }) => void;
}

export const MarksCorrectionModal: React.FC<MarksCorrectionModalProps> = ({
  isOpen,
  onClose,
  cadet,
  maxMarks,
  onConfirm,
}) => {
  const [newMarksStr, setNewMarksStr] = useState("");
  const [isAbsent, setIsAbsent] = useState(false);
  const [reason, setReason] = useState("");

  if (!isOpen || !cadet) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || reason.trim().length < 10) return;

    onConfirm({
      marksEntryId: cadet.cadetId,
      newMarks: isAbsent ? null : Number(newMarksStr),
      newAbsent: isAbsent,
      reason: reason.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-5 py-4 flex items-center justify-between border-b border-[#761C2C]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center">
              <FileEdit className="w-5 h-5 text-[#E5C378]" />
            </div>
            <div>
              <h2 className="text-base font-serif font-bold text-[#F8F2E8]">
                Marks Correction & Amendment
              </h2>
              <p className="text-xs text-[#E0D3C1]">
                Formal Audit-Logged Mark Modification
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

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs text-[#2A1810]">
          {/* Cadet Information Banner */}
          <div className="bg-white p-3.5 rounded-xl border border-[#E8DEC8] flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#6C533E]">Cadet Reference</span>
              <div className="font-serif font-bold text-sm text-[#111827] mt-0.5">
                {cadet.cadetName} ({cadet.academyNo})
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-[#6C533E]">Current Mark</span>
              <div className="font-bold text-sm text-[#7A1526] mt-0.5">
                {cadet.isAbsent ? "Absent (AB)" : `${cadet.marks} / ${maxMarks}`}
              </div>
            </div>
          </div>

          {/* Value Comparison */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-3 bg-[#FAF6F0] rounded-xl border border-[#E8DEC8]">
            <div className="text-center p-2 bg-white rounded-lg border border-[#D5C6AF]">
              <span className="text-[10px] text-[#6C533E] uppercase font-semibold">Previous Value</span>
              <div className="font-serif font-bold text-base text-[#4B5563] mt-1">
                {cadet.displayMarks || "None"}
              </div>
            </div>

            <ArrowRight className="w-5 h-5 text-[#C5A059]" />

            <div className="text-center p-2 bg-white rounded-lg border border-[#7A1526]/50">
              <span className="text-[10px] text-[#7A1526] uppercase font-semibold">Proposed Value</span>
              <input
                type="number"
                min={0}
                max={maxMarks}
                disabled={isAbsent}
                value={isAbsent ? "" : newMarksStr}
                onChange={(e) => setNewMarksStr(e.target.value)}
                placeholder={isAbsent ? "AB" : "Enter"}
                className="w-full text-center font-bold text-base mt-1 text-[#7A1526] outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="absent-check"
              checked={isAbsent}
              onChange={(e) => setIsAbsent(e.target.checked)}
              className="rounded border-[#C5A059] text-[#7A1526]"
            />
            <label htmlFor="absent-check" className="text-xs text-[#4A3222] font-medium cursor-pointer">
              Mark as Absent (Leave blank / AB)
            </label>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
              Justification / Reason for Amendment (Min 10 characters)
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Detailed justification (e.g. Re-totaling error detected in Section B Question 3 verified by Course OIC)."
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
              disabled={reason.trim().length < 10 || (!isAbsent && newMarksStr === "")}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[#7A1526] hover:bg-[#63101E] disabled:opacity-50 text-white font-semibold shadow-sm border border-[#8E1B2D]"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Submit for HoF Approval</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

