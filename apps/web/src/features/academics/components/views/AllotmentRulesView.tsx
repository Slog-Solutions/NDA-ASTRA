import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { AllotmentPreviewPanel, type AllotmentPreviewData } from "./AllotmentPreviewPanel";
import {
  CheckCircle2,
  AlertTriangle,
  Play,
  RefreshCw,
  Plus,
  ShieldCheck,
  Edit2,
  Trash2,
  Copy,
  Eye,
  Search,
  RotateCcw,
  Info,
  CheckSquare,
} from "lucide-react";
import { apiRequest, errorMessage } from "../../../../lib/api";
import {
  EmptyState,
  FieldLabel,
  Overlay,
  ghostBtn,
  iconBtn,
  inputCls,
  primaryBtn,
} from "../../../../components/NdaUi";
import { useAuth } from "../../../../context/AuthContext";

interface AllotmentRule {
  id: string;
  name: string;
  status: "DRAFT" | "CONFIRMED" | "RETIRED" | string;
  priority: number;
  maxCapacity?: number | null;
  academicYearId: string;
  courseId: string;
  semesterId?: string | null;
  targetClassId: string;
  authority?: string | null;
  createdById?: string;
  confirmedById?: string | null;
  confirmedAt?: string | null;
  updatedAt?: string;
}

interface ClassMaster {
  id: string;
  code: string;
  name: string;
  courseId?: string;
  semesterId?: string | null;
  active?: boolean;
  _count?: { allocations?: number };
}

interface SemesterMaster {
  id: string;
  label: string;
  academicYearId?: string;
}

