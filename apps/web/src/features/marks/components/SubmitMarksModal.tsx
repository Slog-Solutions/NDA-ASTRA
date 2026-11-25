import React, { useState } from "react";
import { X, CheckCircle2, AlertTriangle, ShieldAlert } from "lucide-react";
import { AssessmentDetail } from "../types/marks.types";

interface SubmitMarksModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (note?: string) => void;
  assessment: AssessmentDetail;
  totalCadets: number;
  enteredCount: number;
  absentCount: number;
  atcCount: number;
  isSubmitting: boolean;
}

export const SubmitMarksModal: React.FC<SubmitMarksModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  assessment,
  totalCadets,
  enteredCount,
  absentCount,
  atcCount,
  isSubmitting,
}) => {
  const [submissionNote, setSubmissionNote] = useState("");
  const [isConfirmed, setIsConfirmed] = useState(false);

  if (!isOpen) return null;

  const missingCount = Math.max(0, totalCadets - (enteredCount + absentCount + atcCount));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-5 py-4 flex items-center justify-between border-b border-[#761C2C]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-[#E5C378]" />
            </div>
            <div>
              <h2 className="text-base font-serif font-bold text-[#F8F2E8]">
                Confirm Marks Submission
              </h2>
              <p className="text-xs text-[#E0D3C1] font-sans">
                Official Examination Roster Handover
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
        <div className="p-6 space-y-4 text-xs text-[#2A1810]">
          {/* Summary Details */}
          <div className="bg-white p-4 rounded-xl border border-[#E8DEC8] space-y-2">
            <div className="flex justify-between border-b border-[#F5EFE6] pb-1.5">
              <span className="text-[#6C533E]">Subject & Exam:</span>
              <span className="font-semibold">{assessment.subjectCode} — {assessment.subjectName}</span>
            </div>
            <div className="flex justify-between border-b border-[#F5EFE6] pb-1.5">
              <span className="text-[#6C533E]">Total Eligible Cadets:</span>
              <span className="font-bold">{totalCadets}</span>
            </div>
            <div className="flex justify-between border-b border-[#F5EFE6] pb-1.5">
              <span className="text-[#6C533E]">Marks Entered:</span>
              <span className="font-bold text-[#03543F]">{enteredCount}</span>
            </div>
            <div className="flex justify-between border-b border-[#F5EFE6] pb-1.5">
              <span className="text-[#6C533E]">Absent / Special Cases:</span>
              <span className="font-bold text-[#854D0E]">{absentCount} Absent {atcCount > 0 ? `, ${atcCount} ATC` : ""}</span>
            </div>
            {missingCount > 0 && (
              <div className="flex justify-between text-red-600 font-bold">
                <span>Missing Entries:</span>
                <span>{missingCount}</span>
              </div>
            )}
          </div>

          {/* Statutory Lock Warning */}
          <div className="p-3 bg-[#FEF08A]/30 rounded-lg border border-[#FDE047]/60 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5" />
            <p className="text-[11px] text-[#723B13] leading-relaxed">
              Once submitted, marks entry becomes <strong>read-only</strong>. Any further modifications require formal Result Admin approval via the Marks Correction & Amendment workflow.
            </p>
          </div>

          {/* Submission Remarks */}
          <div>
            <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
              Submission Remarks / Discretionary Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={submissionNote}
              onChange={(e) => setSubmissionNote(e.target.value)}
              placeholder="e.g. End-semester theory evaluation completed and verified by internal examiner."
              className="w-full bg-white border border-[#D5C6AF] rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-[#7A1526]"
            />
          </div>

          {/* Declaration Checkbox */}
          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isConfirmed}
              onChange={(e) => setIsConfirmed(e.target.checked)}
              className="rounded border-[#C5A059] text-[#7A1526] focus:ring-[#7A1526] mt-0.5"
            />
            <span className="text-[11px] text-[#4A3222] font-medium leading-tight">
              I certify that all marks entered above are verified against original answer scripts in accordance with NDA examination bylaws.
            </span>
          </label>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#F6EFE5] border-t border-[#E8DEC8] flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#D5C6AF] bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            disabled={!isConfirmed || isSubmitting || missingCount > 0}
            onClick={() => onConfirm(submissionNote)}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[#7A1526] hover:bg-[#63101E] disabled:opacity-50 text-white font-semibold shadow-sm border border-[#8E1B2D] cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>{isSubmitting ? "Submitting Marks..." : "Confirm & Submit"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

