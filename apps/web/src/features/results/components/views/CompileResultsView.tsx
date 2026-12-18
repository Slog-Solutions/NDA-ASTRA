import React, { useState } from "react";
import { PlayCircle, ShieldCheck, AlertTriangle, CheckCircle2, Lock, Sliders, Info } from "lucide-react";
import {
  AcademicScopeSelection,
  GradingPolicy,
  CompilationReadinessItem,
} from "../../types/results.types";

import { ResultsMasterOptions } from "../../services/results.service";

interface CompileResultsViewProps {
  scope: AcademicScopeSelection;
  onScopeChange: (key: keyof AcademicScopeSelection, value: string) => void;
  masterOptions?: ResultsMasterOptions;
  policies: GradingPolicy[];
  selectedPolicyId: string;
  onSelectPolicy: (id: string) => void;
  readinessItems: CompilationReadinessItem[];
  isCompiling: boolean;
  onRunCompilation: (notes?: string) => void;
}

export const CompileResultsView: React.FC<CompileResultsViewProps> = ({
  scope,
  onScopeChange,
  masterOptions,
  policies,
  selectedPolicyId,
  onSelectPolicy,
  readinessItems,
  isCompiling,
  onRunCompilation,
}) => {
  const [compilationNotes, setCompilationNotes] = useState("");
  const selectedPolicy = policies.find((p) => p.id === selectedPolicyId) || policies[0];

  const hasBlockingIssues = readinessItems.some((r) => r.status === "BLOCKED");
  const notChecked = readinessItems.length === 0 || readinessItems.some((r) => r.status === "NOT_CHECKED");
  // selector options follow the real mappings (stream → course, academic year → semester, and class ↔ course / semester)
  const mo = masterOptions;
  const courseOpts = (mo?.courses ?? []).filter((c) => !scope.stream || c.streamId === scope.stream);
  const semOpts = (mo?.semesters ?? []).filter((x) => !scope.academicYear || x.academicYearId === scope.academicYear);
  const classOpts = (mo?.classes ?? []).filter((c) => (!scope.course || c.courseId === scope.course) && (!scope.semester || !c.semesterId || c.semesterId === scope.semester)
    && (!scope.stream || (mo?.courses ?? []).find((x) => x.id === c.courseId)?.streamId === scope.stream)
    && (!scope.academicYear || !c.semesterId || (mo?.semesters ?? []).find((x) => x.id === c.semesterId)?.academicYearId === scope.academicYear));

  return (
    <div className="space-y-6">
      {/* 1. Academic Scope Selection Card */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm">
        <h3 className="text-xs font-semibold text-[#5C4533] uppercase tracking-wider mb-3">
          1. Target Academic Scope
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Academic Year</label>
            <select
              value={scope.academicYear}
              onChange={(e) => onScopeChange("academicYear", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="">All Academic Years</option>
              {(masterOptions?.academicYears ?? []).map((ay) => (
                <option key={ay.id} value={ay.id}>
                  {ay.label || ay.name || ay.code || ay.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Course / Batch</label>
            <select
              value={scope.course}
              onChange={(e) => onScopeChange("course", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="">All Courses</option>
              {courseOpts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || c.code || c.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Academic Stream</label>
            <select
              value={scope.stream}
              onChange={(e) => onScopeChange("stream", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="">All Streams</option>
              {(masterOptions?.streams ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name || s.code || s.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Semester</label>
            <select
              value={scope.semester}
              onChange={(e) => onScopeChange("semester", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="">All Semesters</option>
              {semOpts.map((sem) => (
                <option key={sem.id} value={sem.id}>
                  {sem.label || sem.name || sem.code || sem.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1" htmlFor="compile-class">Class</label>
            <select
              id="compile-class"
              value={scope.classGroup}
              onChange={(e) => onScopeChange("classGroup", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="">All classes in scope</option>
              {classOpts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code || c.name || c.id}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. Grading Policy Selector */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-[#5C4533] uppercase tracking-wider">
            2. Grading Policy Version
          </h3>
          <span className="text-[11px] text-[#7A6451]">
            Only CONFIRMED policies are usable for final publication (unconfirmed policies produce preview runs)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {policies.map((pol) => {
            const isSelected = pol.id === selectedPolicyId;
            return (
              <div
                key={pol.id}
                onClick={() => onSelectPolicy(pol.id)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? "bg-[#FAF5EC] border-[#7A1526] ring-1 ring-[#7A1526] shadow-xs"
                    : "bg-white border-[#E0D5C1] hover:border-[#7A1526]/50"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono text-xs font-bold text-[#7A1526]">{pol.code}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      pol.status === "Confirmed"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {pol.status}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-[#2A1810] mb-1">{pol.name}</h4>
                <div className="text-[11px] text-[#7A6451] space-y-0.5">
                  <p>• Version: {pol.version} | Lowest passing grade: {pol.passingGrade}</p>
                  {pol.approvedBy && <p>• Ratified By: {pol.approvedBy} ({pol.approvedDate})</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Input Readiness & Integrity Checklist */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm">
        <h3 className="text-xs font-semibold text-[#5C4533] uppercase tracking-wider mb-3">
          3. Pre-Compilation Input Readiness Checklist
        </h3>

        <div className="space-y-2.5">
          {readinessItems.map((item) => (
            <div
              key={item.key}
              className={`p-3 rounded-lg border flex items-start gap-3 ${
                item.status === "READY"
                  ? "bg-emerald-50/60 border-emerald-200"
                  : item.status === "WARNING"
                  ? "bg-amber-50/60 border-amber-200"
                  : item.status === "NOT_CHECKED"
                  ? "bg-stone-50 border-stone-300"
                  : "bg-red-50/60 border-red-200"
              }`}
            >
              {item.status === "READY" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : item.status === "WARNING" || item.status === "NOT_CHECKED" ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#2A1810]">{item.label}</span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      item.status === "READY"
                        ? "text-emerald-700"
                        : item.status === "WARNING"
                        ? "text-amber-700"
                        : "text-red-700"
                    }`}
                  >
                    {item.status === "NOT_CHECKED" ? "NOT CHECKED" : item.status === "READY" ? "PASS" : item.status}
                  </span>
                </div>
                <p className="text-xs text-[#5C4533] mt-0.5">{item.message}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Execution Controls */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex-1 w-full">
          <label className="block text-xs font-semibold text-[#5C4533] mb-1">
            Compilation Audit Remarks / Statutory Notes
          </label>
          <input
            type="text"
            value={compilationNotes}
            onChange={(e) => setCompilationNotes(e.target.value)}
            placeholder="e.g. End-semester regular result compilation following internal moderation sign-off"
            className="w-full bg-white border border-[#D5C6AF] rounded-lg px-3 py-1.5 text-xs text-[#2A1810]"
          />
        </div>

        <button
          onClick={() => onRunCompilation(compilationNotes)}
          disabled={isCompiling || hasBlockingIssues || notChecked || !selectedPolicyId}
          className="w-full sm:w-auto px-6 py-2.5 rounded-lg text-xs font-semibold tracking-wide bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center justify-center gap-2 border border-[#C5A059]/40 shadow-lg disabled:opacity-50 transition-all shrink-0"
        >
          <PlayCircle className={`w-4 h-4 ${isCompiling ? "animate-spin" : ""}`} />
          <span>{isCompiling ? "Compiling Cohort Results..." : "Execute Result Compilation"}</span>
        </button>
      </div>
    </div>
  );
};
