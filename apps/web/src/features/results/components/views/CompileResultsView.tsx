import React, { useState } from "react";
import { PlayCircle, ShieldCheck, AlertTriangle, CheckCircle2, Lock, Sliders, Info } from "lucide-react";
import {
  AcademicScopeSelection,
  GradingPolicy,
  CompilationReadinessItem,
} from "../../types/results.types";

interface CompileResultsViewProps {
  scope: AcademicScopeSelection;
  onScopeChange: (key: keyof AcademicScopeSelection, value: string) => void;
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
              <option value="2024 – 2025">2024 – 2025</option>
              <option value="2025 – 2026">2025 – 2026</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Course / Batch</label>
            <select
              value={scope.course}
              onChange={(e) => onScopeChange("course", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="Course 153">Course 153</option>
              <option value="Course 154">Course 154</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Academic Stream</label>
            <select
              value={scope.stream}
              onChange={(e) => onScopeChange("stream", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="B.Sc. (Computer Science)">B.Sc. (Computer Science)</option>
              <option value="B.Tech.">B.Tech.</option>
              <option value="B.Sc.">B.Sc.</option>
              <option value="B.A.">B.A.</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Semester</label>
            <select
              value={scope.semester}
              onChange={(e) => onScopeChange("semester", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="I">Semester I</option>
              <option value="II">Semester II</option>
              <option value="III">Semester III</option>
              <option value="IV">Semester IV</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#7A6451] mb-1">Examination Term</label>
            <select
              value={scope.examType}
              onChange={(e) => onScopeChange("examType", e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
            >
              <option value="Semester Exam">Semester End Exam</option>
              <option value="Continuous Assessment">Continuous Assessment</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Grading Policy Selector */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-[#5C4533] uppercase tracking-wider">
            2. Approved Academic Council Grading Policy
          </h3>
          <span className="text-[11px] text-[#7A6451]">
            Relative grading parameters confirmed by Academic Council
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
                  <p>• Version: {pol.version} | Passing Grade: {pol.passingGrade}</p>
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
                  : "bg-red-50/60 border-red-200"
              }`}
            >
              {item.status === "READY" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : item.status === "WARNING" ? (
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
                    {item.status}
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
          disabled={isCompiling || hasBlockingIssues}
          className="w-full sm:w-auto px-6 py-2.5 rounded-lg text-xs font-semibold tracking-wide bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center justify-center gap-2 border border-[#C5A059]/40 shadow-lg disabled:opacity-50 transition-all shrink-0"
        >
          <PlayCircle className={`w-4 h-4 ${isCompiling ? "animate-spin" : ""}`} />
          <span>{isCompiling ? "Compiling Cohort Results..." : "Execute Result Compilation"}</span>
        </button>
      </div>
    </div>
  );
};
