import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Check,
  ChevronRight,
  ChevronLeft,
  UserPlus,
  Search,
  AlertCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { allocateClass, createCadet } from "../services/cadet.service";

const COMMON_NAME_OVERRIDES: Record<string, string> = {
  arjun: "अर्जुन",
  singh: "सिंह",
  vansh: "वंश",
  gupta: "गुप्ता",
  rohan: "रोहन",
  mehta: "मेहता",
  aditya: "आदित्य",
  nair: "नायर",
  vivaan: "विवान",
  deshpande: "देशपांडे",
  karan: "करण",
  thakur: "ठाकुर",
  rahul: "राहुल",
  sharma: "शर्मा",
  vikram: "विक्रम",
  rathore: "राठौर",
  ananya: "अनन्या",
  joshi: "जोशी",
  priya: "प्रिया",
  patel: "पटेल",
  rajesh: "राजेश",
  kumar: "कुमार",
  verma: "वर्मा",
  ishaan: "ईशान",
  siddharth: "सिद्धार्थ",
  kulkarni: "कुलकर्णी",
  cdt: "कैडेट",
};

const CONSONANTS: [string, string][] = [
  ["ksh", "क्ष"], ["gya", "ज्ञ"], ["shr", "श्र"], ["chh", "छ"],
  ["kh", "ख"], ["gh", "घ"], ["ch", "च"], ["jh", "झ"],
  ["th", "थ"], ["dh", "ध"], ["ph", "फ"], ["bh", "भ"],
  ["sh", "श"], ["ng", "ङ"], ["ny", "ञ"],
  ["k", "क"], ["g", "ग"], ["c", "च"], ["j", "ज"],
  ["t", "त"], ["d", "द"], ["n", "न"], ["p", "प"],
  ["f", "फ"], ["b", "ब"], ["m", "म"], ["y", "य"],
  ["r", "र"], ["l", "ल"], ["v", "व"], ["w", "व"],
  ["s", "स"], ["h", "ह"], ["q", "क"], ["z", "ज़"], ["x", "क्स"],
];

const VOWELS: [string, string, string][] = [
  ["aa", "आ", "ा"], ["ai", "ऐ", "ै"], ["au", "औ", "ौ"],
  ["ee", "ई", "ी"], ["oo", "ऊ", "ू"], ["ri", "ऋ", "ृ"],
  ["a", "अ", ""], ["i", "इ", "ि"], ["u", "उ", "ु"],
  ["e", "ए", "े"], ["o", "ओ", "ो"],
];

function phoneticWordToDevanagari(word: string): string {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return word;
  if (COMMON_NAME_OVERRIDES[w]) return COMMON_NAME_OVERRIDES[w];

  let out = "";
  let i = 0;
  let prevWasConsonant = false;

  while (i < w.length) {
    const vMatch = VOWELS.find(([rom]) => w.startsWith(rom, i));
    if (vMatch) {
      const [rom, indep, matra] = vMatch;
      out += prevWasConsonant ? matra : indep;
      prevWasConsonant = false;
      i += rom.length;
      continue;
    }

    const cMatch = CONSONANTS.find(([rom]) => w.startsWith(rom, i));
    if (cMatch) {
      const [rom, dev] = cMatch;
      if (prevWasConsonant) {
        if (out.endsWith("न") || out.endsWith("म")) {
          out = out.slice(0, -1) + "ं";
        } else {
          out += "्";
        }
      }
      out += dev;
      prevWasConsonant = true;
      i += rom.length;
      continue;
    }

    i += 1;
  }

  return out || word;
}

function transliterateToDevanagari(text: string): string {
  if (!text.trim()) return "";
  return text
    .trim()
    .split(/\s+/)
    .map(phoneticWordToDevanagari)
    .join(" ");
}

