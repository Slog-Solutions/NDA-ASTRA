import React, { useState } from "react";
import { X, Edit2, ShieldAlert } from "lucide-react";
import type { CadetDetail } from "../types/cadet.types";
import { updateCadet } from "../services/cadet.service";

interface EditCadetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cadet: CadetDetail | null;
  onSuccess: () => void;
}

export const EditCadetDrawer: React.FC<EditCadetDrawerProps> = ({
  isOpen,
  onClose,
  cadet,
  onSuccess,
}) => {
  const [fullName, setFullName] = useState(cadet?.fullName || "");
  const [fullNameHindi, setFullNameHindi] = useState(cadet?.fullNameHindi || "");
  const [fatherName, setFatherName] = useState(cadet?.fatherName || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  if (!isOpen || !cadet) return null;

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatusMsg("");
    try {
      await updateCadet(cadet.id, {
        fullName,
        fullNameHindi,
        fatherName,
      });
      setStatusMsg("Cadet updated successfully.");
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 700);
    } catch (err: any) {
      setStatusMsg(err.message || "Failed to update cadet.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-sm flex justify-end animate-fade-in select-none">
      <div className="w-full max-w-md bg-white dark:bg-[#1E1614] h-full shadow-2xl flex flex-col justify-between border-l border-[#D5C6B5] dark:border-[#4B3632]">
        {/* Header */}
        <div className="bg-[#761C2C] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Edit2 className="w-5 h-5 text-[#D4AF37]" />
            <div>
              <h3 className="font-serif font-bold text-base tracking-tight">Edit Cadet Profile</h3>
              <p className="text-xs text-[#E8DDD0]">
                {cadet.academyNumber} • {cadet.fullName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {statusMsg && (
            <div className="p-3 rounded-lg bg-green-50 text-green-800 border border-green-200">
              {statusMsg}
            </div>
          )}

          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Cadet Full Name (English)
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8]"
              />
            </div>

            <div>
              <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Cadet Full Name (Devanagari Hindi)
              </label>
              <input
                type="text"
                value={fullNameHindi}
                onChange={(e) => setFullNameHindi(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8]"
              />
            </div>

            <div>
              <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Father's Name
              </label>
              <input
                type="text"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8]"
              />
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-amber-800 dark:text-amber-200 text-[11px] flex gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                Changes to institutional records are logged in the tamper-evident audit trail under your authenticated role.
              </span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white font-bold shadow-md transition-all text-xs"
            >
              {isSubmitting ? "Saving Changes..." : "Save Changes"}
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] text-right">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-[#D5C6B5] dark:border-[#4B3632] text-xs font-medium hover:bg-[#F0E6D8]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
