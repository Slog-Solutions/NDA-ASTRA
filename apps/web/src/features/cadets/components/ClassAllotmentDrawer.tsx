import React, { useState, useEffect } from "react";
import { X, Layers, CheckCircle2, History } from "lucide-react";
import type { CadetDetail } from "../types/cadet.types";
import { allocateClass } from "../services/cadet.service";
import { apiRequest } from "../../../lib/api";

interface ClassAllotmentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cadet: CadetDetail | null;
  onSuccess: () => void;
  classes: { id: string; code: string; name: string }[];
}

export const ClassAllotmentDrawer: React.FC<ClassAllotmentDrawerProps> = ({
  isOpen,
  onClose,
  cadet,
  onSuccess,
  classes,
}) => {
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || "");
  const [academicYearId, setAcademicYearId] = useState("");
  const [reason, setReason] = useState("Regular Academic Re-allocation");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    apiRequest<{ items?: { id: string; isCurrent?: boolean }[] }>("/api/v1/masters/academic-years?pageSize=20")
      .then((res) => {
        const items = res.items ?? [];
        const cur = items.find((i) => i.isCurrent) ?? items[0];
        if (cur) setAcademicYearId(cur.id);
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen || !cadet) return null;

  const currentClass = cadet.allocations?.[0]?.classGroup?.name || "A-1";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatusMsg("");
    try {
      await allocateClass(
        cadet.id,
        selectedClassId,
        academicYearId,
        reason
      );
      setStatusMsg("Class allotment updated successfully.");
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 700);
    } catch (err: any) {
      setStatusMsg(err.message || "Failed to update allocation.");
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
            <Layers className="w-5 h-5 text-[#D4AF37]" />
            <div>
              <h3 className="font-serif font-bold text-base tracking-tight">Class Allotment</h3>
              <p className="text-xs text-[#E8DDD0]">
                {cadet.fullName} ({cadet.academyNumber})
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

        {/* Form Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
          {statusMsg && (
            <div className="p-3 rounded-lg bg-green-50 text-green-800 border border-green-200">
              {statusMsg}
            </div>
          )}

          {/* Current Allocation Info */}
          <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] space-y-1.5">
            <h4 className="font-semibold text-xs text-[#761C2C] dark:text-[#D4AF37]">
              Current Allotment
            </h4>
            <div className="flex justify-between">
              <span className="text-[#8C7A6B]">Current Class Section:</span>
              <strong className="text-[#231A17] dark:text-[#F8F2E8] font-mono">{currentClass}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8C7A6B]">Squadron:</span>
              <span>{cadet.squadron?.name || "Alpha"}</span>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                New Class Section Allotment *
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8]"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Reason for Re-allocation *
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8]"
                placeholder="Reason for class change..."
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white font-bold shadow-md transition-all text-xs"
              >
                {isSubmitting ? "Allocating Class..." : "Confirm & Update Allotment"}
              </button>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] text-right">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-[#D5C6B5] dark:border-[#4B3632] text-xs font-medium hover:bg-[#F0E6D8]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
