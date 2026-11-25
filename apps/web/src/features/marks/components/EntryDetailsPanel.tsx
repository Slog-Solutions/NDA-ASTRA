import React from "react";
import { Info, BarChart2, Save, CheckCircle2, Lock } from "lucide-react";
import { AssessmentDetail } from "../types/marks.types";

interface EntryDetailsPanelProps {
  assessment: AssessmentDetail;
  totalCadets: number;
  completedCount: number;
  progressPercent: number;
  isSaving: boolean;
  isSubmitting: boolean;
  onSaveDraft: () => void;
  onSubmitMarks: () => void;
  onLockMarks: () => void;
}

export const EntryDetailsPanel: React.FC<EntryDetailsPanelProps> = ({
  assessment,
  totalCadets,
  completedCount,
  progressPercent,
  isSaving,
  isSubmitting,
  onSaveDraft,
  onSubmitMarks,
  onLockMarks,
}) => {
  return (
    <div className="space-y-4">
      {/* 1. Entry Details Card matching reference */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm">
        <h3 className="text-sm font-serif font-bold text-[#7A1526] flex items-center gap-2 mb-3 pb-2 border-b border-[#EFE5D4]">
          <Info className="w-4 h-4 text-[#7A1526]" />
          Entry Details
        </h3>

        <div className="space-y-2 text-xs font-sans">
          <div className="grid grid-cols-[100px_10px_1fr] items-center text-[#4A3222]">
            <span className="text-[#6C533E]">Subject Code</span>
            <span>:</span>
            <span className="font-semibold text-[#111827]">{assessment.subjectCode}</span>
          </div>

          <div className="grid grid-cols-[100px_10px_1fr] items-center text-[#4A3222]">
            <span className="text-[#6C533E]">Subject Name</span>
            <span>:</span>
            <span className="font-semibold text-[#111827]">{assessment.subjectName}</span>
          </div>

          <div className="grid grid-cols-[100px_10px_1fr] items-center text-[#4A3222]">
            <span className="text-[#6C533E]">Exam Type</span>
            <span>:</span>
            <span className="font-semibold text-[#111827]">{assessment.examType}</span>
          </div>

          <div className="grid grid-cols-[100px_10px_1fr] items-center text-[#4A3222]">
            <span className="text-[#6C533E]">Max Marks</span>
            <span>:</span>
            <span className="font-bold text-[#111827]">{assessment.maxMarks}</span>
          </div>

          <div className="grid grid-cols-[100px_10px_1fr] items-center text-[#4A3222]">
            <span className="text-[#6C533E]">Entry Window</span>
            <span>:</span>
            <span className="font-semibold text-[#111827]">{assessment.entryWindow}</span>
          </div>

          <div className="grid grid-cols-[100px_10px_1fr] items-center text-[#4A3222] pt-1">
            <span className="text-[#6C533E]">Current Status</span>
            <span>:</span>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[#DEF7EC] text-[#03543F] border border-[#31C48D]/30">
                {assessment.currentStatus}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Entry Progress Card matching reference */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs font-sans mb-2">
          <div className="flex items-center gap-1.5 font-serif font-bold text-[#7A1526]">
            <BarChart2 className="w-4 h-4 text-[#7A1526]" />
            <span>Entry Progress</span>
          </div>
          <div className="text-xs font-semibold text-[#2A1810]">
            <span>{totalCadets} / {totalCadets} Cadets</span>
            <span className="ml-2 text-[#03543F] font-bold">{progressPercent}%</span>
          </div>
        </div>

        {/* Green Progress Bar */}
        <div className="w-full h-3 bg-[#E5E7EB] rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#22C55E] to-[#16A34A] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* 3. Action Buttons Row matching reference */}
      <div className="grid grid-cols-3 gap-2.5 pt-1">
        {/* Save Draft */}
        <button
          onClick={onSaveDraft}
          disabled={isSaving}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-sans text-xs font-semibold border border-[#D5C6AF] shadow-sm transition-all cursor-pointer"
        >
          <Save className="w-3.5 h-3.5 text-[#7A6451]" />
          <span>{isSaving ? "Saving..." : "Save Draft"}</span>
        </button>

        {/* Submit Marks (Primary Maroon) */}
        <button
          onClick={onSubmitMarks}
          disabled={isSubmitting}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#7A1526] hover:bg-[#63101E] text-white font-sans text-xs font-semibold shadow-sm border border-[#8E1B2D] transition-all cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-white" />
          <span>{isSubmitting ? "Submitting..." : "Submit Marks"}</span>
        </button>

        {/* Lock Marks */}
        <button
          onClick={onLockMarks}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-sans text-xs font-semibold border border-[#D5C6AF] shadow-sm transition-all cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5 text-[#7A6451]" />
          <span>Lock Marks</span>
        </button>
      </div>
    </div>
  );
};

