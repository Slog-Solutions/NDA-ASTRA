import React, { useState, useEffect } from "react";
import { X, Check, ChevronRight, ChevronLeft, UserPlus, Sparkles } from "lucide-react";
import { createCadet } from "../services/cadet.service";

interface AddNewCadetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  masterData: {
    streams: { id: string; code: string; name: string }[];
    courses: { id: string; code: string; name: string }[];
    squadrons: { id: string; code: string; name: string }[];
    classes: { id: string; code: string; name: string }[];
  };
}

// Common irregular Indian name overrides + full offline phonetic Devanagari transliterator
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
  // [roman, independent, matra]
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
    // Check vowel
    const vMatch = VOWELS.find(([rom]) => w.startsWith(rom, i));
    if (vMatch) {
      const [rom, indep, matra] = vMatch;
      if (prevWasConsonant) {
        out += matra;
      } else {
        out += indep;
      }
      prevWasConsonant = false;
      i += rom.length;
      continue;
    }

    // Check consonant
    const cMatch = CONSONANTS.find(([rom]) => w.startsWith(rom, i));
    if (cMatch) {
      const [rom, dev] = cMatch;
      if (prevWasConsonant) {
        // Use anusvara for 'n'/'m' before another consonant when appropriate, else halant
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
  if (!text) return "";
  return text
    .trim()
    .split(/\s+/)
    .map(phoneticWordToDevanagari)
    .join(" ");
}

export const AddNewCadetModal: React.FC<AddNewCadetModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  masterData,
}) => {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [hindiManuallyEdited, setHindiManuallyEdited] = useState(false);

  const [formData, setFormData] = useState({
    academyNumber: "NDA/14578",
    fullName: "",
    fullNameHindi: "",
    gender: "MALE",
    dateOfBirth: "2005-08-15",
    fatherName: "",
    bloodGroup: "O+",
    state: "Maharashtra",
    courseId: masterData.courses[0]?.id || "",
    squadronId: masterData.squadrons[0]?.id || "",
    classGroupId: masterData.classes[0]?.id || "",
    previousSchool: "Rashtriya Indian Military College (RIMC)",
    board: "CBSE",
    percentage10th: "94.2",
    percentage12th: "91.8",
  });

  useEffect(() => {
    if (isOpen) {
      setFormData((prev) => ({
        ...prev,
        courseId: prev.courseId || masterData.courses[0]?.id || "",
        squadronId: prev.squadronId || masterData.squadrons[0]?.id || "",
        classGroupId: prev.classGroupId || masterData.classes[0]?.id || "",
      }));
    }
  }, [isOpen, masterData.courses, masterData.squadrons, masterData.classes]);

  if (!isOpen) return null;

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setFormData((prev) => ({
      ...prev,
      fullName: val,
      fullNameHindi: hindiManuallyEdited ? prev.fullNameHindi : transliterateToDevanagari(val),
    }));
  };

  const handleSuggestHindi = () => {
    setHindiManuallyEdited(false);
    if (formData.fullName) {
      setFormData((prev) => ({
        ...prev,
        fullNameHindi: transliterateToDevanagari(formData.fullName),
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName || !formData.academyNumber) {
      setErrorMsg("Please fill in the required fields (Academy No. & Full Name).");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    try {
      await createCadet({
        academyNumber: formData.academyNumber,
        fullName: formData.fullName,
        fullNameHindi: formData.fullNameHindi || undefined,
        courseId: (formData.courseId || masterData.courses[0]?.id) || undefined,
        squadronId: (formData.squadronId || masterData.squadrons[0]?.id) || undefined,
        dateOfBirth: formData.dateOfBirth || undefined,
        fatherName: formData.fatherName || undefined,
        personal: {
          state: formData.state || undefined,
        },
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to create cadet record.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in select-none">
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#D5C6B5] dark:border-[#4B3632] shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#761C2C] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base sm:text-lg tracking-tight">
                Register New Cadet
              </h3>
              <p className="text-xs text-[#E8DDD0] font-sans">
                Official induction into NDA Academic Command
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

        {/* Step Indicator */}
        <div className="px-6 py-3 bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-between text-xs font-medium">
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <div
                key={s}
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                  s === step
                    ? "bg-[#761C2C] text-white"
                    : s < step
                    ? "bg-[#1E7E34] text-white"
                    : "bg-[#E8DDCE] dark:bg-[#3D2C28] text-[#7C6E65]"
                }`}
              >
                {s < step ? <Check className="w-3.5 h-3.5" /> : s}
              </div>
            ))}
          </div>
          <span className="text-[#761C2C] dark:text-[#D4AF37] font-semibold">
            {step === 1 && "Step 1: Academy & Identification"}
            {step === 2 && "Step 2: Personal & Hindi Details"}
            {step === 3 && "Step 3: Academic Allocation"}
            {step === 4 && "Step 4: Educational Background"}
            {step === 5 && "Step 5: Review & Enrolment"}
          </span>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto flex-1 text-xs">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Academy Number *
                  </label>
                  <input
                    type="text"
                    value={formData.academyNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, academyNumber: e.target.value })
                    }
                    placeholder="NDA/14578"
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] font-mono text-[#231A17] dark:text-[#F8F2E8] focus:ring-1 focus:ring-[#761C2C]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Batch / Course
                  </label>
                  <input
                    type="text"
                    defaultValue="145th Regular Course"
                    disabled
                    className="w-full px-3 py-2 rounded-lg bg-[#EFE7DC] dark:bg-[#231715] border border-[#D5C6B5] dark:border-[#4B3632] text-[#7C6E65]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Squadron Allotment *
                  </label>
                  <select
                    value={formData.squadronId}
                    onChange={(e) =>
                      setFormData({ ...formData, squadronId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  >
                    {masterData.squadrons.map((sq) => (
                      <option key={sq.id} value={sq.id}>
                        {sq.name} Squadron ({sq.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Date of Reporting
                  </label>
                  <input
                    type="date"
                    defaultValue="2024-07-01"
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Full Name (English) *
                </label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={handleNameChange}
                  placeholder="e.g. Arjun Singh"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] font-semibold"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-medium text-[#4A3B32] dark:text-[#D9C4A5]">
                    Full Name (Devanagari Hindi) *
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestHindi}
                    className="text-[11px] text-[#761C2C] dark:text-[#D4AF37] hover:underline flex items-center gap-1 font-medium"
                  >
                    <Sparkles className="w-3 h-3" />
                    Auto-Transliterate
                  </button>
                </div>
                <input
                  type="text"
                  value={formData.fullNameHindi}
                  onChange={(e) => {
                    setHindiManuallyEdited(e.target.value.trim().length > 0);
                    setFormData({ ...formData, fullNameHindi: e.target.value });
                  }}
                  placeholder="उदा. अर्जुन सिंह"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) =>
                      setFormData({ ...formData, dateOfBirth: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Blood Group
                  </label>
                  <select
                    value={formData.bloodGroup}
                    onChange={(e) =>
                      setFormData({ ...formData, bloodGroup: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  >
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Domicile State
                  </label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={(e) =>
                      setFormData({ ...formData, state: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Father's / Guardian's Name
                </label>
                <input
                  type="text"
                  value={formData.fatherName}
                  onChange={(e) =>
                    setFormData({ ...formData, fatherName: e.target.value })
                  }
                  placeholder="e.g. Col. Rajesh Singh"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Degree / Course Allotment *
                </label>
                <select
                  value={formData.courseId}
                  onChange={(e) =>
                    setFormData({ ...formData, courseId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                >
                  {masterData.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Initial Class Section
                </label>
                <select
                  value={formData.classGroupId}
                  onChange={(e) =>
                    setFormData({ ...formData, classGroupId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                >
                  {masterData.classes.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {cl.name} ({cl.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Previous School / Military School
                </label>
                <input
                  type="text"
                  value={formData.previousSchool}
                  onChange={(e) =>
                    setFormData({ ...formData, previousSchool: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Board
                  </label>
                  <input
                    type="text"
                    value={formData.board}
                    onChange={(e) =>
                      setFormData({ ...formData, board: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    10th Marks (%)
                  </label>
                  <input
                    type="text"
                    value={formData.percentage10th}
                    onChange={(e) =>
                      setFormData({ ...formData, percentage10th: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    12th Marks (%)
                  </label>
                  <input
                    type="text"
                    value={formData.percentage12th}
                    onChange={(e) =>
                      setFormData({ ...formData, percentage12th: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] space-y-2">
                <h4 className="font-serif font-bold text-sm text-[#761C2C] dark:text-[#D4AF37]">
                  Cadet Verification Summary
                </h4>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-[#8C7A6B]">Academy Number:</span>{" "}
                    <strong>{formData.academyNumber}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Full Name:</span>{" "}
                    <strong>{formData.fullName}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Name (Hindi):</span>{" "}
                    <strong>{formData.fullNameHindi || "–"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Date of Birth:</span>{" "}
                    <strong>{formData.dateOfBirth}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Blood Group:</span>{" "}
                    <strong>{formData.bloodGroup}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">State:</span>{" "}
                    <strong>{formData.state}</strong>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#E6F4EA] dark:bg-[#13381B] rounded-lg border border-[#CEEAD6] text-[#137333] dark:text-[#4ADE80] text-[11px]">
                Upon confirmation, this cadet profile will be created with status <strong>ACTIVE</strong> and made available immediately across Exam and Result branches.
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation Buttons */}
        <div className="px-6 py-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-between">
          <button
            type="button"
            disabled={step === 1 || isSubmitting}
            onClick={() => setStep(step - 1)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D5C6B5] dark:border-[#4B3632] text-[#4A3B32] dark:text-[#E8DDD0] hover:bg-[#F0E6D8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-medium"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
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
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#1E7E34] hover:bg-[#156526] text-white text-xs font-bold shadow-md transition-all transform active:scale-95 disabled:opacity-50"
            >
              {isSubmitting ? "Enrolling..." : "Confirm & Enrol Cadet"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
