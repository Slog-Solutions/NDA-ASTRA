import React, { useEffect, useMemo, useState } from "react";
import { X, Edit2, ShieldAlert } from "lucide-react";
import type { CadetDetail } from "../types/cadet.types";
import { fetchCadetById, updateCadet } from "../services/cadet.service";
import type { CadetWizardMasterData } from "./AddNewCadetModal";

interface EditCadetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cadet: CadetDetail | null;
  masterData?: Pick<CadetWizardMasterData, "courses" | "squadrons">;
  onSuccess: () => void;
}

const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");

export const EditCadetDrawer: React.FC<EditCadetDrawerProps> = ({
  isOpen,
  onClose,
  cadet,
  masterData,
  onSuccess,
}) => {
  const [fullName, setFullName] = useState(cadet?.fullName || "");
  const [fullNameHindi, setFullNameHindi] = useState(cadet?.fullNameHindi || "");
  const [fatherName, setFatherName] = useState(cadet?.fatherName || "");
  const [dateOfBirth, setDateOfBirth] = useState(toDateInput(cadet?.dateOfBirth));
  const [dateOfReporting, setDateOfReporting] = useState(toDateInput(cadet?.dateOfReporting));
  const [courseId, setCourseId] = useState(cadet?.course?.id || "");
  const [squadronId, setSquadronId] = useState(cadet?.squadron?.id || "");
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !cadet?.id) return;
    let active = true;
    setErrorMsg(null);
    setSuccessMsg(null);
    setFullName(cadet.fullName || "");
    setFullNameHindi(cadet.fullNameHindi || "");
    setFatherName(cadet.fatherName || "");
    setDateOfBirth(toDateInput(cadet.dateOfBirth));
    setDateOfReporting(toDateInput(cadet.dateOfReporting));
    setCourseId(cadet.course?.id || "");
    setSquadronId(cadet.squadron?.id || "");

    setLoadingDetail(true);
    void fetchCadetById(cadet.id)
      .then((detail) => {
        if (!active) return;
        setFullName(detail.fullName || "");
        setFullNameHindi(detail.fullNameHindi || "");
        setFatherName(detail.fatherName || "");
        setDateOfBirth(toDateInput(detail.dateOfBirth));
        setDateOfReporting(toDateInput(detail.dateOfReporting));
        setCourseId(detail.course?.id || "");
        setSquadronId(detail.squadron?.id || "");
      })
      .catch(() => {
        /* keep initial summary values if detail lookup fails */
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, cadet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const courses = useMemo(
    () => (masterData?.courses ?? []).filter((c) => c.active !== false || c.id === courseId),
    [masterData?.courses, courseId]
  );
  const squadrons = useMemo(
    () => (masterData?.squadrons ?? []).filter((sq) => sq.active !== false || sq.id === squadronId),
    [masterData?.squadrons, squadronId]
  );

  if (!isOpen || !cadet) return null;

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setErrorMsg("Cadet Full Name (English) is required.");
      return;
    }
    if (dateOfBirth && dateOfReporting && dateOfReporting < dateOfBirth) {
      setErrorMsg("Date of Reporting cannot be earlier than Date of Birth.");
      return;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateCadet(cadet.id, {
        fullName: fullName.trim(),
        fullNameHindi: fullNameHindi.trim() || null,
        fatherName: fatherName.trim() || null,
        dateOfBirth: dateOfBirth || null,
        dateOfReporting: dateOfReporting || null,
        courseId: courseId || null,
        squadronId: squadronId || null,
      });
      setSuccessMsg("Cadet profile updated.");
      onSuccess();
      setTimeout(() => {
        onClose();
      }, 450);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to update cadet.");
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
        aria-label="Edit Cadet Profile"
        className="w-full max-w-md bg-white dark:bg-[#1E1614] h-full shadow-2xl flex flex-col justify-between border-l border-[#D5C6B5] dark:border-[#4B3632]"
      >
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
            aria-label="Close edit drawer"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {loadingDetail && <div className="text-[#6B5B51]">Loading latest cadet details…</div>}
          {errorMsg && (
            <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-[#B3261E] border border-[#FAD2CF]">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div role="status" className="p-3 rounded-lg bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Cadet Full Name (English) *
              </label>
              <input type="text" maxLength={160} value={fullName} onChange={(e) => setFullName(e.target.value)} className={cls} />
            </div>

            <div>
              <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Cadet Full Name (Devanagari Hindi)
              </label>
              <input type="text" maxLength={160} value={fullNameHindi} onChange={(e) => setFullNameHindi(e.target.value)} className={cls} />
            </div>

            <div>
              <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Father&apos;s Name
              </label>
              <input type="text" maxLength={160} value={fatherName} onChange={(e) => setFatherName(e.target.value)} className={cls} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">Date of Birth</label>
                <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={cls} />
              </div>
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">Date of Reporting</label>
                <input type="date" value={dateOfReporting} onChange={(e) => setDateOfReporting(e.target.value)} className={cls} />
              </div>
            </div>

            {courses.length > 0 && (
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">Batch / Course</label>
                <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className={cls}>
                  <option value="">— Unassigned —</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {squadrons.length > 0 && (
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">Squadron</label>
                <select value={squadronId} onChange={(e) => setSquadronId(e.target.value)} className={cls}>
                  <option value="">— Unassigned —</option>
                  {squadrons.map((sq) => (
                    <option key={sq.id} value={sq.id}>
                      {sq.code} — {sq.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-amber-800 dark:text-amber-200 text-[11px] flex gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                Changes to institutional records are logged in the tamper-evident audit trail under your authenticated role.
              </span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white font-bold shadow-md transition-all text-xs disabled:opacity-50"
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
