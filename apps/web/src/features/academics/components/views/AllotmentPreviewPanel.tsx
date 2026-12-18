import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Info,
  Search,
  Users,
} from "lucide-react";
import { ghostBtn, inputCls, primaryBtn } from "../../../../components/NdaUi";

export interface PreviewAssignment {
  cadetId: string;
  academyNumber: string | null;
  fullName: string | null;
  squadron?: string | null;
  stream?: string | null;
  semester?: string | null;
  currentClass: { code: string; name: string } | null;
  toClass: { id?: string; code: string; name: string } | null;
  rule: { id?: string; name: string; priority: number; status: string } | null;
}

export interface PreviewAlreadyPlaced {
  cadetId: string;
  academyNumber: string | null;
  fullName: string | null;
  currentClass: { code: string; name: string } | null;
  class: { code: string; name: string } | null;
}

export interface PreviewUnallocated {
  cadetId: string;
  academyNumber: string | null;
  fullName: string | null;
  currentClass: { code: string; name: string } | null;
  reason: string;
  explanation?: string;
}

export interface PreviewExcluded {
  cadetId: string;
  academyNumber: string | null;
  fullName: string | null;
  currentClass: { code: string; name: string } | null;
  reason: string;
  explanation?: string;
}

export interface PreviewRuleRow {
  ruleId: string;
  assigned: number;
  capacity: number | null;
  remaining: number | null;
  occupied?: number;
  rule?: { id: string; name: string; priority: number; status: string; maxCapacity: number | null } | null;
}

export interface AllotmentPreviewData {
  run: {
    id: string;
    academicYearId: string;
    courseId: string;
    semesterId: string | null;
    state: string;
    allConfirmed: boolean;
    plan?: { perRule?: PreviewRuleRow[] };
  };
  eligible: number;
  canCommit: boolean;
  notice?: string;
  summary: {
    toAllocate: number;
    alreadyPlaced: number;
    unallocated: number;
    excluded?: number;
  };
  resolved?: {
    assignments?: PreviewAssignment[];
    alreadyPlaced?: PreviewAlreadyPlaced[];
    unallocated?: PreviewUnallocated[];
    excluded?: PreviewExcluded[];
    perRule?: PreviewRuleRow[];
  };
}

interface RuleLookup {
  id: string;
  name: string;
  priority: number;
  targetClassId: string;
  maxCapacity?: number | null;
}

interface ClassLookup {
  id: string;
  code: string;
  name: string;
  _count?: { allocations?: number };
}

interface AllotmentPreviewPanelProps {
  previewResult: AllotmentPreviewData;
  scopeLabels: { year: string; course: string; semester: string; stream?: string };
  isScopeStale: boolean;
  rules: RuleLookup[];
  classes: ClassLookup[];
  onDiscard: () => void;
  onRequestCommit: () => void;
}

const REASON_LABELS: Record<string, string> = {
  SEMESTER_MISMATCH: "Semester mismatch (already enrolled/allocated in another semester)",
  COURSE_MISMATCH: "Course mismatch",
  INACTIVE: "Inactive cadet registration",
  ALREADY_ALLOCATED: "Already allocated in the selected semester",
  NO_MATCHING_RULE: "No matching confirmed rule",
  CAPACITY_FULL: "Insufficient target class capacity",
  MISSING_ENROLMENT: "Missing academic enrolment",
};

type CadetTab = "PROPOSED" | "ALREADY" | "EXCLUDED" | "UNALLOCATED";

