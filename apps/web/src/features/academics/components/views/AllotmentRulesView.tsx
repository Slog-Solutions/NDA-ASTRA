import React, { useState, useEffect, useCallback } from "react";
import { CheckCircle2, AlertTriangle, Play, RefreshCw, Plus, ShieldCheck } from "lucide-react";
import { apiRequest, errorMessage } from "../../../../lib/api";
import { FieldLabel, Overlay, ghostBtn, inputCls, primaryBtn } from "../../../../components/NdaUi";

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
  const [classes, setClasses] = useState<{ id: string; code: string; name: string; courseId?: string; semesterId?: string | null }[]>([]);
  const [semesters, setSemesters] = useState<{ id: string; label: string; academicYearId?: string }[]>([]);
  const [selectedAy, setSelectedAy] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create Rule modal
  const [createOpen, setCreateOpen] = useState(false);
  const [ruleName, setRuleName] = useState("");
  const [ruleAy, setRuleAy] = useState("");
  const [ruleCourse, setRuleCourse] = useState("");
  const [ruleSemester, setRuleSemester] = useState("");
  const [ruleClass, setRuleClass] = useState("");
  const [rulePriority, setRulePriority] = useState("100");
  const [ruleCapacity, setRuleCapacity] = useState("");
  const [ruleErr, setRuleErr] = useState<string | null>(null);
  const [ruleBusy, setRuleBusy] = useState(false);

  // Confirm Rule modal
  const [confirmRuleId, setConfirmRuleId] = useState<string | null>(null);
  const [authority, setAuthority] = useState("");
  const [confirmReason, setConfirmReason] = useState("");
  const [confirmErr, setConfirmErr] = useState<string | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [rulesRes, ayRes, coRes, clsRes, semRes] = await Promise.all([
        apiRequest<{ items?: AllotmentRule[] }>("/api/v1/allotment/rules"),
        apiRequest<{ items?: { id: string; label: string }[] }>("/api/v1/masters/academic-years?pageSize=50"),
        apiRequest<{ items?: { id: string; code: string; name: string }[] }>("/api/v1/masters/courses?pageSize=50"),
        apiRequest<{ items?: { id: string; code: string; name: string; courseId?: string; semesterId?: string | null }[] }>("/api/v1/masters/classes?pageSize=200"),
        apiRequest<{ items?: { id: string; label: string; academicYearId?: string }[] }>("/api/v1/masters/semesters?pageSize=100"),
      ]);
      setRules(rulesRes.items ?? []);
      const ays = ayRes.items ?? [];
      const cos = coRes.items ?? [];
      setAcademicYears(ays);
      setCourses(cos);
      setClasses(clsRes.items ?? []);
      setSemesters(semRes.items ?? []);
      if (ays[0] && !selectedAy) setSelectedAy(ays[0].id);
      if (cos[0] && !selectedCourse) setSelectedCourse(cos[0].id);
      if (ays[0] && !ruleAy) setRuleAy(ays[0].id);
      if (cos[0] && !ruleCourse) setRuleCourse(cos[0].id);
    } catch (err) {
      setErrorMsg(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [selectedAy, selectedCourse, ruleAy, ruleCourse]);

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

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim() || !ruleAy || !ruleCourse || !ruleClass) {
      setRuleErr("Rule name, academic year, course, and target class are required.");
      return;
    }
    setRuleBusy(true);
    setRuleErr(null);
    try {
      await apiRequest("/api/v1/allotment/rules", {
        method: "POST",
        body: JSON.stringify({
          name: ruleName.trim(),
          academicYearId: ruleAy,
          courseId: ruleCourse,
          semesterId: ruleSemester || null,
          targetClassId: ruleClass,
          priority: Number(rulePriority) || 100,
          maxCapacity: ruleCapacity ? Number(ruleCapacity) : null,
        }),
      });
      setCreateOpen(false);
      setRuleName("");
      setRuleCapacity("");
      await loadData();
    } catch (err) {
      setRuleErr(errorMessage(err, "Could not create rule"));
    } finally {
      setRuleBusy(false);
    }
  };

  const handleConfirmRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmRuleId || authority.trim().length < 5 || confirmReason.trim().length < 5) {
      setConfirmErr("Authority citation and confirmation reason (min 5 characters each) are required.");
      return;
    }
    setConfirmBusy(true);
    setConfirmErr(null);
    try {
      await apiRequest(`/api/v1/allotment/rules/${encodeURIComponent(confirmRuleId)}/confirm`, {
        method: "POST",
        body: JSON.stringify({ authority: authority.trim(), reason: confirmReason.trim() }),
      });
      setConfirmRuleId(null);
      setAuthority("");
      setConfirmReason("");
      await loadData();
    } catch (err) {
      setConfirmErr(errorMessage(err, "Could not confirm rule"));
    } finally {
      setConfirmBusy(false);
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
          <button
            type="button"
            onClick={() => { setRuleErr(null); setCreateOpen(true); }}
            className={primaryBtn}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Rule</span>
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
              <div className="flex items-center gap-3 text-right text-xs">
                <div>
                  <span className="text-[#8C7A6B] block">Priority:</span>
                  <strong className="font-mono">{rule.priority}</strong>
                </div>
                {rule.status === "DRAFT" && (
                  <button
                    type="button"
                    onClick={() => { setConfirmRuleId(rule.id); setAuthority(""); setConfirmReason(""); setConfirmErr(null); }}
                    className={`${ghostBtn} !h-8 !text-xs`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#7A1526]" />
                    <span>Confirm</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {createOpen && (
        <Overlay
          title="Create Class Allotment Rule"
          subtitle="Creates a DRAFT rule validated against active classes, courses, and semesters"
          onClose={() => setCreateOpen(false)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setCreateOpen(false)}>Cancel</button>
              <button type="submit" form="create-rule-form" disabled={ruleBusy} className={primaryBtn}>
                {ruleBusy ? "Saving..." : "Save Rule"}
              </button>
            </>
          }
        >
          <form id="create-rule-form" onSubmit={handleCreateRule} className="space-y-3" noValidate>
            {ruleErr && <div role="alert" className="p-2.5 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{ruleErr}</div>}
            <FieldLabel label="Rule Name *">
              <input className={inputCls} value={ruleName} onChange={(e) => setRuleName(e.target.value)} maxLength={120} placeholder="e.g. Course 154 Sem I Class A" />
            </FieldLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FieldLabel label="Academic Year *">
                <select className={inputCls} value={ruleAy} onChange={(e) => { setRuleAy(e.target.value); setRuleSemester(""); }}>
                  <option value="">Select...</option>
                  {academicYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label="Course *">
                <select className={inputCls} value={ruleCourse} onChange={(e) => { setRuleCourse(e.target.value); setRuleClass(""); }}>
                  <option value="">Select...</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label="Semester (optional)">
                <select className={inputCls} value={ruleSemester} onChange={(e) => setRuleSemester(e.target.value)}>
                  <option value="">Any semester</option>
                  {semesters.filter((s) => !ruleAy || s.academicYearId === ruleAy).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label="Target Class *">
                <select className={inputCls} value={ruleClass} onChange={(e) => setRuleClass(e.target.value)}>
                  <option value="">Select...</option>
                  {classes.filter((cl) => !ruleCourse || cl.courseId === ruleCourse).map((cl) => <option key={cl.id} value={cl.id}>{cl.code} — {cl.name}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label="Priority">
                <input type="number" min={1} max={10000} className={inputCls} value={rulePriority} onChange={(e) => setRulePriority(e.target.value)} />
              </FieldLabel>
              <FieldLabel label="Max Capacity (optional)">
                <input type="number" min={1} max={5000} className={inputCls} value={ruleCapacity} onChange={(e) => setRuleCapacity(e.target.value)} placeholder="Unlimited" />
              </FieldLabel>
            </div>
          </form>
        </Overlay>
      )}

      {confirmRuleId && (
        <Overlay
          title="Confirm Allotment Rule"
          subtitle="Two-person confirmation: cite the NDA instruction authorizing this rule"
          onClose={() => setConfirmRuleId(null)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setConfirmRuleId(null)}>Cancel</button>
              <button type="submit" form="confirm-rule-form" disabled={confirmBusy} className={primaryBtn}>
                {confirmBusy ? "Confirming..." : "Confirm Rule"}
              </button>
            </>
          }
        >
          <form id="confirm-rule-form" onSubmit={handleConfirmRule} className="space-y-3" noValidate>
            {confirmErr && <div role="alert" className="p-2.5 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{confirmErr}</div>}
            <FieldLabel label="NDA Authority / Directive Citation *">
              <input className={inputCls} value={authority} onChange={(e) => setAuthority(e.target.value)} maxLength={300} placeholder="e.g. Academic Branch Standing Order 2026" />
            </FieldLabel>
            <FieldLabel label="Confirmation Reason *">
              <textarea rows={3} className="w-full rounded-lg border border-[#D5C6B5] p-2.5 text-[13px]" value={confirmReason} onChange={(e) => setConfirmReason(e.target.value)} maxLength={300} />
            </FieldLabel>
          </form>
        </Overlay>
      )}
    </div>
  );
};
