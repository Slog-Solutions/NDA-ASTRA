import React, { useState } from "react";
import { X, BookPlus, Plus, Trash2, Check, ShieldCheck } from "lucide-react";
import type { SubjectItem, StreamItem, CourseItem, SemesterItem } from "../types/academic.types";
import { createSubject } from "../services/academic.service";

interface AddSubjectDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  streams: StreamItem[];
  courses: CourseItem[];
  semesters: SemesterItem[];
}

export const AddSubjectDrawer: React.FC<AddSubjectDrawerProps> = ({
  isOpen,
  onClose,
  onSuccess,
  streams,
  courses,
  semesters,
}) => {
  const [section, setSection] = useState<"A" | "B" | "C" | "D" | "E">("A");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Form State
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [departmentId, setDepartmentId] = useState("dep-1");
  const [description, setDescription] = useState("");
  const [active, setActive] = useState(true);

  const [streamId, setStreamId] = useState(streams[0]?.id || "st-1");
  const [courseId, setCourseId] = useState(courses[0]?.id || "c-145");
  const [semesterId, setSemesterId] = useState(semesters[0]?.id || "sem-1");

  const [credits, setCredits] = useState(4);
  const [creditType, setCreditType] = useState("CORE");

  const [assessments, setAssessments] = useState([
    { type: "Continuous Assessment (CAT)", max: 30, weightage: 30 },
    { type: "Semester End Examination", max: 70, weightage: 70 },
  ]);

  if (!isOpen) return null;

  const handleAddAssessmentRow = () => {
    setAssessments([
      ...assessments,
      { type: "Practical Examination", max: 30, weightage: 30 },
    ]);
  };

  const handleRemoveAssessment = (index: number) => {
    setAssessments(assessments.filter((_, idx) => idx !== index));
  };

  const handleUpdateAssessment = (
    index: number,
    field: "type" | "max" | "weightage",
    value: string | number
  ) => {
    const updated = [...assessments];
    const target = updated[index] || { type: "Assessment", max: 0, weightage: 0 };
    updated[index] = {
      type: field === "type" ? String(value) : target.type,
      max: field === "max" ? Number(value) || 0 : target.max,
      weightage: field === "weightage" ? Number(value) || 0 : target.weightage,
    };
    setAssessments(updated);
  };

  const totalMaxMarks = assessments.reduce((acc, a) => acc + (Number(a.max) || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setErrorMsg("Subject Code and Subject Name are required.");
      setSection("A");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    try {
      await createSubject({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        departmentId,
        streamId,
        courseId,
        semesterId,
        credits: Number(credits) || 4,
        theoryMax: assessments[1]?.max || 70,
        practicalMax: assessments[0]?.max || 30,
        description,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to persist subject configuration.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end animate-fade-in select-none">
      <div className="w-full max-w-2xl bg-white dark:bg-[#1E1614] h-full shadow-2xl flex flex-col justify-between border-l border-[#D5C6B5] dark:border-[#4B3632]">
        {/* Header */}
        <div className="bg-[#761C2C] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
              <BookPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base sm:text-lg tracking-tight">
                Add Academic Subject
              </h3>
              <p className="text-xs text-[#E8DDD0]">
                Institutional curriculum &amp; assessment configuration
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

        {/* Section Navigation Tabs */}
        <div className="flex items-center border-b border-[#E8DDCE] dark:border-[#3D2C28] px-4 bg-[#FAF7F2] dark:bg-[#281D1A] overflow-x-auto text-xs font-semibold">
          {[
            { key: "A", label: "A. Basic Details" },
            { key: "B", label: "B. Academic Mapping" },
            { key: "C", label: "C. Credits" },
            { key: "D", label: "D. Assessment Structure" },
            { key: "E", label: "E. Review & Save" },
          ].map((sec) => (
            <button
              key={sec.key}
              type="button"
              onClick={() => setSection(sec.key as any)}
              className={`py-3 px-3 border-b-2 whitespace-nowrap transition-colors ${
                section === sec.key
                  ? "border-[#761C2C] text-[#761C2C] dark:text-[#D4AF37]"
                  : "border-transparent text-[#7C6E65] dark:text-[#A8988B] hover:text-[#231A17]"
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>

        {/* Form Body Canvas */}
        <div className="p-6 overflow-y-auto flex-1 text-xs">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Section A: Basic Details */}
          {section === "A" && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Subject Code *
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. MAS101, PHY102, CSE201"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] font-mono font-bold text-[#761C2C] dark:text-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Subject Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Mathematics – I (Calculus & Linear Algebra)"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8] font-semibold"
                />
              </div>

              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Academic Department
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                >
                  <option value="dep-1">Department of Mathematics</option>
                  <option value="dep-2">Department of Physics</option>
                  <option value="dep-3">Department of Computer Science</option>
                  <option value="dep-4">Department of Languages</option>
                  <option value="dep-5">Department of Social Sciences</option>
                  <option value="dep-6">Department of Military Studies</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Description / Syllabus Overview
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Outline core themes, textbooks, and military applications..."
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                />
              </div>
            </div>
          )}

          {/* Section B: Academic Mapping */}
          {section === "B" && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Primary Academic Stream *
                </label>
                <select
                  value={streamId}
                  onChange={(e) => setStreamId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                >
                  {streams.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Applicable Academy Course / Batch *
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                  Semester Schedule *
                </label>
                <select
                  value={semesterId}
                  onChange={(e) => setSemesterId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                >
                  {semesters.map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {sem.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Section C: Credits */}
          {section === "C" && (
            <div className="space-y-4 animate-fade-in">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Configured Subject Credits *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    step={1}
                    value={credits}
                    onChange={(e) => setCredits(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] font-mono font-bold text-[#231A17] dark:text-[#F8F2E8]"
                  />
                  <span className="text-[10px] text-[#8C7A6B]">Typical: 3.0 to 4.0 credits</span>
                </div>

                <div>
                  <label className="block font-medium text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Credit Category
                  </label>
                  <select
                    value={creditType}
                    onChange={(e) => setCreditType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-[#231A17] dark:text-[#F8F2E8]"
                  >
                    <option value="CORE">Core Academic Discipline</option>
                    <option value="ELECTIVE">Stream Elective</option>
                    <option value="MILITARY">Military Foundation</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Section D: Assessment Structure */}
          {section === "D" && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-xs text-[#231A17] dark:text-[#F8F2E8]">
                    Dynamic Assessment Scheme
                  </h4>
                  <p className="text-[11px] text-[#8C7A6B]">
                    Define assessment components, max marks and relative weightages
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddAssessmentRow}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#761C2C]/10 text-[#761C2C] dark:text-[#D4AF37] hover:bg-[#761C2C]/20 font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Assessment</span>
                </button>
              </div>

              <div className="space-y-2">
                {assessments.map((a, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#FAF7F2] dark:bg-[#281D1A] rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] flex items-center gap-3"
                  >
                    <div className="flex-1">
                      <label className="block text-[10px] text-[#8C7A6B] mb-0.5">Component Type</label>
                      <input
                        type="text"
                        value={a.type}
                        onChange={(e) => handleUpdateAssessment(idx, "type", e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632]"
                      />
                    </div>
                    <div className="w-24">
                      <label className="block text-[10px] text-[#8C7A6B] mb-0.5">Max Marks</label>
                      <input
                        type="number"
                        value={a.max}
                        onChange={(e) => handleUpdateAssessment(idx, "max", Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] font-mono text-center font-bold"
                      />
                    </div>
                    <div className="w-24">
                      <label className="block text-[10px] text-[#8C7A6B] mb-0.5">Weight (%)</label>
                      <input
                        type="number"
                        value={a.weightage}
                        onChange={(e) => handleUpdateAssessment(idx, "weightage", Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded bg-white dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] font-mono text-center"
                      />
                    </div>
                    {assessments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAssessment(idx)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded mt-4"
                        title="Remove component"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] flex justify-between items-center font-semibold">
                <span>Calculated Maximum Subject Marks:</span>
                <span className="font-mono text-sm text-[#761C2C] dark:text-[#D4AF37]">
                  {totalMaxMarks} Marks
                </span>
              </div>
            </div>
          )}

          {/* Section E: Review & Save */}
          {section === "E" && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] space-y-2">
                <h4 className="font-serif font-bold text-sm text-[#761C2C] dark:text-[#D4AF37]">
                  Subject Specification Review
                </h4>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-[#8C7A6B]">Code:</span> <strong>{code || "–"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Name:</span> <strong>{name || "–"}</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Credits:</span> <strong>{credits} Credits</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Max Assessment Marks:</span>{" "}
                    <strong>{totalMaxMarks} Marks</strong>
                  </div>
                  <div>
                    <span className="text-[#8C7A6B]">Components:</span>{" "}
                    <strong>{assessments.length} assessment types</strong>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#E6F4EA] dark:bg-[#13381B] rounded-lg border border-[#CEEAD6] text-[#137333] dark:text-[#4ADE80] text-[11px] flex gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  This subject will be registered into the active academic catalog and made available for curriculum semester mapping and instructor evaluation.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation Buttons */}
        <div className="px-6 py-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#D5C6B5] dark:border-[#4B3632] text-[#4A3B32] dark:text-[#E8DDD0] hover:bg-[#F0E6D8] transition-colors text-xs font-medium"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {section !== "E" ? (
              <button
                type="button"
                onClick={() => {
                  const nextMap: Record<string, "A" | "B" | "C" | "D" | "E"> = {
                    A: "B",
                    B: "C",
                    C: "D",
                    D: "E",
                    E: "E",
                  };
                  setSection(nextMap[section] || "E");
                }}
                className="px-4 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-colors"
              >
                Continue to {section === "A" ? "Mapping" : section === "B" ? "Credits" : section === "C" ? "Assessments" : "Review"}
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmit}
                className="px-5 py-2 rounded-lg bg-[#1E7E34] hover:bg-[#156526] text-white text-xs font-bold shadow-md transition-all transform active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{isSubmitting ? "Persisting..." : "Save Subject"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
