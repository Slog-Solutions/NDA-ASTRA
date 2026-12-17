import React, { useEffect, useMemo, useState } from "react";
import { X, Edit2, ShieldAlert, Layers, AlertCircle, CheckCircle2 } from "lucide-react";
import type { CadetDetail } from "../types/cadet.types";
import {
  allocateClass,
  changeCadetStatus,
  fetchCadetAudit,
  fetchCadetById,
  updateCadet,
} from "../services/cadet.service";
import type { CadetWizardMasterData } from "./AddNewCadetModal";
import { StatusPill } from "./CadetTable";

interface EditCadetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cadet: CadetDetail | null;
  masterData?: CadetWizardMasterData;
  canChangeStatus?: boolean;
  canManageClass?: boolean;
  canReadAudit?: boolean;
  onManageClass?: (cadet: CadetDetail) => void;
  onSuccess: () => void;
}

const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");
const fmtDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const STATUS_OPTIONS = [
  ["ACTIVE", "Active"],
  ["RELEGATED", "Relegated"],
  ["RESIGNED", "Resigned"],
  ["WITHDRAWN", "Withdrawn"],
  ["PASSED_OUT", "Passed Out"],
] as const;

export const EditCadetDrawer: React.FC<EditCadetDrawerProps> = ({
  isOpen,
  onClose,
  cadet,
  masterData,
  canChangeStatus = false,
  canManageClass = false,
  canReadAudit = false,
  onManageClass,
  onSuccess,
}) => {
  const [detail, setDetail] = useState<CadetDetail | null>(cadet);
  const [academyNumber, setAcademyNumber] = useState(cadet?.academyNumber || "");
  const [fullName, setFullName] = useState(cadet?.fullName || "");
  const [fullNameHindi, setFullNameHindi] = useState(cadet?.fullNameHindi || "");
  const [fatherName, setFatherName] = useState(cadet?.fatherName || "");
  const [dateOfBirth, setDateOfBirth] = useState(toDateInput(cadet?.dateOfBirth));
  const [dateOfReporting, setDateOfReporting] = useState(toDateInput(cadet?.dateOfReporting));
  const [courseId, setCourseId] = useState(cadet?.course?.id || "");
  const [squadronId, setSquadronId] = useState(cadet?.squadron?.id || "");

  // Personal sub-fields (editable)
  const [domicileState, setDomicileState] = useState("");
  const [domicileCountry, setDomicileCountry] = useState("");
  const [hindiStudied, setHindiStudied] = useState(false);

  // Educational background sub-fields (editable)
  const [schoolName, setSchoolName] = useState("");
  const [schoolBoard, setSchoolBoard] = useState("");
  const [schoolState, setSchoolState] = useState("");
  const [schoolYearPassed, setSchoolYearPassed] = useState("");

  // Inline Class Allotment (editable)
  const [academicYearId, setAcademicYearId] = useState("");
  const [classGroupId, setClassGroupId] = useState("");
  const [initialClassGroupId, setInitialClassGroupId] = useState("");
  const [allocReason, setAllocReason] = useState("Class allocation updated via Cadet Profile");

  // Status lifecycle sub-panel
  const [showStatusPanel, setShowStatusPanel] = useState(false);
  const [nextStatus, setNextStatus] = useState(cadet?.status || "ACTIVE");
  const [statusReason, setStatusReason] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);

  // Audit events
  const [auditEvents, setAuditEvents] = useState<
    { id: string; action: string; actorRole?: string | null; reason?: string | null; at: string }[]
  >([]);
  const [auditUnavailable, setAuditUnavailable] = useState(false);

  const [loadingDetail, setLoadingDetail] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const academicYears = masterData?.academicYears ?? [];

  useEffect(() => {
    if (!isOpen || !cadet?.id) return;
    let active = true;
    setErrorMsg(null);
    setSuccessMsg(null);
    setConfirmDiscard(false);
    setShowStatusPanel(false);
    setStatusReason("");
    setDetail(cadet);
    setAcademyNumber(cadet.academyNumber || "");
    setFullName(cadet.fullName || "");
    setFullNameHindi(cadet.fullNameHindi || "");
    setFatherName(cadet.fatherName || "");
    setDateOfBirth(toDateInput(cadet.dateOfBirth));
    setDateOfReporting(toDateInput(cadet.dateOfReporting));
    setCourseId(cadet.course?.id || "");
    setSquadronId(cadet.squadron?.id || "");
    setNextStatus(cadet.status || "ACTIVE");
    setAllocReason("Class allocation updated via Cadet Profile");

    const defaultAy = academicYears.find((y) => y.isCurrent)?.id ?? academicYears[0]?.id ?? "";
    setAcademicYearId(defaultAy);

    setLoadingDetail(true);
    void fetchCadetById(cadet.id)
      .then((d) => {
        if (!active) return;
        setDetail(d);
        setAcademyNumber(d.academyNumber || "");
        setFullName(d.fullName || "");
        setFullNameHindi(d.fullNameHindi || "");
        setFatherName(d.fatherName || "");
        setDateOfBirth(toDateInput(d.dateOfBirth));
        setDateOfReporting(toDateInput(d.dateOfReporting));
        setCourseId(d.course?.id || "");
        setSquadronId(d.squadron?.id || "");
        setDomicileState(d.personal?.state || "");
        setDomicileCountry(d.personal?.country || "");
        setHindiStudied(Boolean(d.personal?.hindiStudied));
        const sc = d.schools?.[0];
        setSchoolName(sc?.schoolName || "");
        setSchoolBoard(sc?.board || "");
        setSchoolState(sc?.state || "");
        setSchoolYearPassed(sc?.yearPassed != null ? String(sc.yearPassed) : "");
        const openAlloc = d.allocations?.find((a) => !a.toDate);
        const curClsId = openAlloc?.classGroupId ?? "";
        setClassGroupId(curClsId);
        setInitialClassGroupId(curClsId);
        if (openAlloc?.academicYearId) setAcademicYearId(openAlloc.academicYearId);
        setNextStatus(d.status || "ACTIVE");
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    if (canReadAudit) {
      setAuditUnavailable(false);
      void fetchCadetAudit(cadet.id)
        .then((r) => {
          if (active) setAuditEvents(r.items ?? []);
        })
        .catch(() => {
          if (active) setAuditUnavailable(true);
        });
    } else {
      setAuditEvents([]);
      setAuditUnavailable(true);
    }

    return () => {
      active = false;
    };
  }, [isOpen, cadet?.id, canReadAudit]); // eslint-disable-line react-hooks/exhaustive-deps

  const courses = useMemo(
    () => (masterData?.courses ?? []).filter((c) => c.active !== false || c.id === courseId),
    [masterData?.courses, courseId]
  );
  const squadrons = useMemo(
    () => (masterData?.squadrons ?? []).filter((sq) => sq.active !== false || sq.id === squadronId),
    [masterData?.squadrons, squadronId]
  );
  const eligibleClasses = useMemo(
    () =>
      (masterData?.classes ?? []).filter(
        (cl) => (cl.active !== false || cl.id === classGroupId) && (!courseId || !cl.courseId || cl.courseId === courseId)
      ),
    [masterData?.classes, courseId, classGroupId]
  );

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === courseId) ?? detail?.course ?? null,
    [courses, courseId, detail?.course]
  );

  const resolvedStream = useMemo(() => {
    if (!selectedCourse) return null;
    if ("stream" in selectedCourse && selectedCourse.stream) {
      return selectedCourse.stream;
    }
    if ("streamId" in selectedCourse && selectedCourse.streamId) {
      return masterData?.streams.find((s) => s.id === selectedCourse.streamId) ?? null;
    }
    return null;
  }, [selectedCourse, masterData?.streams]);

  const activeAllocation = useMemo(
    () => detail?.allocations?.find((a) => !a.toDate) ?? null,
    [detail?.allocations]
  );

  const activeClassRecord = useMemo(() => {
    if (!activeAllocation) return null;
    const byId = masterData?.classes.find((cl) => cl.id === activeAllocation.classGroupId);
    return {
      code: byId?.code ?? activeAllocation.classGroup?.code ?? "",
      name: byId?.name ?? activeAllocation.classGroup?.name ?? "",
      courseId: byId?.courseId,
      semesterLabel: byId?.semester?.label ?? null,
      academicYearLabel: activeAllocation.academicYear?.label ?? null,
    };
  }, [activeAllocation, masterData?.classes]);

  const classChanged = Boolean(classGroupId && classGroupId !== initialClassGroupId);
  const courseClassConflict = Boolean(
    activeClassRecord?.courseId && courseId && activeClassRecord.courseId !== courseId && !classChanged
  );

  const isDirty = Boolean(
    detail &&
      (academyNumber.trim() !== (detail.academyNumber || "") ||
        fullName.trim() !== (detail.fullName || "") ||
        fullNameHindi.trim() !== (detail.fullNameHindi || "") ||
        fatherName.trim() !== (detail.fatherName || "") ||
        dateOfBirth !== toDateInput(detail.dateOfBirth) ||
        dateOfReporting !== toDateInput(detail.dateOfReporting) ||
        courseId !== (detail.course?.id || "") ||
        squadronId !== (detail.squadron?.id || "") ||
        domicileState.trim() !== (detail.personal?.state || "") ||
        domicileCountry.trim() !== (detail.personal?.country || "") ||
        hindiStudied !== Boolean(detail.personal?.hindiStudied) ||
        schoolName.trim() !== (detail.schools?.[0]?.schoolName || "") ||
        schoolBoard.trim() !== (detail.schools?.[0]?.board || "") ||
        schoolState.trim() !== (detail.schools?.[0]?.state || "") ||
        schoolYearPassed.trim() !== (detail.schools?.[0]?.yearPassed != null ? String(detail.schools[0].yearPassed) : "") ||
        classGroupId !== initialClassGroupId)
  );

  if (!isOpen || !cadet) return null;

  const requestClose = () => {
    if (isSubmitting || statusBusy) return;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    onClose();
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!academyNumber.trim()) {
      setErrorMsg("Academy Number is required.");
      return;
    }
    if (!fullName.trim()) {
      setErrorMsg("Cadet Full Name (English) is required.");
      return;
    }
    if (dateOfBirth && dateOfReporting && dateOfReporting < dateOfBirth) {
      setErrorMsg("Date of Reporting cannot be earlier than Date of Birth.");
      return;
    }
    if (schoolYearPassed.trim()) {
      const yr = Number(schoolYearPassed.trim());
      if (!Number.isInteger(yr) || yr < 1950 || yr > 2100) {
        setErrorMsg("Year Passed must be a valid 4-digit year (1950–2100).");
        return;
      }
    }
    if (classChanged) {
      if (!academicYearId) {
        setErrorMsg("Select an Academic Year to assign the selected class.");
        return;
      }
      if (allocReason.trim().length < 3) {
        setErrorMsg("Enter a class allocation reason (at least 3 characters).");
        return;
      }
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateCadet(cadet.id, {
        academyNumber: academyNumber.trim(),
        fullName: fullName.trim(),
        fullNameHindi: fullNameHindi.trim() || null,
        fatherName: fatherName.trim() || null,
        dateOfBirth: dateOfBirth || null,
        dateOfReporting: dateOfReporting || null,
        courseId: courseId || null,
        squadronId: squadronId || null,
        personal: {
          state: domicileState.trim() || null,
          country: domicileCountry.trim() || null,
          hindiStudied,
        },
        school: schoolName.trim()
          ? {
              schoolName: schoolName.trim(),
              board: schoolBoard.trim() || undefined,
              state: schoolState.trim() || undefined,
              yearPassed: schoolYearPassed.trim() ? Number(schoolYearPassed.trim()) : undefined,
            }
          : undefined,
      });

      if (classChanged && academicYearId) {
        await allocateClass(cadet.id, classGroupId, academicYearId, allocReason.trim());
      }

      setSuccessMsg(
        classChanged
          ? "Cadet profile and class allocation updated."
          : "Cadet profile updated and audited."
      );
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

  const handleStatusChange = async () => {
    if (!detail || nextStatus === detail.status || statusReason.trim().length < 5) return;
    setStatusBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await changeCadetStatus(detail.id, nextStatus, statusReason.trim());
      setDetail((prev) => (prev ? { ...prev, status: nextStatus } : prev));
      setShowStatusPanel(false);
      setStatusReason("");
      setSuccessMsg(`Cadet status updated to ${nextStatus.replace(/_/g, " ")}.`);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to change cadet status.");
    } finally {
      setStatusBusy(false);
    }
  };

  const cls =
    "w-full px-3 py-2 rounded-lg bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]";

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/55 backdrop-blur-sm flex justify-end">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit Cadet Profile"
        className="w-full max-w-3xl bg-white dark:bg-[#1E1614] h-full shadow-2xl flex flex-col border-l border-[#D5C6B5] dark:border-[#4B3632]"
      >
        {/* Header */}
        <header className="bg-[#761C2C] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Edit2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif font-bold text-base tracking-tight">Edit Cadet Profile</h3>
              <p className="text-xs text-[#E8DDD0] truncate">
                {detail?.academyNumber ?? cadet.academyNumber} • {detail?.fullName ?? cadet.fullName}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close edit drawer"
            onClick={requestClose}
            className="p-1.5 rounded-lg hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Unsaved Changes Banner */}
        {confirmDiscard && (
          <div className="px-6 py-3 bg-[#FEF7E0] border-b border-[#FEEFC3] flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A5300] shrink-0">
            <span>Discard unsaved changes to this cadet profile?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="px-2.5 py-1 rounded border border-[#D5C6B5] bg-white text-[#4A3B32] font-medium"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDiscard(false);
                  onClose();
                }}
                className="px-2.5 py-1 rounded bg-[#B3261E] text-white font-semibold"
              >
                Discard &amp; Close
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <form id="edit-cadet-form" onSubmit={handleUpdate} className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {loadingDetail && <div className="text-[#6B5B51]">Loading complete cadet record…</div>}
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

          {/* Section A — Academy Identification */}
          <section className="space-y-3 rounded-xl border border-[#E8DDCE] bg-[#FCF9F5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif font-bold text-sm text-[#761C2C]">Section A — Academy Identification</h4>
              <div className="flex items-center gap-2">
                <StatusPill status={detail?.status ?? cadet.status} />
                {canChangeStatus && (
                  <button
                    type="button"
                    onClick={() => setShowStatusPanel((v) => !v)}
                    className="px-2.5 py-1 rounded border border-[#D5C6B5] bg-white hover:border-[#761C2C] text-[11px] font-semibold text-[#761C2C]"
                  >
                    {showStatusPanel ? "Close Status Change" : "Change Status"}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-academy-no" className="block font-medium text-[#4A3B32] mb-1">
                  Academy Number *
                </label>
                <input
                  id="edit-academy-no"
                  type="text"
                  maxLength={30}
                  value={academyNumber}
                  onChange={(e) => setAcademyNumber(e.target.value)}
                  className={`${cls} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="edit-reporting-date" className="block font-medium text-[#4A3B32] mb-1">
                  Date of Reporting
                </label>
                <input
                  id="edit-reporting-date"
                  type="date"
                  value={dateOfReporting}
                  onChange={(e) => setDateOfReporting(e.target.value)}
                  className={cls}
                />
              </div>
            </div>

            {showStatusPanel && canChangeStatus && (
              <div className="p-3 rounded-lg bg-white border border-[#E8DDCE] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-medium text-[#4A3B32] mb-1">New Status</label>
                    <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className={cls}>
                      {STATUS_OPTIONS.map(([val, lbl]) => (
                        <option key={val} value={val}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#4A3B32] mb-1">Status Change Reason * (min 5 chars)</label>
                    <input
                      type="text"
                      value={statusReason}
                      onChange={(e) => setStatusReason(e.target.value)}
                      placeholder="e.g. Board approval reference"
                      className={cls}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={statusBusy || nextStatus === detail?.status || statusReason.trim().length < 5}
                    onClick={handleStatusChange}
                    className="px-3 py-1.5 rounded-lg bg-[#761C2C] text-white font-semibold disabled:opacity-50"
                  >
                    {statusBusy ? "Updating Status…" : "Apply Status Change"}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Section B — Personal Information */}
          <section className="space-y-3 rounded-xl border border-[#E8DDCE] bg-[#FCF9F5] p-4">
            <h4 className="font-serif font-bold text-sm text-[#761C2C]">Section B — Personal Information</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-full-name" className="block font-medium text-[#4A3B32] mb-1">
                  Full Name (English) *
                </label>
                <input
                  id="edit-full-name"
                  type="text"
                  maxLength={160}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={cls}
                />
              </div>
              <div>
                <label htmlFor="edit-hindi-name" className="block font-medium text-[#4A3B32] mb-1">
                  Full Name (Devanagari Hindi)
                </label>
                <input
                  id="edit-hindi-name"
                  type="text"
                  maxLength={160}
                  value={fullNameHindi}
                  onChange={(e) => setFullNameHindi(e.target.value)}
                  className={cls}
                />
              </div>
              <div>
                <label htmlFor="edit-dob" className="block font-medium text-[#4A3B32] mb-1">
                  Date of Birth
                </label>
                <input
                  id="edit-dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className={cls}
                />
              </div>
              <div>
                <label htmlFor="edit-father-name" className="block font-medium text-[#4A3B32] mb-1">
                  Father&apos;s / Guardian&apos;s Name
                </label>
                <input
                  id="edit-father-name"
                  type="text"
                  maxLength={160}
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  className={cls}
                />
              </div>
              <div>
                <label htmlFor="edit-state" className="block font-medium text-[#4A3B32] mb-1">
                  Domicile State
                </label>
                <input
                  id="edit-state"
                  type="text"
                  maxLength={80}
                  value={domicileState}
                  onChange={(e) => setDomicileState(e.target.value)}
                  className={cls}
                />
              </div>
              <div>
                <label htmlFor="edit-country" className="block font-medium text-[#4A3B32] mb-1">
                  Country
                </label>
                <input
                  id="edit-country"
                  type="text"
                  maxLength={80}
                  value={domicileCountry}
                  onChange={(e) => setDomicileCountry(e.target.value)}
                  className={cls}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-[12px] text-[#4A3B32] pt-1">
              <input
                type="checkbox"
                className="accent-[#761C2C]"
                checked={hindiStudied}
                onChange={(e) => setHindiStudied(e.target.checked)}
              />
              Hindi studied at qualifying examination level
            </label>
          </section>

          {/* Section C — Academic Information & Class Allocation */}
          <section className="space-y-3 rounded-xl border border-[#E8DDCE] bg-[#FCF9F5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif font-bold text-sm text-[#761C2C]">Section C — Academic Information</h4>
              {canManageClass && onManageClass && detail && (
                <button
                  type="button"
                  onClick={() => onManageClass(detail)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D5C6B5] bg-white hover:border-[#761C2C] text-[11px] font-semibold text-[#761C2C]"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Open Class Drawer
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-course" className="block font-medium text-[#4A3B32] mb-1">
                  Batch / Course
                </label>
                <select id="edit-course" value={courseId} onChange={(e) => setCourseId(e.target.value)} className={cls}>
                  <option value="">— Unassigned —</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-squadron" className="block font-medium text-[#4A3B32] mb-1">
                  Squadron
                </label>
                <select id="edit-squadron" value={squadronId} onChange={(e) => setSquadronId(e.target.value)} className={cls}>
                  <option value="">— Unassigned —</option>
                  {squadrons.map((sq) => (
                    <option key={sq.id} value={sq.id}>
                      {sq.code} — {sq.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-ay" className="block font-medium text-[#4A3B32] mb-1">
                  Academic Year (for Class Allocation)
                </label>
                <select
                  id="edit-ay"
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
                <label htmlFor="edit-class-group" className="block font-medium text-[#4A3B32] mb-1">
                  Class Allotment
                </label>
                <select
                  id="edit-class-group"
                  value={classGroupId}
                  onChange={(e) => setClassGroupId(e.target.value)}
                  className={cls}
                >
                  <option value="">— Unassigned —</option>
                  {eligibleClasses.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {cl.code} — {cl.name}
                      {cl.semester?.label ? ` (${cl.semester.label})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {classChanged && (
              <div>
                <label htmlFor="edit-alloc-reason" className="block font-medium text-[#4A3B32] mb-1">
                  Class Allocation / Reassignment Reason * (min 3 chars)
                </label>
                <input
                  id="edit-alloc-reason"
                  type="text"
                  maxLength={300}
                  value={allocReason}
                  onChange={(e) => setAllocReason(e.target.value)}
                  className={cls}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-2.5 rounded-lg bg-white border border-[#E8DDCE]">
                <span className="text-[10.5px] uppercase text-[#8C7A6B] block">Associated Stream (Derived)</span>
                <strong className="text-[#231A17]">
                  {resolvedStream ? `${resolvedStream.code} — ${resolvedStream.name}` : "Not linked"}
                </strong>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-[#E8DDCE]">
                <span className="text-[10.5px] uppercase text-[#8C7A6B] block">Active Semester</span>
                <strong className="text-[#231A17]">
                  {activeClassRecord?.semesterLabel ?? "Not allotted"}
                </strong>
              </div>
            </div>

            {courseClassConflict && (
              <div role="alert" className="p-3 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-[#8A5300] text-[11.5px]">
                The selected course differs from the cadet&apos;s current class allocation (
                <strong>{activeClassRecord?.code}</strong>). Select a compatible class above before saving.
              </div>
            )}
          </section>

          {/* Section D — Educational Background */}
          <section className="space-y-3 rounded-xl border border-[#E8DDCE] bg-[#FCF9F5] p-4">
            <h4 className="font-serif font-bold text-sm text-[#761C2C]">Section D — Educational Background</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-school-name" className="block font-medium text-[#4A3B32] mb-1">
                  Previous School / Institution
                </label>
                <input
                  id="edit-school-name"
                  type="text"
                  maxLength={200}
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className={cls}
                />
              </div>
              <div>
                <label htmlFor="edit-school-board" className="block font-medium text-[#4A3B32] mb-1">
                  Board
                </label>
                <input
                  id="edit-school-board"
                  type="text"
                  maxLength={80}
                  value={schoolBoard}
                  onChange={(e) => setSchoolBoard(e.target.value)}
                  className={cls}
                />
              </div>
              <div>
                <label htmlFor="edit-school-state" className="block font-medium text-[#4A3B32] mb-1">
                  School State
                </label>
                <input
                  id="edit-school-state"
                  type="text"
                  maxLength={80}
                  value={schoolState}
                  onChange={(e) => setSchoolState(e.target.value)}
                  className={cls}
                />
              </div>
              <div>
                <label htmlFor="edit-school-year" className="block font-medium text-[#4A3B32] mb-1">
                  Year Passed
                </label>
                <input
                  id="edit-school-year"
                  type="number"
                  min={1950}
                  max={2100}
                  value={schoolYearPassed}
                  onChange={(e) => setSchoolYearPassed(e.target.value)}
                  className={cls}
                />
              </div>
            </div>
          </section>

          {/* Section E — Record Administration */}
          <section className="space-y-3 rounded-xl border border-[#E8DDCE] bg-[#FCF9F5] p-4">
            <h4 className="font-serif font-bold text-sm text-[#761C2C]">Section E — Record Administration</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-2.5 rounded-lg bg-white border border-[#E8DDCE]">
                <span className="text-[10.5px] uppercase text-[#8C7A6B] block">Cadet ID</span>
                <strong className="font-mono text-[11px] break-all">{detail?.id ?? cadet.id}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-[#E8DDCE]">
                <span className="text-[10.5px] uppercase text-[#8C7A6B] block">Registered At</span>
                <strong>{fmtDateTime(detail?.createdAt)}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-[#E8DDCE]">
                <span className="text-[10.5px] uppercase text-[#8C7A6B] block">Last Updated</span>
                <strong>{fmtDateTime(detail?.updatedAt)}</strong>
              </div>
            </div>

            {!auditUnavailable && auditEvents.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-[#6B5B51] block">Recent Audit Events</span>
                {auditEvents.slice(0, 5).map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2 rounded-lg bg-white border border-[#E8DDCE] flex flex-wrap justify-between gap-2 text-[11px]"
                  >
                    <span className="font-mono font-semibold text-[#761C2C]">{ev.action}</span>
                    <span className="text-[#6B5B51]">
                      {ev.actorRole ?? "System"} · {fmtDateTime(ev.at)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] flex gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                All permitted profile, status, and class allocation updates are recorded in the tamper-evident audit
                trail under your authenticated role.
              </span>
            </div>
          </section>
        </form>

        {/* Sticky Footer */}
        <footer className="px-6 py-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={requestClose}
            className="px-4 py-2 rounded-lg border border-[#D5C6B5] bg-white text-xs font-medium text-[#4A3B32] hover:bg-[#F0E6D8]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-cadet-form"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white font-bold shadow-md transition-all text-xs disabled:opacity-50"
          >
            {isSubmitting ? "Saving Changes…" : "Save Changes"}
          </button>
        </footer>
      </div>
    </div>
  );
};