export const AllotmentRulesView: React.FC = () => {
  const { user } = useAuth();
  const [rules, setRules] = useState<AllotmentRule[]>([]);
  const [academicYears, setAcademicYears] = useState<{ id: string; label: string }[]>([]);
  const [courses, setCourses] = useState<{ id: string; code: string; name: string }[]>([]);
  const [classes, setClasses] = useState<ClassMaster[]>([]);
  const [semesters, setSemesters] = useState<SemesterMaster[]>([]);

  // Directory Filters
  const [searchQ, setSearchQ] = useState("");
  const [filterAy, setFilterAy] = useState("ALL");
  const [filterCourse, setFilterCourse] = useState("ALL");
  const [filterSemester, setFilterSemester] = useState("ALL");
  const [filterClass, setFilterClass] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  // Preview Scope
  const [selectedAy, setSelectedAy] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedSemester, setSelectedSemester] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create / Edit Rule modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AllotmentRule | null>(null);
  const [ruleName, setRuleName] = useState("");
  const [ruleAy, setRuleAy] = useState("");
  const [ruleCourse, setRuleCourse] = useState("");
  const [ruleSemester, setRuleSemester] = useState("");
  const [ruleClass, setRuleClass] = useState("");
  const [rulePriority, setRulePriority] = useState("100");
  const [ruleCapacity, setRuleCapacity] = useState("");
  const [ruleErr, setRuleErr] = useState<string | null>(null);
  const [ruleBusy, setRuleBusy] = useState(false);

  // View Rule Details modal
  const [viewRule, setViewRule] = useState<AllotmentRule | null>(null);

  // Confirm Rule modal
  const [confirmRule, setConfirmRule] = useState<AllotmentRule | null>(null);
  const [authority, setAuthority] = useState("");
  const [confirmReason, setConfirmReason] = useState("");
  const [confirmErr, setConfirmErr] = useState<string | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Retire / Discard Rule modal
  const [retireRule, setRetireRule] = useState<AllotmentRule | null>(null);
  const [retireReason, setRetireReason] = useState("");
  const [retireErr, setRetireErr] = useState<string | null>(null);
  const [retireBusy, setRetireBusy] = useState(false);

  // Commit Preview Run modal
  const [commitOpen, setCommitOpen] = useState(false);
  const [commitReason, setCommitReason] = useState("");
  const [commitErr, setCommitErr] = useState<string | null>(null);
  const [commitBusy, setCommitBusy] = useState(false);
  const [lastCommitted, setLastCommitted] = useState<{
    runId: string;
    applied: number;
    unallocated: number;
    scopeLabel: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [rulesRes, ayRes, coRes, clsRes, semRes] = await Promise.all([
        apiRequest<{ items?: AllotmentRule[] }>("/api/v1/allotment/rules"),
        apiRequest<{ items?: { id: string; label: string }[] }>("/api/v1/masters/academic-years?pageSize=100"),
        apiRequest<{ items?: { id: string; code: string; name: string }[] }>("/api/v1/masters/courses?pageSize=100"),
        apiRequest<{ items?: ClassMaster[] }>("/api/v1/masters/classes?pageSize=200"),
        apiRequest<{ items?: SemesterMaster[] }>("/api/v1/masters/semesters?pageSize=200"),
      ]);
      setRules(rulesRes.items ?? []);
      const ays = ayRes.items ?? [];
      const cos = coRes.items ?? [];
      setAcademicYears(ays);
      setCourses(cos);
      setClasses(clsRes.items ?? []);
      setSemesters(semRes.items ?? []);
      if (ays[0]) setSelectedAy((p) => p || ays[0]!.id);
      if (cos[0]) setSelectedCourse((p) => p || cos[0]!.id);
    } catch (err) {
      setErrorMsg(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const yearMap = useMemo(() => new Map(academicYears.map((y) => [y.id, y.label])), [academicYears]);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const semesterMap = useMemo(() => new Map(semesters.map((s) => [s.id, s])), [semesters]);
  const classMap = useMemo(() => new Map(classes.map((cl) => [cl.id, cl])), [classes]);

  const formatClassLabel = useCallback(
    (classId: string) => {
      const cl = classMap.get(classId);
      if (!cl) return null;
      return `${cl.code} — ${cl.name}`;
    },
    [classMap]
  );

  const filteredRules = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return rules.filter((r) => {
      if (filterAy !== "ALL" && r.academicYearId !== filterAy) return false;
      if (filterCourse !== "ALL" && r.courseId !== filterCourse) return false;
      if (filterSemester !== "ALL" && (r.semesterId ?? "ANY") !== filterSemester) return false;
      if (filterClass !== "ALL" && r.targetClassId !== filterClass) return false;
      if (filterStatus !== "ALL" && r.status !== filterStatus) return false;
      if (q) {
        const clsText = formatClassLabel(r.targetClassId) ?? "";
        const courseText = courseMap.get(r.courseId)?.code ?? "";
        if (!`${r.name} ${clsText} ${courseText}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [rules, filterAy, filterCourse, filterSemester, filterClass, filterStatus, searchQ, formatClassLabel, courseMap]);

  const openCreateModal = (template?: AllotmentRule) => {
    setEditingRule(null);
    setRuleName(template ? `${template.name} (Copy)` : "");
    setRuleAy(template?.academicYearId ?? selectedAy ?? academicYears[0]?.id ?? "");
    setRuleCourse(template?.courseId ?? selectedCourse ?? courses[0]?.id ?? "");
    setRuleSemester(template?.semesterId ?? "");
    setRuleClass(template?.targetClassId ?? "");
    setRulePriority(template ? String(template.priority) : "100");
    setRuleCapacity(template?.maxCapacity != null ? String(template.maxCapacity) : "");
    setRuleErr(null);
    setFormOpen(true);
  };

  const openEditModal = (rule: AllotmentRule) => {
    setEditingRule(rule);
    setRuleName(rule.name);
    setRuleAy(rule.academicYearId);
    setRuleCourse(rule.courseId);
    setRuleSemester(rule.semesterId ?? "");
    setRuleClass(rule.targetClassId);
    setRulePriority(String(rule.priority));
    setRuleCapacity(rule.maxCapacity != null ? String(rule.maxCapacity) : "");
    setRuleErr(null);
    setFormOpen(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const pNum = Number(rulePriority.trim());
    const cNum = ruleCapacity.trim() ? Number(ruleCapacity.trim()) : null;

    if (!ruleName.trim() || ruleName.trim().length < 2) {
      setRuleErr("Rule name must be at least 2 characters.");
      return;
    }
    if (!ruleAy || !ruleCourse || !ruleClass) {
      setRuleErr("Academic year, course, and target class are required.");
      return;
    }
    if (!Number.isInteger(pNum) || pNum < 1 || pNum > 10000) {
      setRuleErr("Priority must be a whole number between 1 and 10000 (lower number runs first).");
      return;
    }
    if (cNum !== null && (!Number.isInteger(cNum) || cNum < 1 || cNum > 5000)) {
      setRuleErr("Max capacity must be a whole number between 1 and 5000, or blank for unlimited.");
      return;
    }

    setRuleBusy(true);
    setRuleErr(null);
    try {
      const payload = {
        name: ruleName.trim(),
        academicYearId: ruleAy,
        courseId: ruleCourse,
        semesterId: ruleSemester || null,
        targetClassId: ruleClass,
        priority: pNum,
        maxCapacity: cNum,
      };
      if (editingRule) {
        await apiRequest(`/api/v1/allotment/rules/${encodeURIComponent(editingRule.id)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice(`Draft rule "${payload.name}" updated (Priority ${pNum}).`);
      } else {
        await apiRequest("/api/v1/allotment/rules", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice(`Draft rule "${payload.name}" created (Priority ${pNum}).`);
      }
      setPreviewResult(null);
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setRuleErr(errorMessage(err, "Could not save rule"));
    } finally {
      setRuleBusy(false);
    }
  };

  const handleConfirmRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmRule || authority.trim().length < 5 || confirmReason.trim().length < 5) {
      setConfirmErr("NDA authority citation and confirmation reason (min 5 characters each) are required.");
      return;
    }
    setConfirmBusy(true);
    setConfirmErr(null);
    try {
      await apiRequest(`/api/v1/allotment/rules/${encodeURIComponent(confirmRule.id)}/confirm`, {
        method: "POST",
        body: JSON.stringify({ authority: authority.trim(), reason: confirmReason.trim() }),
      });
      setNotice(`Rule "${confirmRule.name}" confirmed.`);
      setPreviewResult(null);
      setConfirmRule(null);
      setAuthority("");
      setConfirmReason("");
      await loadData();
    } catch (err) {
      setConfirmErr(errorMessage(err, "Could not confirm rule"));
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleRetireRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retireRule || retireReason.trim().length < 5) {
      setRetireErr("Reason (min 5 characters) is required.");
      return;
    }
    setRetireBusy(true);
    setRetireErr(null);
    try {
      if (retireRule.status === "DRAFT") {
        await apiRequest(`/api/v1/allotment/rules/${encodeURIComponent(retireRule.id)}`, {
          method: "DELETE",
          body: JSON.stringify({ reason: retireReason.trim() }),
        });
        setNotice(`Draft rule "${retireRule.name}" deleted.`);
      } else {
        await apiRequest(`/api/v1/allotment/rules/${encodeURIComponent(retireRule.id)}/retire`, {
          method: "POST",
          body: JSON.stringify({ reason: retireReason.trim() }),
        });
        setNotice(`Rule "${retireRule.name}" retired.`);
      }
      setPreviewResult(null);
      setRetireRule(null);
      setRetireReason("");
      await loadData();
    } catch (err) {
      setRetireErr(errorMessage(err, "Could not update rule"));
    } finally {
      setRetireBusy(false);
    }
  };

  const handlePreviewAllocation = async () => {
    if (!selectedAy || !selectedCourse) {
      setErrorMsg("Select an Academic Year and Course to preview allotment.");
      return;
    }
    setIsPreviewing(true);
    setErrorMsg(null);
    setPreviewResult(null);
    setLastCommitted(null);
    try {
      const res = await apiRequest<AllotmentPreviewData>("/api/v1/allotment/preview", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: selectedAy,
          courseId: selectedCourse,
          semesterId: selectedSemester || null,
        }),
      });
      setPreviewResult(res);
    } catch (err) {
      setErrorMsg(errorMessage(err));
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleCommitAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewResult?.run?.id || commitReason.trim().length < 5) {
      setCommitErr("Please enter a commit reason (min 5 characters).");
      return;
    }
    const isStale =
      previewResult.run.academicYearId !== selectedAy ||
      previewResult.run.courseId !== selectedCourse ||
      (previewResult.run.semesterId ?? "") !== selectedSemester;
    if (isStale) {
      setCommitErr("Preview scope no longer matches the selected filters. Close and generate a new preview.");
      return;
    }
    setCommitBusy(true);
    setCommitErr(null);
    try {
      const res = await apiRequest<{ run?: { id: string }; applied: number; unallocated?: unknown[] }>(
        `/api/v1/allotment/runs/${encodeURIComponent(previewResult.run.id)}/commit`,
        {
          method: "POST",
          body: JSON.stringify({ reason: commitReason.trim() }),
        }
      );
      const yr = yearMap.get(selectedAy) ?? selectedAy;
      const co = courseMap.get(selectedCourse);
      const sm = selectedSemester ? semesterMap.get(selectedSemester)?.label : "All semesters";
      setLastCommitted({
        runId: res.run?.id ?? previewResult.run.id,
        applied: res.applied,
        unallocated: res.unallocated?.length ?? 0,
        scopeLabel: `${yr} · ${co ? `${co.code} — ${co.name}` : selectedCourse} · ${sm}`,
      });
      setNotice(`Allocation committed: ${res.applied} cadet(s) assigned.`);
      setCommitOpen(false);
      setCommitReason("");
      setPreviewResult(null);
      await loadData();
    } catch (err) {
      setCommitErr(errorMessage(err, "Could not commit allocation"));
    } finally {
      setCommitBusy(false);
    }
  };

  const handleDiscardPreview = async () => {
    if (!previewResult?.run?.id) return;
    try {
      await apiRequest(`/api/v1/allotment/runs/${encodeURIComponent(previewResult.run.id)}/discard`, {
        method: "POST",
      });
      setPreviewResult(null);
      setNotice("Preview run discarded.");
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  const statusBadge = (status: string) => {
    if (status === "CONFIRMED") return "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]";
    if (status === "RETIRED") return "bg-[#F1F1F1] text-[#666] border-[#DDD]";
    return "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]";
  };

  const hasFilters = !!(
    searchQ ||
    filterAy !== "ALL" ||
    filterCourse !== "ALL" ||
    filterSemester !== "ALL" ||
    filterClass !== "ALL" ||
    filterStatus !== "ALL"
  );

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      {/* Header & Preview Scope Bar */}
      <div className="px-4 sm:px-5 py-4 border-b border-[#E8DDCE] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">
              Class Allotment Rules &amp; Allocation Preview
            </h2>
            <p className="text-[12.5px] text-[#6B5B51]">
              Configure allotment rules, confirm via two-person approval, preview proposed assignments, and commit when authorized.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => openCreateModal()}
              className={primaryBtn}
            >
              <Plus className="w-4 h-4" />
              <span>Create Rule</span>
            </button>
          </div>
        </div>

        {/* Allocation Behaviour Explanation (Matches Backend Planner) */}
        <div className="p-3.5 rounded-xl bg-[#FCF9F5] border border-[#E8DDCE] text-xs text-[#5C4533] space-y-1.5">
          <div className="font-bold text-[#50131E] flex items-center gap-1.5">
            <Info className="w-4 h-4 text-[#7A1526] shrink-0" />
            <span>How Backend Allotment Works (Deterministic Planner)</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[11.5px]">
            <li><strong>Priority Order:</strong> <strong>Lower priority numbers run first</strong> (e.g., Priority <code>100</code> runs before <code>200</code>). Identical priorities tie-break deterministically by rule ID.</li>
            <li><strong>Maximum Capacity:</strong> Existing cadets already occupying the target class outside this scope count toward capacity. When a class reaches capacity, remaining cadets stay in the pool for subsequent rules; if all matching classes are full, they are reported as <code>CAPACITY_FULL</code>.</li>
            <li><strong>Semester Interaction &amp; Two-Person Confirmation:</strong> Previews include rules matching the selected semester plus semester-independent rules. Draft rules can be previewed, but committing requires all used rules to be <code>CONFIRMED</code> by a second authority.</li>
          </ul>
        </div>

        {/* Preview Runner Bar */}
        <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E8DDCE] flex flex-wrap items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 min-w-[260px]">
            <FieldLabel label="Preview Academic Year">
              <select className={inputCls} value={selectedAy} onChange={(e) => { setSelectedAy(e.target.value); setSelectedSemester(""); setPreviewResult(null); }}>
                <option value="">{academicYears.length === 0 ? "No years configured" : "Select Academic Year..."}</option>
                {academicYears.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </FieldLabel>
            <FieldLabel label="Preview Course">
              <select className={inputCls} value={selectedCourse} onChange={(e) => { setSelectedCourse(e.target.value); setPreviewResult(null); }}>
                <option value="">{courses.length === 0 ? "No courses configured" : "Select Course..."}</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
              </select>
            </FieldLabel>
            <FieldLabel label="Preview Semester (optional)">
              <select className={inputCls} value={selectedSemester} onChange={(e) => { setSelectedSemester(e.target.value); setPreviewResult(null); }}>
                <option value="">All semesters</option>
                {semesters.filter((s) => !selectedAy || s.academicYearId === selectedAy).map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </FieldLabel>
          </div>
          <button
            type="button"
            disabled={isPreviewing || !selectedAy || !selectedCourse}
            onClick={handlePreviewAllocation}
            className={primaryBtn}
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isPreviewing ? "Running Preview..." : "Preview Allocation Run"}</span>
          </button>
        </div>

        {/* Rule Directory Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-end">
          <div className="relative col-span-2 sm:col-span-1">
            <Search className="w-3.5 h-3.5 text-[#8C7A6B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search rule or class..."
              className={`${inputCls} pl-8`}
            />
          </div>
          <select aria-label="Filter by academic year" className={inputCls} value={filterAy} onChange={(e) => setFilterAy(e.target.value)}>
            <option value="ALL">All Years</option>
            {academicYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </select>
          <select aria-label="Filter by course" className={inputCls} value={filterCourse} onChange={(e) => setFilterCourse(e.target.value)}>
            <option value="ALL">All Courses</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
          </select>
          <select aria-label="Filter by semester" className={inputCls} value={filterSemester} onChange={(e) => setFilterSemester(e.target.value)}>
            <option value="ALL">All Semesters</option>
            <option value="ANY">Semester-independent</option>
            {semesters.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <select aria-label="Filter by target class" className={inputCls} value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
            <option value="ALL">All Classes</option>
            {classes.map((cl) => <option key={cl.id} value={cl.id}>{cl.code} — {cl.name}</option>)}
          </select>
          <div className="flex gap-1.5">
            <select aria-label="Filter by status" className={inputCls} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="RETIRED">Retired</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                title="Reset filters"
                onClick={() => { setSearchQ(""); setFilterAy("ALL"); setFilterCourse("ALL"); setFilterSemester("ALL"); setFilterClass("ALL"); setFilterStatus("ALL"); }}
                className={`${ghostBtn} !px-2.5`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {notice && (
        <div role="status" className="px-5 py-2.5 bg-[#E6F4EA] text-[#137333] text-xs font-medium flex items-center justify-between border-b border-[#CEEAD6]">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline text-[11px]">Dismiss</button>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="px-5 py-2.5 bg-[#FCE8E6] text-[#B3261E] text-xs flex items-center justify-between border-b border-[#FAD2CF]">
          <span>{errorMsg}</span>
          <button type="button" onClick={loadData} className="font-semibold flex items-center gap-1 underline">
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {/* Post-Commit Summary Workspace */}
      {lastCommitted && (
        <div className="m-4 sm:m-5 p-4 rounded-xl border border-[#CEEAD6] bg-[#E6F4EA] text-[#137333] text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="font-serif font-bold text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Allocation Committed — {lastCommitted.applied} Cadet(s) Assigned</span>
            </p>
            <p className="text-[#1E4620]">
              Scope: <strong>{lastCommitted.scopeLabel}</strong> &bull; Run ID:{" "}
              <span className="font-mono">{lastCommitted.runId}</span>
              {lastCommitted.unallocated > 0 ? ` · ${lastCommitted.unallocated} unallocated` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/cadets?tab=classes" className={`${ghostBtn} !h-8 !text-xs !border-[#137333]/30 !text-[#137333]`}>
              View Class Roster
            </Link>
            <button type="button" onClick={() => void loadData()} className={`${ghostBtn} !h-8 !text-xs`}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Occupancy
            </button>
          </div>
        </div>
      )}

      {/* Preview Result Panel */}
      {previewResult && (
        <AllotmentPreviewPanel
          previewResult={previewResult}
          scopeLabels={{
            year: yearMap.get(previewResult.run?.academicYearId) ?? selectedAy,
            course: (() => {
              const c = courseMap.get(previewResult.run?.courseId);
              return c ? `${c.code} — ${c.name}` : selectedCourse;
            })(),
            semester: previewResult.run?.semesterId
              ? semesterMap.get(previewResult.run.semesterId)?.label ?? previewResult.run.semesterId
              : "All semesters",
          }}
          isScopeStale={
            previewResult.run?.academicYearId !== selectedAy ||
            previewResult.run?.courseId !== selectedCourse ||
            (previewResult.run?.semesterId ?? "") !== selectedSemester
          }
          rules={rules}
          classes={classes}
          onDiscard={handleDiscardPreview}
          onRequestCommit={() => { setCommitReason(""); setCommitErr(null); setCommitOpen(true); }}
        />
      )}

      {/* Rules Table */}
      <div className="overflow-x-auto">
        {isLoading ? (
          <div className="p-5 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-10 rounded bg-[#F1E9DD] animate-pulse" />)}
          </div>
        ) : filteredRules.length === 0 ? (
          <EmptyState noun="allotment rules" filtered={hasFilters} error={errorMsg} onRetry={loadData} />
        ) : (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Rule Name</th>
                <th className="py-3 px-3">Academic Scope</th>
                <th className="py-3 px-3">Target Class</th>
                <th className="py-3 px-3 text-center">Priority</th>
                <th className="py-3 px-3 text-center">Capacity / Occupancy</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E6D8]">
              {filteredRules.map((rule, i) => {
                const cls = classMap.get(rule.targetClassId);
                const course = courseMap.get(rule.courseId);
                const sem = rule.semesterId ? semesterMap.get(rule.semesterId) : null;
                const occ = cls?._count?.allocations ?? null;
                const rem = rule.maxCapacity != null && occ != null ? Math.max(0, rule.maxCapacity - occ) : null;
                const isAuthor = user?.id === rule.createdById;

                return (
                  <tr key={rule.id} className={`hover:bg-[#F8F0E2] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#231A17]">{rule.name}</div>
                      {rule.authority && <div className="text-[11px] text-[#6B5B51]">Authority: {rule.authority}</div>}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <div className="font-medium">{course ? `${course.code} — ${course.name}` : "Unknown course"}</div>
                      <div className="text-[#6B5B51]">
                        {yearMap.get(rule.academicYearId) ?? "Unknown year"} &bull; {sem ? sem.label : "Any semester"}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {cls ? (
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] font-mono text-[11.5px] font-semibold">
                            {cls.code}
                          </span>
                          <div className="text-xs text-[#231A17] mt-0.5">{cls.name}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-[#B3261E] flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> Missing class reference
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-[#7A1526]">{rule.priority}</td>
                    <td className="py-3 px-3 text-center text-xs tabular-nums">
                      <div>Max: <strong>{rule.maxCapacity ?? "Unlimited"}</strong></div>
                      {occ !== null && (
                        <div className="text-[#6B5B51]">
                          Occupied: {occ}{rem !== null ? ` · Rem: ${rem}` : ""}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(rule.status)}`}>
                        {rule.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button type="button" className={iconBtn} title="View Details" onClick={() => setViewRule(rule)}>
                        <Eye className="w-4 h-4" />
                      </button>
                      {rule.status === "DRAFT" && (
                        <>
                          <button type="button" className={iconBtn} title="Edit Draft Rule" onClick={() => openEditModal(rule)}>
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            className={iconBtn}
                            title={isAuthor ? "Confirm Rule (two-person approval required)" : "Confirm Rule"}
                            onClick={() => { setConfirmRule(rule); setAuthority(""); setConfirmReason(""); setConfirmErr(null); }}
                          >
                            <ShieldCheck className="w-4 h-4 text-[#137333]" />
                          </button>
                          <button
                            type="button"
                            className={iconBtn}
                            title="Retire / Discard Draft"
                            onClick={() => { setRetireRule(rule); setRetireReason(""); setRetireErr(null); }}
                          >
                            <Trash2 className="w-4 h-4 text-[#B3261E]" />
                          </button>
                        </>
                      )}
                      {rule.status === "CONFIRMED" && (
                        <>
                          <button type="button" className={iconBtn} title="Create Revised Draft Copy" onClick={() => openCreateModal(rule)}>
                            <Copy className="w-4 h-4 text-[#7A1526]" />
                          </button>
                          <button type="button" className={iconBtn} title="Retire Rule" onClick={() => { setRetireRule(rule); setRetireReason(""); setRetireErr(null); }}>
                            <Trash2 className="w-4 h-4 text-[#B3261E]" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create / Edit Rule Modal */}
      {formOpen && (
        <Overlay
          wide
          title={editingRule ? `Edit Draft Rule — ${editingRule.name}` : "Create Class Allotment Rule"}
          subtitle="Priority determines execution order (lower number runs first). Rules are saved as DRAFT until confirmed."
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setFormOpen(false)}>Cancel</button>
              <button type="submit" form="rule-form" disabled={ruleBusy} className={primaryBtn}>
                {ruleBusy ? "Saving..." : editingRule ? "Save Changes" : "Save Rule"}
              </button>
            </>
          }
        >
          <form id="rule-form" onSubmit={handleSaveRule} className="space-y-3" noValidate>
            {ruleErr && <div role="alert" className="p-2.5 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{ruleErr}</div>}
            <FieldLabel label="Rule Name *">
              <input className={inputCls} value={ruleName} onChange={(e) => setRuleName(e.target.value)} maxLength={120} placeholder="e.g. Course 156 Sem I Class A" />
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
                  <option value="">Any semester (semester-independent)</option>
                  {semesters.filter((s) => !ruleAy || s.academicYearId === ruleAy).map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </FieldLabel>
              <FieldLabel label="Target Class *">
                <select className={inputCls} value={ruleClass} onChange={(e) => setRuleClass(e.target.value)}>
                  <option value="">Select target class...</option>
                  {classes
                    .filter((cl) => (!ruleCourse || cl.courseId === ruleCourse) && (!ruleSemester || !cl.semesterId || cl.semesterId === ruleSemester) && cl.active !== false)
                    .map((cl) => {
                      const cCode = courseMap.get(cl.courseId ?? "")?.code;
                      const sLabel = cl.semesterId ? semesterMap.get(cl.semesterId)?.label : null;
                      const meta = [cCode, sLabel].filter(Boolean).join(" · ");
                      return (
                        <option key={cl.id} value={cl.id}>
                          {cl.code} — {cl.name}{meta ? ` (${meta})` : ""}
                        </option>
                      );
                    })}
                </select>
              </FieldLabel>
              <FieldLabel label="Priority (1–10000) *" hint="Lower number runs first (e.g. 100 runs before 200).">
                <input type="number" min={1} max={10000} className={inputCls} value={rulePriority} onChange={(e) => setRulePriority(e.target.value)} />
              </FieldLabel>
              <FieldLabel label="Max Capacity (optional)" hint="Leave blank for unlimited capacity.">
                <input type="number" min={1} max={5000} className={inputCls} value={ruleCapacity} onChange={(e) => setRuleCapacity(e.target.value)} placeholder="Unlimited" />
              </FieldLabel>
            </div>
          </form>
        </Overlay>
      )}

      {/* View Rule Details Modal */}
      {viewRule && (
        <Overlay
          title={viewRule.name}
          subtitle={`Status: ${viewRule.status}`}
          onClose={() => setViewRule(null)}
          footer={<button type="button" className={ghostBtn} onClick={() => setViewRule(null)}>Close</button>}
        >
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div><dt className="text-[#6B5B51]">Academic Year</dt><dd className="font-semibold">{yearMap.get(viewRule.academicYearId) ?? "—"}</dd></div>
            <div><dt className="text-[#6B5B51]">Course</dt><dd className="font-semibold">{courseMap.get(viewRule.courseId)?.code ?? "—"}</dd></div>
            <div><dt className="text-[#6B5B51]">Semester</dt><dd className="font-semibold">{viewRule.semesterId ? semesterMap.get(viewRule.semesterId)?.label : "Any semester"}</dd></div>
            <div><dt className="text-[#6B5B51]">Target Class</dt><dd className="font-semibold">{formatClassLabel(viewRule.targetClassId) ?? "Missing class"}</dd></div>
            <div><dt className="text-[#6B5B51]">Priority</dt><dd className="font-mono font-bold text-[#7A1526]">{viewRule.priority}</dd></div>
            <div><dt className="text-[#6B5B51]">Max Capacity</dt><dd className="font-semibold">{viewRule.maxCapacity ?? "Unlimited"}</dd></div>
            {viewRule.authority && <div className="col-span-2"><dt className="text-[#6B5B51]">Authority</dt><dd className="font-semibold">{viewRule.authority}</dd></div>}
            {viewRule.confirmedAt && <div className="col-span-2"><dt className="text-[#6B5B51]">Confirmed At</dt><dd>{new Date(viewRule.confirmedAt).toLocaleString()}</dd></div>}
          </dl>
        </Overlay>
      )}

      {/* Confirm Rule Modal */}
      {confirmRule && (
        <Overlay
          title="Confirm Class Allotment Rule"
          subtitle="Two-person confirmation: a second authorized officer must cite the NDA instruction"
          onClose={() => setConfirmRule(null)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setConfirmRule(null)}>Cancel</button>
              <button type="submit" form="confirm-rule-form" disabled={confirmBusy} className={primaryBtn}>
                {confirmBusy ? "Confirming..." : "Confirm Rule"}
              </button>
            </>
          }
        >
          <form id="confirm-rule-form" onSubmit={handleConfirmRule} className="space-y-3" noValidate>
            {confirmErr && <div role="alert" className="p-2.5 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{confirmErr}</div>}
            <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E8DDCE] text-xs space-y-1">
              <p><strong>Rule:</strong> {confirmRule.name}</p>
              <p><strong>Target Class:</strong> {formatClassLabel(confirmRule.targetClassId) ?? confirmRule.targetClassId}</p>
              <p><strong>Scope:</strong> {yearMap.get(confirmRule.academicYearId)} &bull; {courseMap.get(confirmRule.courseId)?.code} &bull; {confirmRule.semesterId ? semesterMap.get(confirmRule.semesterId)?.label : "Any semester"}</p>
              <p><strong>Priority:</strong> {confirmRule.priority} &bull; <strong>Max Capacity:</strong> {confirmRule.maxCapacity ?? "Unlimited"}</p>
            </div>
            <FieldLabel label="NDA Authority / Directive Citation *">
              <input className={inputCls} value={authority} onChange={(e) => setAuthority(e.target.value)} maxLength={300} placeholder="e.g. Academic Branch Standing Order" />
            </FieldLabel>
            <FieldLabel label="Approval Reason *">
              <textarea rows={3} className="w-full rounded-lg border border-[#D5C6B5] p-2.5 text-[13px]" value={confirmReason} onChange={(e) => setConfirmReason(e.target.value)} maxLength={300} />
            </FieldLabel>
          </form>
        </Overlay>
      )}

      {/* Retire / Delete Rule Modal */}
      {retireRule && (
        <Overlay
          title={retireRule.status === "DRAFT" ? "Delete Draft Rule" : "Retire Confirmed Rule"}
          subtitle={
            retireRule.status === "DRAFT"
              ? "Permanently deletes this unused DRAFT rule with an audit log record"
              : "Retired rules are excluded from future allotment previews while preserving audit history"
          }
          onClose={() => setRetireRule(null)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setRetireRule(null)}>Cancel</button>
              <button type="submit" form="retire-rule-form" disabled={retireBusy} className={primaryBtn}>
                {retireBusy
                  ? retireRule.status === "DRAFT" ? "Deleting..." : "Retiring..."
                  : retireRule.status === "DRAFT" ? "Delete Draft" : "Retire Rule"}
              </button>
            </>
          }
        >
          <form id="retire-rule-form" onSubmit={handleRetireRule} className="space-y-3" noValidate>
            {retireErr && <div role="alert" className="p-2.5 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{retireErr}</div>}
            <div className="p-3 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-xs text-[#8A5300] space-y-1">
              <p><strong>Rule:</strong> {retireRule.name}</p>
              <p><strong>Target Class:</strong> {formatClassLabel(retireRule.targetClassId) ?? retireRule.targetClassId}</p>
              <p><strong>Scope:</strong> {yearMap.get(retireRule.academicYearId)} &bull; {courseMap.get(retireRule.courseId)?.code} &bull; {retireRule.semesterId ? semesterMap.get(retireRule.semesterId)?.label : "Any semester"}</p>
              <p>
                {retireRule.status === "DRAFT"
                  ? "This unused draft rule will be removed. Existing cadet allocations are unaffected."
                  : "Retiring marks this rule as RETIRED so it will not apply in future allocations. Existing cadet class allocations remain untouched."}
              </p>
            </div>
            <FieldLabel label={retireRule.status === "DRAFT" ? "Reason for Deleting *" : "Reason for Retiring *"}>
              <textarea rows={3} className="w-full rounded-lg border border-[#D5C6B5] p-2.5 text-[13px]" value={retireReason} onChange={(e) => setRetireReason(e.target.value)} maxLength={300} />
            </FieldLabel>
          </form>
        </Overlay>
      )}

      {/* Commit Preview Run Modal */}
      {commitOpen && previewResult?.run && (
        <Overlay
          title="Confirm Class Allotment Commit"
          subtitle="Creates permanent class allocation records while preserving historical assignments"
          wide
          onClose={() => setCommitOpen(false)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setCommitOpen(false)}>Cancel</button>
              <button type="submit" form="commit-allot-form" disabled={commitBusy} className={primaryBtn}>
                {commitBusy ? "Committing..." : "Confirm & Commit Allocation"}
              </button>
            </>
          }
        >
          <form id="commit-allot-form" onSubmit={handleCommitAllocation} className="space-y-4" noValidate>
            {commitErr && <div role="alert" className="p-2.5 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{commitErr}</div>}

            <div className="rounded-xl bg-[#FAF6EE] border border-[#E8DDCE] p-3.5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div><span className="text-[#7A6451] block">Academic Year</span><strong>{yearMap.get(previewResult.run.academicYearId) ?? selectedAy}</strong></div>
              <div><span className="text-[#7A6451] block">Course</span><strong>{courseMap.get(previewResult.run.courseId)?.code ?? selectedCourse}</strong></div>
              <div><span className="text-[#7A6451] block">Semester</span><strong>{previewResult.run.semesterId ? semesterMap.get(previewResult.run.semesterId)?.label ?? "—" : "All semesters"}</strong></div>
              <div><span className="text-[#7A6451] block">New Allocations</span><strong className="text-[#137333]">{previewResult.summary?.toAllocate ?? 0}</strong></div>
              <div><span className="text-[#7A6451] block">Already Placed (Unchanged)</span><strong>{previewResult.summary?.alreadyPlaced ?? 0}</strong></div>
              <div><span className="text-[#7A6451] block">Unallocated</span><strong>{previewResult.summary?.unallocated ?? 0}</strong></div>
            </div>

            {(previewResult.resolved?.perRule ?? previewResult.run?.plan?.perRule ?? []).length > 0 && (
              <div className="rounded-lg border border-[#E8DDCE] overflow-hidden text-xs">
                <div className="px-3 py-2 bg-[#FAF6EE] font-semibold text-[#50131E] border-b border-[#E8DDCE]">
                  Proposed Class Distribution
                </div>
                <ul className="divide-y divide-[#EFE5D4]">
                  {(previewResult.resolved?.perRule ?? previewResult.run?.plan?.perRule ?? []).map((pr: any) => {
                    const ruleObj = rules.find((r) => r.id === pr.ruleId);
                    const clsLabel = ruleObj ? formatClassLabel(ruleObj.targetClassId) : pr.ruleId;
                    return (
                      <li key={pr.ruleId} className="px-3 py-2 flex items-center justify-between">
                        <span>{clsLabel} <span className="text-[#7A6451]">({ruleObj?.name ?? "Rule"})</span></span>
                        <strong className="font-mono text-[#7A1526]">+{pr.assigned} cadet(s)</strong>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <p className="text-xs text-[#5C4533]">
              Committing will create permanent allocation records in the database for the{" "}
              <strong>{previewResult.summary?.toAllocate ?? 0}</strong> proposed cadet(s) above.
            </p>
            <FieldLabel label="Commit Reason (recorded in audit log) *">
              <textarea rows={3} className="w-full rounded-lg border border-[#D5C6B5] p-2.5 text-[13px]" value={commitReason} onChange={(e) => setCommitReason(e.target.value)} maxLength={300} placeholder="e.g., Semester 2 initial class allotment for Course 156" />
            </FieldLabel>
          </form>
        </Overlay>
      )}
    </section>
  );
};
