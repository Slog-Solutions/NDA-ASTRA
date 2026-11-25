import React from "react";
import { Upload, X, AlertCircle } from "lucide-react";

interface BulkSubjectImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkSubjectImportModal: React.FC<BulkSubjectImportModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in select-none">
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#D5C6B5] dark:border-[#4B3632] shadow-2xl max-w-lg w-full overflow-hidden flex flex-col">
        <div className="bg-[#761C2C] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base tracking-tight">
                Bulk Subject Upload
              </h3>
              <p className="text-xs text-[#E8DDD0]">
                Server-side batch import status
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">Bulk Import Endpoint Not Available</div>
              <p className="leading-relaxed">
                Bulk CSV/Excel import is not yet implemented on the backend for Subjects. Please use the <strong>Add Subject</strong> form to create subjects individually.
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#761C2C] text-white hover:bg-[#8A2134]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