export interface CadetWizardMasterData {
  streams: { id: string; code: string; name: string; active?: boolean }[];
  courses: {
    id: string;
    code: string;
    name: string;
    streamId?: string | null;
    startYear?: number | null;
    active?: boolean;
    stream?: { code: string; name: string } | null;
  }[];
  squadrons: { id: string; code: string; name: string; active?: boolean }[];
  classes: {
    id: string;
    code: string;
    name: string;
    courseId?: string;
    semesterId?: string | null;
    active?: boolean;
    course?: { code: string } | null;
    semester?: { label: string } | null;
    _count?: { allocations?: number };
  }[];
  semesters?: {
    id: string;
    academicYearId?: string;
    number: number;
    label: string;
    academicYear?: { label: string } | null;
  }[];
  academicYears?: { id: string; label: string; isCurrent?: boolean }[];
}

interface AddNewCadetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  masterData: CadetWizardMasterData;
  mastersLoaded?: boolean;
  mastersError?: string | null;
  onRetryMasters?: () => void;
}

const STEP_LABELS = [
  "Academy & Course",
  "Personal & Hindi",
  "Academic & Class",
  "Education",
  "Review & Enrol",
] as const;

interface WizardFormState {
  academyNumber: string;
  courseId: string;
  squadronId: string;
  dateOfReporting: string;
  fullName: string;
  fullNameHindi: string;
  dateOfBirth: string;
  fatherName: string;
  state: string;
  country: string;
  hindiStudied: boolean;
  academicYearId: string;
  semesterId: string;
  classGroupId: string;
  previousSchool: string;
  board: string;
  schoolState: string;
  yearPassed: string;
}

const EMPTY_FORM: WizardFormState = {
  academyNumber: "",
  courseId: "",
  squadronId: "",
  dateOfReporting: "",
  fullName: "",
  fullNameHindi: "",
  dateOfBirth: "",
  fatherName: "",
  state: "",
  country: "",
  hindiStudied: false,
  academicYearId: "",
  semesterId: "",
  classGroupId: "",
  previousSchool: "",
  board: "",
  schoolState: "",
  yearPassed: "",
};

const inputCls =
  "w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] focus:outline-none focus:ring-1 focus:ring-[#761C2C]";

