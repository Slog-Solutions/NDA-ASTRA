import React from "react";
import { X, Upload, AlertCircle } from "lucide-react";

interface BulkScheduleImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkScheduleImportModal: React.FC<BulkScheduleImportModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-5 py-4 flex items-center justify-between border-b border-[#761C2C]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center">
              <Upload className="w-5 h-5 text-[#E5C378]" />
            </div>
            <div>
              <h2 className="text-base font-serif font-bold text-[#F8F2E8]">
                Import Examination Timetable
              </h2>
              <p className="text-xs text-[#E0D3C1]">
                Server-side batch import status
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

        <div className="p-6 space-y-4">
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">Bulk Schedule Import Not Available</div>
              <p className="leading-relaxed">
                Bulk CSV/Excel timetable import is not yet implemented on the backend. Please schedule examinations individually using <strong>Schedule Exam</strong>.
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#7A1526] text-white hover:bg-[#8C1B2E]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