export const AllotmentPreviewPanel: React.FC<AllotmentPreviewPanelProps> = ({
  previewResult,
  scopeLabels,
  isScopeStale,
  rules,
  classes,
  onDiscard,
  onRequestCommit,
}) => {
  const [expandedRules, setExpandedRules] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<CadetTab>("PROPOSED");
  const [searchQ, setSearchQ] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const assignments = previewResult.resolved?.assignments ?? [];
  const alreadyPlaced = previewResult.resolved?.alreadyPlaced ?? [];
  const unallocated = previewResult.resolved?.unallocated ?? [];
  const excluded = previewResult.resolved?.excluded ?? [];
  const perRule: PreviewRuleRow[] =
    previewResult.resolved?.perRule ?? previewResult.run?.plan?.perRule ?? [];

  const eligible = previewResult.eligible ?? 0;
  const toAllocate = previewResult.summary?.toAllocate ?? 0;
  const alreadyCount = previewResult.summary?.alreadyPlaced ?? alreadyPlaced.length;
  const excludedCount = previewResult.summary?.excluded ?? excluded.length;
  const unallocatedCount = previewResult.summary?.unallocated ?? unallocated.length;

  const canCommit = Boolean(previewResult.canCommit) && eligible > 0 && toAllocate > 0 && !isScopeStale;

  // Capacity utilization across finite-capacity rules
  const capacityTotals = useMemo(() => {
    let totalCap = 0;
    let totalFinal = 0;
    let hasInfinite = false;
    for (const pr of perRule) {
      const cap = pr.capacity ?? pr.rule?.maxCapacity ?? null;
      if (cap === null) {
        hasInfinite = true;
        continue;
      }
      const existing = pr.occupied ?? Math.max(0, cap - (pr.remaining ?? 0) - pr.assigned);
      totalCap += cap;
      totalFinal += existing + pr.assigned;
    }
    if (totalCap === 0) return hasInfinite ? "Unlimited" : "—";
    return `${Math.round((totalFinal / totalCap) * 100)}% (${totalFinal}/${totalCap})`;
  }, [perRule]);

  const classOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assignments) {
      if (a.toClass?.code) map.set(a.toClass.code, `${a.toClass.code} — ${a.toClass.name}`);
    }
    return Array.from(map.entries());
  }, [assignments]);

  const activeList = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const matchText = (acad: string | null, name: string | null) =>
      !q || (acad ?? "").toLowerCase().includes(q) || (name ?? "").toLowerCase().includes(q);

    if (activeTab === "PROPOSED") {
      return assignments.filter(
        (a) =>
          matchText(a.academyNumber, a.fullName) &&
          (classFilter === "ALL" || a.toClass?.code === classFilter)
      );
    }
    if (activeTab === "ALREADY") {
      return alreadyPlaced.filter((a) => matchText(a.academyNumber, a.fullName));
    }
    if (activeTab === "EXCLUDED") {
      return excluded.filter((a) => matchText(a.academyNumber, a.fullName));
    }
    return unallocated.filter((a) => matchText(a.academyNumber, a.fullName));
  }, [activeTab, assignments, alreadyPlaced, excluded, unallocated, searchQ, classFilter]);

  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedList = activeList.slice((safePage - 1) * pageSize, safePage * pageSize);

  let statusTitle = "Allocation Preview — Ready to Commit";
  let statusDesc = previewResult.notice;
  let bannerCls = "bg-[#FAF6EE] border-[#D5C6B5]";
  let titleCls = "text-[#50131E]";

  if (isScopeStale) {
    statusTitle = "Preview Stale — Scope Changed";
    statusDesc = "The selected Academic Year, Course, or Semester changed. Re-run preview before committing.";
    bannerCls = "bg-[#FCE8E6] border-[#FAD2CF]";
    titleCls = "text-[#B3261E]";
  } else if (!previewResult.canCommit) {
    statusTitle = "Preview Generated — Confirmation Required";
    statusDesc =
      previewResult.notice ||
      "At least one applicable rule is DRAFT. Confirmation by a second authorized officer is required before committing.";
    bannerCls = "bg-[#FEF7E0] border-[#FEEFC3]";
    titleCls = "text-[#8A5300]";
  } else if (eligible === 0) {
    statusTitle = "Preview Generated — No Eligible Cadets";
    statusDesc = "No eligible active cadets match this course and semester scope.";
    bannerCls = "bg-[#FEF7E0] border-[#FEEFC3]";
    titleCls = "text-[#8A5300]";
  } else if (toAllocate === 0 && unallocatedCount > 0) {
    statusTitle = "Preview Generated — Capacity Exhausted";
    statusDesc = `${unallocatedCount} cadet(s) could not be assigned because matching classes are at maximum capacity.`;
    bannerCls = "bg-[#FCE8E6] border-[#FAD2CF]";
    titleCls = "text-[#B3261E]";
  } else if (toAllocate === 0) {
    statusTitle = "Preview Generated — No New Assignments";
    statusDesc = "All eligible cadets are already placed in their target classes.";
  }

  return (
    <div className={`m-4 sm:m-5 p-4 sm:p-5 rounded-xl border space-y-4 text-xs ${bannerCls}`}>
      {/* Header + Actions */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className={`font-serif font-bold text-base flex items-center gap-2 ${titleCls}`}>
            {isScopeStale ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusTitle}</span>
          </p>
          {statusDesc && <p className="text-[#5C4533]">{statusDesc}</p>}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[#5C4533]">
            <span className="px-2 py-0.5 rounded bg-white border border-[#E8DDCE] font-semibold">
              Year: {scopeLabels.year}
            </span>
            <span className="px-2 py-0.5 rounded bg-white border border-[#E8DDCE] font-semibold">
              Course: {scopeLabels.course}
            </span>
            <span className="px-2 py-0.5 rounded bg-white border border-[#E8DDCE] font-semibold">
              Semester: {scopeLabels.semester}
            </span>
            <span className="px-2 py-0.5 rounded bg-white border border-[#E8DDCE]">
              Strategy: Priority-first (lower priority fills first)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/cadets?tab=classes" className={`${ghostBtn} !h-8 !text-xs`}>
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Manual Allotment</span>
          </Link>
          <button type="button" onClick={onDiscard} className={`${ghostBtn} !h-8 !text-xs`}>
            Discard Preview
          </button>
          <button
            type="button"
            disabled={!canCommit}
            onClick={onRequestCommit}
            className={`${primaryBtn} !h-8 !text-xs`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Commit Allocation</span>
          </button>
        </div>
      </div>

      {/* 6 Non-Overlapping KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: "Eligible Cadets", value: eligible, tone: "text-[#231A17]" },
          { label: "Proposed New", value: toAllocate, tone: "text-[#137333]" },
          { label: "Already Placed", value: alreadyCount, tone: "text-[#5C4533]" },
          { label: "Excluded", value: excludedCount, tone: "text-[#8A5300]" },
          { label: "Unallocated", value: unallocatedCount, tone: unallocatedCount > 0 ? "text-[#B3261E]" : "text-[#5C4533]" },
          { label: "Capacity Used", value: capacityTotals, tone: "text-[#50131E]" },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-lg p-3 border border-[#E8DDCE]">
            <span className="block text-[11px] text-[#7A6451] font-medium">{k.label}</span>
            <strong className={`text-base font-serif font-bold ${k.tone}`}>{k.value}</strong>
          </div>
        ))}
      </div>

      {/* Class-Wise Allocation Summary with Expandable Rosters */}
      {perRule.length > 0 && (
        <div className="bg-white rounded-xl border border-[#E8DDCE] overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FAF6EE] border-b border-[#E8DDCE] flex items-center justify-between">
            <h3 className="font-serif font-bold text-sm text-[#231A17]">
              Class-Wise Allocation Summary
            </h3>
            <span className="text-[11px] text-[#7A6451]">
              Click any class row to inspect proposed cadets
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#50131E] text-[#FAF6EE] uppercase tracking-wider text-[10.5px]">
                  <th className="py-2.5 px-3 w-8"></th>
                  <th className="py-2.5 px-3">Target Class</th>
                  <th className="py-2.5 px-3">Rule &amp; Priority</th>
                  <th className="py-2.5 px-3 text-center">Existing</th>
                  <th className="py-2.5 px-3 text-center">Proposed New</th>
                  <th className="py-2.5 px-3">Final Occupancy / Capacity</th>
                  <th className="py-2.5 px-3 text-center">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE5D4]">
                {perRule.map((pr) => {
                  const ruleObj = rules.find((r) => r.id === pr.ruleId);
                  const clsObj = ruleObj ? classes.find((c) => c.id === ruleObj.targetClassId) : undefined;
                  const cap = pr.capacity ?? pr.rule?.maxCapacity ?? ruleObj?.maxCapacity ?? null;
                  const existing =
                    pr.occupied ??
                    (cap !== null && pr.remaining !== null
                      ? Math.max(0, cap - pr.remaining - pr.assigned)
                      : clsObj?._count?.allocations ?? 0);
                  const finalOcc = existing + pr.assigned;
                  const pct = cap ? Math.min(100, Math.round((finalOcc / cap) * 100)) : 0;
                  const isOpen = !!expandedRules[pr.ruleId];
                  const ruleCadets = assignments.filter(
                    (a) =>
                      (a.rule?.id && a.rule.id === pr.ruleId) ||
                      (clsObj && a.toClass?.code === clsObj.code)
                  );

                  return (
                    <React.Fragment key={pr.ruleId}>
                      <tr
                        onClick={() => setExpandedRules((p) => ({ ...p, [pr.ruleId]: !p[pr.ruleId] }))}
                        className="hover:bg-[#FAF6EE] cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-3 text-[#7A6451]">
                          {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-bold text-[#7A1526]">
                            {clsObj?.code ?? "—"}
                          </span>
                          <span className="block text-[11px] text-[#5C4533]">{clsObj?.name ?? "Unknown class"}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-[#231A17]">{pr.rule?.name ?? ruleObj?.name ?? pr.ruleId}</span>
                          <span className="block text-[11px] text-[#7A6451]">
                            Priority {pr.rule?.priority ?? ruleObj?.priority ?? "—"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">{existing}</td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-[#137333]">
                          +{pr.assigned}
                        </td>
                        <td className="py-2.5 px-3 min-w-[160px]">
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="font-semibold text-[#231A17]">
                              {finalOcc} / {cap ?? "∞"}
                            </span>
                            {cap !== null && <span className="text-[#7A6451]">{pct}%</span>}
                          </div>
                          {cap !== null && (
                            <div className="w-full h-1.5 rounded-full bg-[#EFE5D4] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  pct >= 100 ? "bg-[#7A1526]" : "bg-[#2B5D47]"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {pr.remaining ?? "∞"}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-[#FCF9F5]">
                          <td colSpan={7} className="px-6 py-3">
                            {ruleCadets.length === 0 ? (
                              <p className="text-[11px] text-[#7A6451]">No new cadets proposed for this class.</p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                                {ruleCadets.map((c) => (
                                  <div
                                    key={c.cadetId}
                                    className="px-2.5 py-1.5 rounded bg-white border border-[#E8DDCE] flex items-center justify-between gap-2 text-[11px]"
                                  >
                                    <span className="font-medium text-[#231A17] truncate">
                                      <strong className="font-mono text-[#7A1526] mr-1.5">{c.academyNumber}</strong>
                                      {c.fullName}
                                    </span>
                                    <span className="text-[#7A6451] shrink-0">
                                      {c.currentClass?.code ?? "Unallocated"}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Individual Cadet Allocation Preview */}
      <div className="bg-white rounded-xl border border-[#E8DDCE] overflow-hidden">
        <div className="px-4 py-3 bg-[#FAF6EE] border-b border-[#E8DDCE] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "PROPOSED", label: `Proposed New (${assignments.length})` },
                { id: "ALREADY", label: `Already Placed (${alreadyPlaced.length})` },
                { id: "EXCLUDED", label: `Excluded (${excluded.length})` },
                { id: "UNALLOCATED", label: `Unallocated (${unallocated.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { setActiveTab(t.id); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === t.id
                    ? "bg-[#7A1526] text-white"
                    : "bg-white text-[#5C4533] border border-[#E8DDCE] hover:border-[#C5A059]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8C7A6B] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQ}
                onChange={(e) => { setSearchQ(e.target.value); setPage(1); }}
                placeholder="Search name or Acad. No…"
                aria-label="Search preview cadets"
                className={`${inputCls} !h-8 pl-8 w-48`}
              />
            </div>
            {activeTab === "PROPOSED" && classOptions.length > 0 && (
              <select
                aria-label="Filter by proposed class"
                value={classFilter}
                onChange={(e) => { setClassFilter(e.target.value); setPage(1); }}
                className={`${inputCls} !h-8 w-44`}
              >
                <option value="ALL">All Proposed Classes</option>
                {classOptions.map(([code, label]) => (
                  <option key={code} value={code}>{label}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {pagedList.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#7A6451] space-y-1">
            <Users className="w-6 h-6 mx-auto text-[#B8A99A]" />
            <p className="font-semibold text-[#231A17]">No cadets in this view</p>
            {activeTab === "EXCLUDED" && excluded.length === 0 && (
              <p className="text-[11px] inline-flex items-center gap-1">
                <Info className="w-3.5 h-3.5" /> No excluded cadet records were returned for this run.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF6EE] text-[#5C4533] border-b border-[#E8DDCE] text-[11px] uppercase">
                  <th className="py-2.5 px-3 w-12">#</th>
                  <th className="py-2.5 px-3">Academy No.</th>
                  <th className="py-2.5 px-3">Cadet Name</th>
                  <th className="py-2.5 px-3">Existing Class</th>
                  <th className="py-2.5 px-3">
                    {activeTab === "PROPOSED"
                      ? "Proposed Class"
                      : activeTab === "ALREADY"
                      ? "Current Class"
                      : "Reason"}
                  </th>
                  <th className="py-2.5 px-3">
                    {activeTab === "PROPOSED" ? "Matched Rule" : "Details"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE5D4]">
                {pagedList.map((item: any, idx) => {
                  const rowNum = (safePage - 1) * pageSize + idx + 1;
                  return (
                    <tr key={item.cadetId ?? rowNum} className="hover:bg-[#FAF6EE]/70">
                      <td className="py-2.5 px-3 font-mono text-[#7A6451]">{rowNum}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#7A1526]">
                        {item.academyNumber ?? "—"}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#231A17]">
                        {item.fullName ?? "—"}
                      </td>
                      <td className="py-2.5 px-3 text-[#5C4533]">
                        {item.currentClass ? `${item.currentClass.code} — ${item.currentClass.name}` : "Unallocated"}
                      </td>
                      <td className="py-2.5 px-3">
                        {activeTab === "PROPOSED" ? (
                          <span className="font-mono font-semibold text-[#137333]">
                            {item.toClass ? `${item.toClass.code} — ${item.toClass.name}` : "—"}
                          </span>
                        ) : activeTab === "ALREADY" ? (
                          <span>{item.class ? `${item.class.code} — ${item.class.name}` : "—"}</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-medium">
                            {REASON_LABELS[item.reason] ?? item.reason}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[#5C4533]">
                        {activeTab === "PROPOSED"
                          ? item.rule
                            ? `${item.rule.name} (Priority ${item.rule.priority})`
                            : "—"
                          : item.explanation ?? (activeTab === "ALREADY" ? "Already in target class" : "—")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-4 py-2.5 bg-[#FAF6EE] border-t border-[#E8DDCE] flex items-center justify-between text-xs text-[#5C4533]">
            <span>
              Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> ({activeList.length} records)
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`${ghostBtn} !h-7 !px-2.5 !text-xs`}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className={`${ghostBtn} !h-7 !px-2.5 !text-xs`}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