export const AddNewCadetModal: React.FC<AddNewCadetModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  masterData,
  mastersLoaded = true,
  mastersError = null,
  onRetryMasters,
}) => {
  const [step, setStep] = useState(1);
  const [courseSearch, setCourseSearch] = useState("");
  const [formData, setFormData] = useState<WizardFormState>(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [hindiManuallyEdited, setHindiManuallyEdited] = useState(false);

  const activeCourses = useMemo(
    () => masterData.courses.filter((c) => c.active !== false),
    [masterData.courses]
  );
  const activeSquadrons = useMemo(
    () => masterData.squadrons.filter((sq) => sq.active !== false),
    [masterData.squadrons]
  );
  const academicYears = masterData.academicYears ?? [];
  const semesters = masterData.semesters ?? [];

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return activeCourses;
    return activeCourses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.stream?.name.toLowerCase().includes(q) ?? false) ||
        (c.stream?.code.toLowerCase().includes(q) ?? false)
    );
  }, [activeCourses, courseSearch]);

  const selectedCourse = useMemo(
    () => activeCourses.find((c) => c.id === formData.courseId) ?? null,
    [activeCourses, formData.courseId]
  );

  const resolvedStream = useMemo(() => {
    if (!selectedCourse) return null;
    if (selectedCourse.stream) {
      return {
        id: selectedCourse.streamId ?? "",
        code: selectedCourse.stream.code,
        name: selectedCourse.stream.name,
      };
    }
    if (selectedCourse.streamId) {
      return masterData.streams.find((s) => s.id === selectedCourse.streamId) ?? null;
    }
    return null;
  }, [selectedCourse, masterData.streams]);

  const selectedSquadron = useMemo(
    () => activeSquadrons.find((sq) => sq.id === formData.squadronId) ?? null,
    [activeSquadrons, formData.squadronId]
  );

  const filteredSemesters = useMemo(() => {
    if (!formData.academicYearId) return semesters;
    return semesters.filter((s) => !s.academicYearId || s.academicYearId === formData.academicYearId);
  }, [semesters, formData.academicYearId]);

  const eligibleClasses = useMemo(() => {
    return masterData.classes.filter((cl) => {
      if (cl.active === false) return false;
      if (formData.courseId && cl.courseId && cl.courseId !== formData.courseId) return false;
      if (formData.semesterId && cl.semesterId && cl.semesterId !== formData.semesterId) return false;
      return true;
    });
  }, [masterData.classes, formData.courseId, formData.semesterId]);

  const selectedClass = useMemo(
    () => eligibleClasses.find((cl) => cl.id === formData.classGroupId) ?? null,
    [eligibleClasses, formData.classGroupId]
  );

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setCourseSearch("");
    setErrorMsg("");
    setConfirmDiscard(false);
    setHindiManuallyEdited(false);
    const currentYear = academicYears.find((y) => y.isCurrent)?.id ?? academicYears[0]?.id ?? "";
    setFormData({ ...EMPTY_FORM, academicYearId: currentYear });
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isOpen && !formData.academicYearId && academicYears.length > 0) {
      const currentYear = academicYears.find((y) => y.isCurrent)?.id ?? academicYears[0]?.id ?? "";
      if (currentYear) setFormData((prev) => ({ ...prev, academicYearId: currentYear }));
    }
  }, [isOpen, academicYears, formData.academicYearId]);

  // Clear incompatible dependent selections when course, academic year, or semester changes
  useEffect(() => {
    if (formData.semesterId && !filteredSemesters.some((s) => s.id === formData.semesterId)) {
      setFormData((prev) => ({ ...prev, semesterId: "" }));
    }
  }, [filteredSemesters, formData.semesterId]);

  useEffect(() => {
    if (formData.classGroupId && !eligibleClasses.some((cl) => cl.id === formData.classGroupId)) {
      setFormData((prev) => ({ ...prev, classGroupId: "" }));
    }
  }, [eligibleClasses, formData.classGroupId]);

  if (!isOpen) return null;

  const isDirty = Boolean(
    formData.academyNumber.trim() ||
      formData.courseId ||
      formData.squadronId ||
      formData.dateOfReporting ||
      formData.fullName.trim() ||
      formData.fullNameHindi.trim() ||
      formData.dateOfBirth ||
      formData.fatherName.trim() ||
      formData.state.trim() ||
      formData.country.trim() ||
      formData.hindiStudied ||
      formData.classGroupId ||
      formData.previousSchool.trim() ||
      formData.board.trim() ||
      formData.schoolState.trim() ||
      formData.yearPassed.trim()
  );

  const requestClose = () => {
    if (isSubmitting) return;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    onClose();
  };

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 1) {
      if (!formData.academyNumber.trim()) return "Academy Number is required.";
      if (formData.academyNumber.trim().length > 30) return "Academy Number must be 30 characters or fewer.";
      if (!formData.courseId) return "Please select an active Batch / Course.";
    }
    if (targetStep === 2) {
      if (!formData.fullName.trim()) return "Full Name (English) is required.";
      if (formData.dateOfBirth && formData.dateOfReporting && formData.dateOfReporting < formData.dateOfBirth) {
        return "Date of Reporting cannot be earlier than Date of Birth.";
      }
    }
    if (targetStep === 3) {
      if (formData.classGroupId && !formData.academicYearId) {
        return "Select an Academic Year to perform immediate class allotment, or choose 'Unassigned — Allocate Later'.";
      }
    }
    if (targetStep === 4) {
      if (formData.yearPassed.trim()) {
        const yr = Number(formData.yearPassed.trim());
        if (!Number.isInteger(yr) || yr < 1950 || yr > 2100) {
          return "Year Passed must be a valid 4-digit year (1950–2100).";
        }
      }
      if ((formData.board.trim() || formData.schoolState.trim() || formData.yearPassed.trim()) && !formData.previousSchool.trim()) {
        return "Enter Previous School / Institution name or clear the school fields.";
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg("");
    setStep((s) => Math.min(5, s + 1));
  };

  const handleSubmit = async () => {
    for (const s of [1, 2, 3, 4]) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setErrorMsg(err);
        return;
      }
    }

    setIsSubmitting(true);
    setErrorMsg("");
    try {
      const hasPersonal =
        Boolean(formData.state.trim()) ||
        Boolean(formData.country.trim()) ||
        formData.hindiStudied;

      const created = await createCadet({
        academyNumber: formData.academyNumber.trim(),
        fullName: formData.fullName.trim(),
        fullNameHindi: formData.fullNameHindi.trim() || undefined,
        fatherName: formData.fatherName.trim() || undefined,
        dateOfBirth: formData.dateOfBirth || undefined,
        dateOfReporting: formData.dateOfReporting || undefined,
        courseId: formData.courseId || undefined,
        squadronId: formData.squadronId || undefined,
        personal: hasPersonal
          ? {
              state: formData.state.trim() || undefined,
              country: formData.country.trim() || undefined,
              hindiStudied: formData.hindiStudied,
            }
          : undefined,
        school: formData.previousSchool.trim()
          ? {
              schoolName: formData.previousSchool.trim(),
              board: formData.board.trim() || undefined,
              state: formData.schoolState.trim() || undefined,
              yearPassed: formData.yearPassed.trim() ? Number(formData.yearPassed.trim()) : undefined,
            }
          : undefined,
      });

      if (formData.classGroupId && formData.academicYearId) {
        try {
          await allocateClass(
            created.id,
            formData.classGroupId,
            formData.academicYearId,
            "Initial class allotment during cadet registration"
          );
        } catch (allocErr: any) {
          onSuccess();
          setErrorMsg(
            `Cadet ${created.academyNumber} was registered, but immediate class allotment failed: ${
              allocErr?.message || "Please assign the class from Cadet Classes & Squadrons."
            }`
          );
          setIsSubmitting(false);
          return;
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to register cadet.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-cadet-title"
        className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#D5C6B5] dark:border-[#4B3632] shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="bg-[#761C2C] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 id="register-cadet-title" className="font-serif font-bold text-base sm:text-lg tracking-tight">
                Register New Cadet
              </h3>
              <p className="text-xs text-[#E8DDD0]">Official induction into NDA Academic Command</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close registration wizard"
            onClick={requestClose}
            className="p-1 rounded-lg hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-5 sm:px-6 py-3 bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] flex flex-wrap items-center justify-between gap-2 text-xs font-medium shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {STEP_LABELS.map((label, idx) => {
              const s = idx + 1;
              const isCurrent = s === step;
              const isCompleted = s < step;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={s > step || isSubmitting}
                  onClick={() => {
                    if (s < step) {
                      setErrorMsg("");
                      setStep(s);
                    }
                  }}
                  title={label}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                    isCurrent
                      ? "bg-[#761C2C] text-white ring-2 ring-[#D4AF37]/60"
                      : isCompleted
                      ? "bg-[#1E7E34] text-white cursor-pointer"
                      : "bg-[#E8DDCE] dark:bg-[#3D2C28] text-[#7C6E65] cursor-default"
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : s}
                </button>
              );
            })}
          </div>
          <span className="text-[#761C2C] dark:text-[#D4AF37] font-semibold">
            Step {step} of 5: {STEP_LABELS[step - 1]}
          </span>
        </div>

        {/* Unsaved Changes Confirmation */}
        {confirmDiscard && (
          <div className="px-6 py-3 bg-[#FEF7E0] border-b border-[#FEEFC3] flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A5300] shrink-0">
            <span>Discard unsaved cadet registration details?</span>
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

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 text-xs space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-[#B3261E] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {mastersError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-[#B3261E] flex items-center justify-between gap-2"
            >
              <span>Could not load academic master records: {mastersError}</span>
              {onRetryMasters && (
                <button
                  type="button"
                  onClick={onRetryMasters}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#FAD2CF] bg-white text-[#761C2C] font-semibold shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cadet-academy-no" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Academy Number *
                  </label>
                  <input
                    id="cadet-academy-no"
                    type="text"
                    maxLength={30}
                    value={formData.academyNumber}
                    onChange={(e) => setFormData({ ...formData, academyNumber: e.target.value })}
                    placeholder="Enter Academy Number"
                    className={`${inputCls} font-mono`}
                  />
                  <p className="mt-1 text-[11px] text-[#6B5B51]">Must be unique across the cadet registry.</p>
                </div>

                <div>
                  <label htmlFor="cadet-reporting-date" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Date of Reporting
                  </label>
                  <input
                    id="cadet-reporting-date"
                    type="date"
                    value={formData.dateOfReporting}
                    onChange={(e) => setFormData({ ...formData, dateOfReporting: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Searchable Batch / Course Selector */}
              <div className="space-y-2">
                <label htmlFor="cadet-course-select" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5]">
                  Batch / Course *
                </label>
                {!mastersLoaded ? (
                  <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E8DDCE] text-[#6B5B51]">
                    Loading active courses from Academic Setup…
                  </div>
                ) : activeCourses.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-[#8A5300]">
                    No active courses are configured yet. Create a course in Academic Setup → Academy Courses / Batches.
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#8C7A6B] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        aria-label="Search courses by code, name, or stream"
                        value={courseSearch}
                        onChange={(e) => setCourseSearch(e.target.value)}
                        placeholder="Search course by code or name (e.g. 156)…"
                        className={`${inputCls} pl-8`}
                      />
                    </div>
                    <select
                      id="cadet-course-select"
                      value={formData.courseId}
                      onChange={(e) => setFormData({ ...formData, courseId: e.target.value })}
                      className={inputCls}
                    >
                      <option value="">— Select Batch / Course —</option>
                      {filteredCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name}
                          {c.stream ? ` (${c.stream.code})` : ""}
                        </option>
                      ))}
                    </select>
                    {filteredCourses.length === 0 && (
                      <p className="text-[11px] text-[#B3261E]">No active courses match "{courseSearch}".</p>
                    )}
                    {selectedCourse && (
                      <p className="text-[11px] text-[#5C4533]">
                        Resolved Stream:{" "}
                        <strong>
                          {resolvedStream ? `${resolvedStream.code} — ${resolvedStream.name}` : "No stream linked to this course"}
                        </strong>
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Squadron Allotment */}
              <div>
                <label htmlFor="cadet-squadron-select" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Squadron Allotment
                </label>
                {!mastersLoaded ? (
                  <div className="p-2.5 rounded-lg bg-[#FAF7F2] border border-[#E8DDCE] text-[#6B5B51]">
                    Loading squadrons…
                  </div>
                ) : activeSquadrons.length === 0 ? (
                  <div className="p-2.5 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-[#8A5300]">
                    No active squadrons configured. You may leave unassigned or add squadrons in Academic Setup.
                  </div>
                ) : (
                  <select
                    id="cadet-squadron-select"
                    value={formData.squadronId}
                    onChange={(e) => setFormData({ ...formData, squadronId: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">— Select Squadron (Optional) —</option>
                    {activeSquadrons.map((sq) => (
                      <option key={sq.id} value={sq.id}>
                        {sq.code} — {sq.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="cadet-full-name" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Full Name (English) *
                </label>
                <input
                  id="cadet-full-name"
                  type="text"
                  maxLength={160}
                  value={formData.fullName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      fullName: val,
                      fullNameHindi: hindiManuallyEdited ? prev.fullNameHindi : transliterateToDevanagari(val),
                    }));
                  }}
                  placeholder="Enter cadet full name in English"
                  className={`${inputCls} font-semibold`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="cadet-hindi-name" className="font-medium text-[#4A3B32] dark:text-[#D9C4A5]">
                    Full Name (Devanagari Hindi)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setHindiManuallyEdited(false);
                      setFormData((prev) => ({
                        ...prev,
                        fullNameHindi: transliterateToDevanagari(prev.fullName),
                      }));
                    }}
                    className="text-[11px] text-[#761C2C] dark:text-[#D4AF37] hover:underline flex items-center gap-1 font-medium"
                  >
                    <Sparkles className="w-3 h-3" />
                    Auto-Transliterate
                  </button>
                </div>
                <input
                  id="cadet-hindi-name"
                  type="text"
                  maxLength={160}
                  value={formData.fullNameHindi}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHindiManuallyEdited(val.trim().length > 0);
                    setFormData((prev) => ({ ...prev, fullNameHindi: val }));
                  }}
                  placeholder="देवनागरी हिंदी में नाम दर्ज करें (वैकल्पिक)"
                  className={inputCls}
                />
                <p className="mt-1 text-[11px] text-[#6B5B51]">
                  Automatically converts English name to Devanagari Hindi; you can edit it manually anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="cadet-dob" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Date of Birth
                  </label>
                  <input
                    id="cadet-dob"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cadet-state" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Domicile State
                  </label>
                  <input
                    id="cadet-state"
                    type="text"
                    maxLength={80}
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    placeholder="e.g. Maharashtra"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cadet-country" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Country
                  </label>
                  <input
                    id="cadet-country"
                    type="text"
                    maxLength={80}
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    placeholder="e.g. India"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cadet-father-name" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Father&apos;s / Guardian&apos;s Name
                </label>
                <input
                  id="cadet-father-name"
                  type="text"
                  maxLength={160}
                  value={formData.fatherName}
                  onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                  placeholder="Enter father or guardian name"
                  className={inputCls}
                />
              </div>

              <label className="flex items-center gap-2 text-[12.5px] text-[#4A3B32] dark:text-[#D9C4A5] pt-1">
                <input
                  type="checkbox"
                  className="accent-[#761C2C]"
                  checked={formData.hindiStudied}
                  onChange={(e) => setFormData({ ...formData, hindiStudied: e.target.checked })}
                />
                Hindi studied at qualifying examination level
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] text-[#6B5B51] block">Selected Batch / Course</span>
                  <strong className="text-[#231A17] dark:text-[#F8F2E8]">
                    {selectedCourse ? `${selectedCourse.code} — ${selectedCourse.name}` : "Not selected"}
                  </strong>
                </div>
                <div>
                  <span className="text-[11px] text-[#6B5B51] block">Associated Academic Stream</span>
                  <strong className="text-[#231A17] dark:text-[#F8F2E8]">
                    {resolvedStream ? `${resolvedStream.code} — ${resolvedStream.name}` : "Not linked"}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cadet-ay-select" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Academic Year Context
                  </label>
                  <select
                    id="cadet-ay-select"
                    value={formData.academicYearId}
                    onChange={(e) => setFormData({ ...formData, academicYearId: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">— All Academic Years —</option>
                    {academicYears.map((ay) => (
                      <option key={ay.id} value={ay.id}>
                        {ay.label}
                        {ay.isCurrent ? " (Current)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cadet-semester-select" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Semester Filter (Optional)
                  </label>
                  <select
                    id="cadet-semester-select"
                    value={formData.semesterId}
                    onChange={(e) => setFormData({ ...formData, semesterId: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">— All Semesters —</option>
                    {filteredSemesters.map((sem) => (
                      <option key={sem.id} value={sem.id}>
                        {sem.label}
                        {sem.academicYear?.label ? ` · ${sem.academicYear.label}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cadet-class-select" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Class Allotment (Optional)
                </label>
                <select
                  id="cadet-class-select"
                  value={formData.classGroupId}
                  onChange={(e) => setFormData({ ...formData, classGroupId: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Unassigned — Allocate Later</option>
                  {eligibleClasses.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {cl.code} — {cl.name}
                      {cl.semester?.label ? ` (${cl.semester.label})` : ""}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] text-[#6B5B51]">
                  Recommended workflow: keep <strong>Unassigned — Allocate Later</strong> during registration and run
                  confirmed Class Allotment Rules afterward to enforce priority, capacity, and two-person approval.
                </p>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="cadet-prev-school" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Previous School / Institution (Optional)
                </label>
                <input
                  id="cadet-prev-school"
                  type="text"
                  maxLength={200}
                  value={formData.previousSchool}
                  onChange={(e) => setFormData({ ...formData, previousSchool: e.target.value })}
                  placeholder="Enter previous school or college name"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="cadet-board" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Board
                  </label>
                  <input
                    id="cadet-board"
                    type="text"
                    maxLength={80}
                    value={formData.board}
                    onChange={(e) => setFormData({ ...formData, board: e.target.value })}
                    placeholder="e.g. CBSE / ICSE / State"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cadet-school-state" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    School State
                  </label>
                  <input
                    id="cadet-school-state"
                    type="text"
                    maxLength={80}
                    value={formData.schoolState}
                    onChange={(e) => setFormData({ ...formData, schoolState: e.target.value })}
                    placeholder="e.g. Maharashtra"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cadet-year-passed" className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Year Passed
                  </label>
                  <input
                    id="cadet-year-passed"
                    type="number"
                    min={1950}
                    max={2100}
                    value={formData.yearPassed}
                    onChange={(e) => setFormData({ ...formData, yearPassed: e.target.value })}
                    placeholder="e.g. 2025"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-serif font-bold text-sm text-[#761C2C] dark:text-[#D4AF37]">
                    Cadet Verification Summary
                  </h4>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {[
                      [1, "Edit Academy"],
                      [2, "Edit Personal"],
                      [3, "Edit Academic"],
                      [4, "Edit Education"],
                    ].map(([sNum, label]) => (
                      <button
                        key={sNum}
                        type="button"
                        onClick={() => { setErrorMsg(""); setStep(Number(sNum)); }}
                        className="px-2 py-0.5 rounded border border-[#D5C6B5] bg-white hover:border-[#761C2C] text-[#761C2C] font-medium"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11.5px]">
                  <div>
                    <span className="text-[#8C7A6B]">Academy Number:</span>{" "}
                    <strong className="font-mono">{formData.academyNumber.trim()}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Batch / Course:</span>{" "}
                    <strong>{selectedCourse ? `${selectedCourse.code} — ${selectedCourse.name}` : "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Academic Stream:</span>{" "}
                    <strong>{resolvedStream ? `${resolvedStream.code} — ${resolvedStream.name}` : "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Squadron:</span>{" "}
                    <strong>{selectedSquadron ? `${selectedSquadron.code} — ${selectedSquadron.name}` : "Unassigned"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Date of Reporting:</span>{" "}
                    <strong>{formData.dateOfReporting || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Class Allotment:</span>{" "}
                    <strong>
                      {selectedClass ? `${selectedClass.code} — ${selectedClass.name}` : "Unassigned — Allocate Later"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Full Name (English):</span>{" "}
                    <strong>{formData.fullName.trim()}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Name (Hindi):</span>{" "}
                    <strong>{formData.fullNameHindi.trim() || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Date of Birth:</span>{" "}
                    <strong>{formData.dateOfBirth || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Father&apos;s Name:</span>{" "}
                    <strong>{formData.fatherName.trim() || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Domicile State / Country:</span>{" "}
                    <strong>
                      {[formData.state.trim(), formData.country.trim()].filter(Boolean).join(", ") || "—"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Previous School:</span>{" "}
                    <strong>{formData.previousSchool.trim() || "—"}</strong>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#E6F4EA] dark:bg-[#13381B] rounded-lg border border-[#CEEAD6] text-[#137333] dark:text-[#4ADE80] text-[11.5px]">
                Upon confirmation, this cadet profile will be created with status <strong>ACTIVE</strong> via the
                authenticated backend API and recorded in the audit log.
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation Buttons */}
        <div className="px-6 py-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={step === 1 || isSubmitting}
              onClick={() => {
                setErrorMsg("");
                setStep((s) => Math.max(1, s - 1));
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D5C6B5] dark:border-[#4B3632] text-[#4A3B32] dark:text-[#E8DDD0] hover:bg-[#F0E6D8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-medium"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={requestClose}
              className="px-3 py-2 rounded-lg text-[#6B5B51] hover:text-[#231A17] text-xs font-medium"
            >
              Cancel
            </button>
          </div>

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#1E7E34] hover:bg-[#156526] text-white text-xs font-bold shadow-md transition-all active:scale-95 disabled:opacity-50"
            >
              {isSubmitting ? "Enrolling…" : "Confirm & Enrol Cadet"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
