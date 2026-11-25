import React from "react";
import { X, Upload, AlertCircle } from "lucide-react";

interface BulkFacultyImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkFacultyImportModal: React.FC<BulkFacultyImportModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-2xl overflow-hidden flex flex-col">
        <div className="p-5 bg-gradient-to-r from-[#50131E] to-[#761C2C] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
              <Upload className="w-5 h-5 text-[#E5C378]" />
            </div>
            <div>
              <h3 className="text-base font-serif font-bold tracking-wide">
                Bulk Import Faculty Records
              </h3>
              <p className="text-xs text-[#E0D3C1]">
                Server-side batch import status
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">Bulk Import Endpoint Not Available</div>
              <p className="leading-relaxed">
                Bulk CSV/Excel import is not yet implemented on the backend for Faculty records. Please use the <strong>Add Instructor</strong> form to create records individually.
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
