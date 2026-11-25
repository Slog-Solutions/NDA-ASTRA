import React, { useState, useEffect, useCallback } from "react";
import { CheckCircle2, AlertTriangle, Play, RefreshCw } from "lucide-react";
import { apiRequest, errorMessage } from "../../../../lib/api";

interface AllotmentRule {
  id: string;
  name: string;
  status: string;
  priority: number;
  maxCapacity?: number | null;
  academicYearId: string;
  courseId: string;
  targetClassId: string;
}

export const AllotmentRulesView: React.FC = () => {
  const [rules, setRules] = useState<AllotmentRule[]>([]);
  const [academicYears, setAcademicYears] = useState<{ id: string; label: string }[]>([]);
  const [courses, setCourses] = useState<{ id: string; code: string; name: string }[]>([]);
  const [selectedAy, setSelectedAy] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [rulesRes, ayRes, coRes] = await Promise.all([
        apiRequest<{ items?: AllotmentRule[] }>("/api/v1/allotment/rules"),
        apiRequest<{ items?: { id: string; label: string }[] }>("/api/v1/masters/academic-years?pageSize=50"),
        apiRequest<{ items?: { id: string; code: string; name: string }[] }>("/api/v1/masters/courses?pageSize=50"),
      ]);
      setRules(rulesRes.items ?? []);
      const ays = ayRes.items ?? [];
      const cos = coRes.items ?? [];
      setAcademicYears(ays);
      setCourses(cos);
      if (ays[0] && !selectedAy) setSelectedAy(ays[0].id);
      if (cos[0] && !selectedCourse) setSelectedCourse(cos[0].id);
    } catch (err) {
      setErrorMsg(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [selectedAy, selectedCourse]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePreviewAllocation = async () => {
    if (!selectedAy || !selectedCourse) {
      setErrorMsg("Select an Academic Year and Course to preview allotment.");
      return;
    }
    setIsPreviewing(true);
    setErrorMsg(null);
    setPreviewResult(null);
    try {
      const res = await apiRequest<any>("/api/v1/allotment/preview", {
        method: "POST",
        body: JSON.stringify({ academicYearId: selectedAy, courseId: selectedCourse }),
      });
      setPreviewResult(res);
    } catch (err) {
      setErrorMsg(errorMessage(err));
    } finally {
      setIsPreviewing(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden p-6 select-none space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8]">
            Automatic Class Allotment Rules &amp; Preview
          </h3>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
            Configured allotment rules and dry-run preview via /api/v1/allotment/*
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedAy}
            onChange={(e) => setSelectedAy(e.target.value)}
            className="bg-[#FAF7F2] border border-[#D5C6B5] rounded-lg px-2.5 py-1.5 text-xs text-[#231A17]"
          >
            <option value="">Academic Year...</option>
            {academicYears.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="bg-[#FAF7F2] border border-[#D5C6B5] rounded-lg px-2.5 py-1.5 text-xs text-[#231A17]"
          >
            <option value="">Course...</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name || c.code}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={isPreviewing || !selectedAy || !selectedCourse}
            onClick={handlePreviewAllocation}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-all disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isPreviewing ? "Running Preview..." : "Preview Allocation Run"}</span>
          </button>
        </div>
      </div>

      {/* Policy Notice Box */}
      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-1">
        <div className="font-bold flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Class allotment rules require configuration and two-person confirmation.</span>
        </div>
        <p className="text-[11px] leading-relaxed">
          No default NDA allotment rules are shipped. Preview refuses to run without rules, and committing a run requires CONFIRMED rules signed off by a second authority.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button type="button" onClick={loadData} className="text-red-700 font-semibold flex items-center gap-1">
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {previewResult && (
        <div className="p-4 rounded-xl bg-[#E6F4EA] dark:bg-[#13381B] border border-[#CEEAD6] text-[#137333] dark:text-[#4ADE80] text-xs space-y-2">
          <div className="font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              Preview Run Created (canCommit: {previewResult.canCommit ? "Yes" : "No — unconfirmed rules"})
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[11px]">
            <div>Eligible Cadets: <strong>{previewResult.eligible ?? 0}</strong></div>
            <div>Proposed Allocations: <strong>{previewResult.summary?.allocated ?? 0}</strong></div>
            <div>Unallocated Exceptions: <strong>{previewResult.summary?.unallocated ?? 0}</strong></div>
          </div>
        </div>
      )}

      {/* Configured Rule Cards */}
      <div className="space-y-3">
        <h4 className="font-semibold text-xs text-[#231A17] dark:text-[#F8F2E8]">
          Configured Allotment Rules ({rules.length})
        </h4>

        {isLoading ? (
          <p className="text-xs text-[#7C6E65]">Loading allotment rules...</p>
        ) : rules.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-[#D5C6B5] text-center text-xs text-[#7C6E65]">
            No allotment rules configured yet. Create and confirm rules before running automated allotment.
          </div>
        ) : (
          rules.map((rule) => (
            <div
              key={rule.id}
              className="p-4 rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] bg-[#FAF7F2] dark:bg-[#281D1A] flex items-center justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-[#761C2C] dark:text-[#D4AF37]">{rule.name}</span>
                  <span className="text-[10px] font-semibold bg-[#E6F4EA] text-[#137333] px-2 py-0.5 rounded-full">
                    {rule.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#8C7A6B] mt-1">
                  Target Class: {rule.targetClassId} • Max Capacity: {rule.maxCapacity ?? "Unlimited"}
                </p>
              </div>
              <div className="text-right text-xs">
                <span className="text-[#8C7A6B] block">Priority:</span>
                <strong className="font-mono">{rule.priority}</strong>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
