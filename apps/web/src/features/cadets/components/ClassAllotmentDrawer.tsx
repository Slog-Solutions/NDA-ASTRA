import React, { useEffect, useMemo, useState } from "react";
import { X, Layers, AlertCircle, CheckCircle2, Info } from "lucide-react";
import type { CadetDetail } from "../types/cadet.types";
import { allocateClass, fetchCadetById } from "../services/cadet.service";
import { apiRequest } from "../../../lib/api";
import type { CadetWizardMasterData } from "./AddNewCadetModal";

interface ClassAllotmentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cadet: CadetDetail | null;
  onSuccess: () => void;
  classes: CadetWizardMasterData["classes"];
}

export const ClassAllotmentDrawer: React.FC<ClassAllotmentDrawerProps> = ({
  isOpen,
  onClose,
  cadet,
  onSuccess,
  classes,
}) => {
  const [detail, setDetail] = useState<CadetDetail | null>(cadet);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [academicYearId, setAcademicYearId] = useState("");
  const [academicYears, setAcademicYears] = useState<{ id: string; label: string; isCurrent?: boolean }[]>([]);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !cadet?.id) return;
    let active = true;
    setDetail(cadet);
    setSelectedClassId("");
    setReason("");
    setErrorMsg(null);
    setSuccessMsg(null);

    void fetchCadetById(cadet.id)
      .then((d) => {
        if (active) setDetail(d);
      })
      .catch(() => {});

    void apiRequest<{ items?: { id: string; label: string; isCurrent?: boolean }[] }>(
      "/api/v1/masters/academic-years?pageSize=20"
    )
      .then((res) => {
        if (!active) return;
        const items = res.items ?? [];
        setAcademicYears(items);
        const cur = items.find((i) => i.isCurrent) ?? items[0];
        if (cur) setAcademicYearId(cur.id);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isOpen, cadet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeOpenAlloc = useMemo(
    () => detail?.allocations?.find((a) => !a.toDate) ?? null,
    [detail?.allocations]
  );

  const eligibleClasses = useMemo(() => {
    const cadetCourseId = detail?.course?.id;
    return classes.filter((cl) => {
      if (cl.active === false) return false;
      if (cadetCourseId && cl.courseId && cl.courseId !== cadetCourseId) return false;
      return true;
    });
  }, [classes, detail?.course?.id]);

  const selectedClass = useMemo(
    () => eligibleClasses.find((cl) => cl.id === selectedClassId) ?? null,
    [eligibleClasses, selectedClassId]
  );

  if (!isOpen || !cadet) return null;

  const currentClassLabel = activeOpenAlloc?.classGroup
    ? `${activeOpenAlloc.classGroup.code} — ${activeOpenAlloc.classGroup.name}`
    : detail?.currentClass
    ? `${detail.currentClass.code} — ${detail.currentClass.name}`
    : "Unassigned";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId) {
      setErrorMsg("Please select a target class.");
      return;
    }
    if (!academicYearId) {
      setErrorMsg("Please select an Academic Year.");
      return;
    }
    if (reason.trim().length < 3) {
      setErrorMsg("Please enter a reassignment reason (at least 3 characters).");
      return;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await allocateClass(cadet.id, selectedClassId, academicYearId, reason.trim());
      setSuccessMsg("Class allocation updated and recorded in audit trail.");
      onSuccess();
      setTimeout(() => {
        onClose();
      }, 450);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to update class allocation.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const cls =
    "w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8]";

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-sm flex justify-end">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manage Class Allocation"
        className="w-full max-w-md bg-white dark:bg-[#1E1614] h-full shadow-2xl flex flex-col justify-between border-l border-[#D5C6B5] dark:border-[#4B3632]"
      >
        {/* Header */}
        <div className="bg-[#761C2C] text-white p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-5 h-5 text-[#D4AF37] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-serif font-bold text-base tracking-tight">Manage Class Allocation</h3>
              <p className="text-xs text-[#E8DDD0] truncate">
                {detail?.fullName ?? cadet.fullName} ({detail?.academyNumber ?? cadet.academyNumber})
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close class allocation drawer"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {errorMsg && (
            <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-[#B3261E] border border-[#FAD2CF] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div role="status" className="p-3 rounded-lg bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Current Allocation Info */}
          <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] space-y-1.5">
            <h4 className="font-semibold text-xs text-[#761C2C] dark:text-[#D4AF37]">Current Academic Assignment</h4>
            <div className="flex justify-between gap-2">
              <span className="text-[#8C7A6B]">Course:</span>
              <strong>{detail?.course ? `${detail.course.code} — ${detail.course.name}` : "Unassigned"}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#8C7A6B]">Current Class:</span>
              <strong className="font-mono">{currentClassLabel}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#8C7A6B]">Squadron:</span>
              <span>{detail?.squadron ? `${detail.squadron.code} — ${detail.squadron.name}` : "Unassigned"}</span>
            </div>
          </div>

          <form id="class-alloc-form" onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="alloc-ay" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Academic Year *
              </label>
              <select
                id="alloc-ay"
                value={academicYearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                className={cls}
              >
                <option value="">— Select Academic Year —</option>
                {academicYears.map((ay) => (
                  <option key={ay.id} value={ay.id}>
                    {ay.label}
                    {ay.isCurrent ? " (Current)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="alloc-class" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Target Class *
              </label>
              {eligibleClasses.length === 0 ? (
                <div className="p-3 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-[#8A5300]">
                  No active classes match this cadet&apos;s course. Configure a class in Academic Setup → Classes first.
                </div>
              ) : (
                <select
                  id="alloc-class"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className={cls}
                >
                  <option value="">— Select Target Class —</option>
                  {eligibleClasses.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {cl.code} — {cl.name}
                      {cl.semester?.label ? ` (${cl.semester.label})` : ""}
                      {cl._count?.allocations != null ? ` · ${cl._count.allocations} enrolled` : ""}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="alloc-reason" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Reassignment Reason * (min 3 characters)
              </label>
              <textarea
                id="alloc-reason"
                rows={3}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter official reason for class allocation or reassignment"
                className={cls}
              />
            </div>

            {selectedClass && (
              <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E8DDCE] space-y-1 text-[11.5px]">
                <div className="font-semibold text-[#761C2C]">Proposed Change Review</div>
                <div>
                  {currentClassLabel} &rarr;{" "}
                  <strong>
                    {selectedClass.code} — {selectedClass.name}
                  </strong>
                  {selectedClass._count?.allocations != null && (
                    <span className="text-[#6B5B51]"> (Current occupancy: {selectedClass._count.allocations})</span>
                  )}
                </div>
              </div>
            )}

            <div className="p-3 rounded-lg bg-[#E8EEF9] border border-[#D2DEF2] text-[#1E4E8C] text-[11px] flex gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Manual class reassignment closes the previous open allocation and records an audit entry. Note: manual
                reassignment currently permits exceeding automatic allotment rule capacity (Policy Decision #55 pending).
              </span>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-[#D5C6B5] bg-white text-xs font-medium hover:bg-[#F0E6D8]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="class-alloc-form"
            disabled={isSubmitting || eligibleClasses.length === 0 || !selectedClassId || reason.trim().length < 3}
            className="px-4 py-1.5 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white font-bold text-xs disabled:opacity-50"
          >
            {isSubmitting ? "Saving…" : "Confirm Allocation"}
          </button>
        </div>
      </div>
    </div>
  );
};
