import { hasRelativeStrategy, listRelativeStrategies, validateMark, validateRelativeEnvelope, type GradingPolicy } from "@nda/academic-domain";
import { prisma, type Tx } from "../../db.js";
import { notFound } from "../../http.js";
import { lockStateFor } from "../../policies/marks.js";
import { sha256, stableStringify } from "../../security/crypto.js";
import { formatIst } from "../../utils/time.js";
import { loadPolicy, resolveSubjectPolicies, type LoadedPolicy, type PolicyChoice } from "./policies.js";

type Db = Tx | typeof prisma;
const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));

export type Severity = "BLOCKING" | "WARNING" | "INFO";
export interface Issue {
  code: string;
  severity: Severity;
  /** true = nothing can be calculated; false = can compile as a preview but cannot be approved while BLOCKING */
  blocksCompile: boolean;
  message: string;
  subjectCode?: string;
  assessmentId?: string;
  assessmentTitle?: string;
  count?: number;
  cadets?: { cadetId: string; academyNumber: string; fullName: string }[];
  details?: unknown;
}

/**
 * Default classification. These are PROPOSALS (NDA has not confirmed which problems block what): every code can be
 * reclassified without a code change through SystemSetting `compilation.severity_overrides`
 * (e.g. {"MARKS_NOT_LOCKED":"BLOCKING"}). Problems that make calculation impossible always block compilation.
 */
export const DEFAULT_SEVERITY: Record<string, Severity> = {
  NO_ASSESSMENTS: "BLOCKING", NO_CADETS: "BLOCKING", CREDITS_MISSING: "BLOCKING", INVALID_CREDITS: "BLOCKING", POLICY_MISSING: "BLOCKING",
  POLICY_UNAVAILABLE: "BLOCKING", POLICY_CONFLICT: "BLOCKING", RELATIVE_NOT_READY: "BLOCKING", INVALID_SCORE: "BLOCKING", WEIGHTAGE_OVER_100: "BLOCKING",
  UNSUBMITTED_MARKS: "BLOCKING", MISSING_MARKS: "BLOCKING", ABSENCE_UNRESOLVED: "BLOCKING", TREATMENT_NOT_MAPPED: "BLOCKING", POLICY_NOT_CONFIRMED: "BLOCKING",
  MARKS_NOT_LOCKED: "WARNING", WEIGHTAGE_NOT_100: "WARNING", NO_FACULTY_ASSIGNMENT: "WARNING", POLICY_NOT_EFFECTIVE: "WARNING", ENROLLMENT_MISSING: "WARNING", POLICY_BAND_WARNING: "WARNING",
  DUPLICATE_EXAM_TYPE: "INFO", INACTIVE_CADETS_EXCLUDED: "INFO", EXTRA_ATTEMPTS_IGNORED: "INFO",
};
/** Codes that make a calculation impossible: they block compilation itself, not just approval. */
const COMPILE_BLOCKERS = new Set(["NO_ASSESSMENTS", "NO_CADETS", "CREDITS_MISSING", "INVALID_CREDITS", "POLICY_MISSING", "POLICY_UNAVAILABLE", "POLICY_CONFLICT", "RELATIVE_NOT_READY", "INVALID_SCORE", "WEIGHTAGE_OVER_100"]);

export interface CompilationContext {
  scope: { classGroupId: string; semesterId: string };
  cls: { id: string; code: string; courseId: string; course: { streamId: string | null } };
  sem: { id: string; label: string; academicYearId: string };
  assessments: Awaited<ReturnType<typeof loadAssessments>>;
  cadets: { id: string; academyNumber: string; fullName: string }[];
  entries: { id: string; cadetId: string; assessmentId: string; marks: number | null; isAbsent: boolean; isAtc: boolean; status: string; version: number }[];
  absences: Map<string, { id: string; kind: string; resolutionStatus: string; treatmentCode: string | null }>;
  credits: Map<string, number>;
  subjectPolicy: Map<string, PolicyChoice>;
  policies: Map<string, LoadedPolicy>;
  defaultPolicyVersionId: string | null;
  facultyAssigned: Set<string>;
  lockedAssessments: Set<string>;
  enrolled: Set<string>;
  settings: { requireLocked: boolean; severityOverrides: Record<string, Severity>; treatmentCodes: string[] };
  inactiveCadets: number;
  extraAttempts: number;
  now: Date;
}

async function loadAssessments(db: Db, classGroupId: string, semesterId: string) {
  return db.assessment.findMany({ where: { classGroupId, semesterId, status: { not: "CANCELLED" } }, include: { subject: { select: { id: true, code: true, name: true } }, examType: { select: { id: true, name: true } } }, orderBy: [{ subject: { code: "asc" } }, { title: "asc" }] });
}

/** Loads everything validation and compilation need, once, in a consistent read. */
export async function loadContext(db: Db, scope: { classGroupId: string; semesterId: string }, defaultPolicyVersionId: string | null, now = new Date()): Promise<CompilationContext> {
  const cls = await db.classGroup.findUnique({ where: { id: scope.classGroupId }, select: { id: true, code: true, courseId: true, course: { select: { streamId: true } } } });
  if (!cls) throw notFound("Class not found");
  const sem = await db.semester.findUnique({ where: { id: scope.semesterId }, select: { id: true, label: true, academicYearId: true } });
  if (!sem) throw notFound("Semester not found");
  const assessments = await loadAssessments(db, scope.classGroupId, scope.semesterId);
  const [allocs, inactive] = await Promise.all([
    db.cadetClassAllocation.findMany({ where: { classGroupId: scope.classGroupId, toDate: null, cadet: { status: "ACTIVE" } }, select: { cadet: { select: { id: true, academyNumber: true, fullName: true } } }, orderBy: { cadet: { academyNumber: "asc" } } }),
    db.cadetClassAllocation.count({ where: { classGroupId: scope.classGroupId, toDate: null, cadet: { status: { not: "ACTIVE" } } } }),
  ]);
  const cadets = allocs.map((a) => a.cadet);
  const ids = assessments.map((a) => a.id);
  const rawEntries = ids.length ? await db.marksEntry.findMany({ where: { assessmentId: { in: ids }, cadetId: { in: cadets.map((c) => c.id) } } }) : [];
  const entries = rawEntries.filter((e) => e.attempt === 1).map((e) => ({ id: e.id, cadetId: e.cadetId, assessmentId: e.assessmentId, marks: num(e.marks), isAbsent: e.isAbsent, isAtc: e.isAtc, status: e.status as string, version: e.version }));
  const absRows = entries.length ? await db.absenteeRecord.findMany({ where: { marksEntryId: { in: entries.map((e) => e.id) } }, orderBy: { createdAt: "asc" } }) : [];
  const absences = new Map(absRows.map((r) => [r.marksEntryId, { id: r.id, kind: r.kind as string, resolutionStatus: r.resolutionStatus, treatmentCode: r.treatmentCode }]));

  const subjectIds = [...new Set(assessments.map((a) => a.subjectId))];
  const cr = await db.curriculumSubject.findMany({ where: { semesterId: scope.semesterId, subjectId: { in: subjectIds }, curriculum: { status: { not: "RETIRED" }, ...(cls.course.streamId ? { streamId: cls.course.streamId } : {}) } }, include: { curriculum: { select: { status: true, version: true } } } });
  const rank = (c: (typeof cr)[number]) => (c.curriculum.status === "CONFIRMED" ? 1_000_000 : 0) + c.curriculum.version;
  const credits = new Map(cr.sort((x, y) => rank(x) - rank(y)).map((c) => [c.subjectId, Number(c.credits)]));

  const subjectPolicy = await resolveSubjectPolicies(db, subjectIds.map((sid) => ({ subjectId: sid, assessmentPolicyIds: assessments.filter((a) => a.subjectId === sid).map((a) => a.policyVersionId) })), { streamId: cls.course.streamId, semesterId: scope.semesterId }, defaultPolicyVersionId, now);
  const policies = new Map<string, LoadedPolicy>();
  for (const id of new Set([...subjectPolicy.values()].map((c) => c.policyVersionId).filter((x): x is string => !!x))) policies.set(id, await loadPolicy(db, id));

  const fa = await db.facultySubjectAssignment.findMany({ where: { classGroupId: scope.classGroupId, endedAt: null, subjectId: { in: subjectIds } }, select: { subjectId: true } });
  const locked = new Set<string>();
  for (const a of assessments) if ((await lockStateFor(a, "__none__", db, now)).locked) locked.add(a.id);
  const enrolledRows = await db.cadetAcademicEnrollment.findMany({ where: { cadetId: { in: cadets.map((c) => c.id) }, state: "ACTIVE" }, select: { cadetId: true } });

  const setting = async (k: string) => (await db.systemSetting.findUnique({ where: { key: k } }))?.value;
  const ov = (await setting("compilation.severity_overrides")) as Record<string, string> | undefined;
  const severityOverrides: Record<string, Severity> = {};
  for (const [k, v] of Object.entries(ov && typeof ov === "object" ? ov : {})) if (["BLOCKING", "WARNING", "INFO"].includes(v)) severityOverrides[k] = v as Severity;
  const tc = await setting("absentee.treatment_codes");
  return {
    scope, cls, sem, assessments, cadets, entries, absences, credits, subjectPolicy, policies, defaultPolicyVersionId,
    facultyAssigned: new Set(fa.map((f) => f.subjectId)), lockedAssessments: locked, enrolled: new Set(enrolledRows.map((e) => e.cadetId)),
    settings: { requireLocked: (await setting("compilation.require_locked_marks")) === true, severityOverrides, treatmentCodes: Array.isArray(tc) ? (tc as string[]) : [] },
    inactiveCadets: inactive, extraAttempts: rawEntries.filter((e) => e.attempt !== 1).length, now,
  };
}

/** Hash of the INPUTS to a calculation (marks, absence resolutions, assessment definitions). Changes ⇒ a compiled run is stale. */
export function inputHash(ctx: CompilationContext): string {
  return sha256(stableStringify({
    assessments: ctx.assessments.map((a) => ({ id: a.id, max: num(a.maxMarks), weightage: num(a.weightage), version: a.version, policy: a.policyVersionId })).sort((x, y) => x.id.localeCompare(y.id)),
    entries: ctx.entries.map((e) => ({ c: e.cadetId, a: e.assessmentId, m: e.marks, ab: e.isAbsent, at: e.isAtc, s: e.status === "DRAFT" ? "D" : "S", v: e.version })).sort((x, y) => (x.c + x.a).localeCompare(y.c + y.a)),
    absences: [...ctx.absences].map(([k, v]) => ({ e: k, s: v.resolutionStatus, t: v.treatmentCode })).sort((x, y) => x.e.localeCompare(y.e)),
    cadets: ctx.cadets.map((c) => c.id),
    credits: [...ctx.credits].sort(([a], [b]) => a.localeCompare(b)),
  }));
}

export interface ValidationReport {
  scope: { classGroupId: string; classCode: string; semesterId: string; semesterLabel: string };
  generatedAt: string;
  generatedAtIst: string | null;
  policy: { defaultPolicyVersionId: string | null; used: { id: string; version: number; status: string; name: string }[] };
  summary: { blocking: number; warning: number; info: number; blocksCompile: boolean; blocksApproval: boolean; cadets: number; assessments: number; subjects: number };
  canCompile: boolean;
  canApprove: boolean;
  issues: Issue[];
  /** these severities are proposals; NDA-confirmed rules should be applied via the override setting */
  classificationNote: string;
}

const cap = <T>(a: T[], n = 25) => a.slice(0, n);

export function buildReport(ctx: CompilationContext): ValidationReport {
  const issues: Issue[] = [];
  const add = (code: string, message: string, extra: Partial<Issue> = {}) => {
    const severity = ctx.settings.severityOverrides[code] ?? DEFAULT_SEVERITY[code] ?? "WARNING";
    issues.push({ code, severity, blocksCompile: COMPILE_BLOCKERS.has(code) && severity === "BLOCKING", message, ...extra });
  };
  const cadetRef = (ids: Set<string> | string[]) => { const set = new Set(ids); return cap(ctx.cadets.filter((c) => set.has(c.id))).map((c) => ({ cadetId: c.id, academyNumber: c.academyNumber, fullName: c.fullName })); };

  if (ctx.assessments.length === 0) add("NO_ASSESSMENTS", "No assessments are configured for this class and semester");
  if (ctx.cadets.length === 0) add("NO_CADETS", "No active cadets are allocated to this class");
  if (ctx.inactiveCadets) add("INACTIVE_CADETS_EXCLUDED", `${ctx.inactiveCadets} allocated cadet(s) are not ACTIVE and are excluded`, { count: ctx.inactiveCadets });
  if (ctx.extraAttempts) add("EXTRA_ATTEMPTS_IGNORED", `${ctx.extraAttempts} mark(s) belong to repeat attempts; only attempt 1 is calculated (repeat-attempt rules are pending NDA)`, { count: ctx.extraAttempts });
  const noEnroll = ctx.cadets.filter((c) => !ctx.enrolled.has(c.id));
  if (noEnroll.length) add("ENROLLMENT_MISSING", `${noEnroll.length} cadet(s) have no active academic enrollment record`, { count: noEnroll.length, cadets: cadetRef(noEnroll.map((c) => c.id)) });

  const bySubject = new Map<string, typeof ctx.assessments>();
  for (const a of ctx.assessments) bySubject.set(a.subjectId, [...(bySubject.get(a.subjectId) ?? []), a]);

  for (const [subjectId, list] of bySubject) {
    const code = list[0]!.subject.code;
    // ── credits ──
    const credits = ctx.credits.get(subjectId);
    if (credits === undefined) add("CREDITS_MISSING", `Credits are not configured for ${code} in this semester's curriculum`, { subjectCode: code });
    else if (!(credits > 0)) add("INVALID_CREDITS", `Credits for ${code} must be greater than zero`, { subjectCode: code });
    // ── weightages ──
    const total = list.reduce((s, a) => s + Number(a.weightage), 0);
    if (total > 100) add("WEIGHTAGE_OVER_100", `Weightages for ${code} total ${total}, above 100`, { subjectCode: code, details: { total } });
    else if (total !== 100) add("WEIGHTAGE_NOT_100", `Weightages for ${code} total ${total}, not 100 (whether 100 is required is pending NDA; weights are normalised)`, { subjectCode: code, details: { total } });
    const types = new Map<string, number>();
    for (const a of list) types.set(a.examTypeId, (types.get(a.examTypeId) ?? 0) + 1);
    for (const [t, n] of types) if (n > 1) add("DUPLICATE_EXAM_TYPE", `${code} has ${n} assessments of the same examination type (${list.find((a) => a.examTypeId === t)!.examType.name})`, { subjectCode: code, count: n });
    if (!ctx.facultyAssigned.has(subjectId)) add("NO_FACULTY_ASSIGNMENT", `No faculty member is currently assigned to ${code} for this class`, { subjectCode: code });
    // ── policy ──
    const choice = ctx.subjectPolicy.get(subjectId)!;
    if (choice.conflict) add("POLICY_CONFLICT", `Assessments of ${code} point to different grading policies`, { subjectCode: code, details: { policyVersionIds: choice.conflict } });
    else if (!choice.policyVersionId) add("POLICY_MISSING", `No grading policy applies to ${code} (no assessment policy, assignment or default)`, { subjectCode: code });
    else {
      const lp = ctx.policies.get(choice.policyVersionId)!;
      if (lp.row!.status === "RETIRED") add("POLICY_UNAVAILABLE", `The policy for ${code} is retired`, { subjectCode: code });
      else if (lp.row!.status !== "CONFIRMED") add("POLICY_NOT_CONFIRMED", `The policy for ${code} (${lp.policy.name} v${lp.policy.version}) is ${lp.row!.status}; results are a preview only`, { subjectCode: code, details: { status: lp.row!.status } });
      const eff = lp.row!;
      if ((eff.effectiveFrom && eff.effectiveFrom > ctx.now) || (eff.effectiveTo && eff.effectiveTo <= ctx.now)) add("POLICY_NOT_EFFECTIVE", `The policy for ${code} is not effective at ${formatIst(ctx.now)}`, { subjectCode: code });
      if (lp.policy.mode === "RELATIVE") {
        const problems = validateRelativeEnvelope(lp.policy.relative);
        if (problems.length) add("RELATIVE_NOT_READY", `Relative grading for ${code} is not configured: ${problems.join("; ")}`, { subjectCode: code, details: { problems } });
        else if ((lp.policy.relative as { comparisonGroup?: string }).comparisonGroup !== "CLASS") add("RELATIVE_NOT_READY", `Relative grading for ${code} compares across more than one class, which compilation by class cannot supply`, { subjectCode: code });
        else if (!hasRelativeStrategy(String((lp.policy.relative as { method?: string }).method))) add("RELATIVE_NOT_READY", `No implementation is registered for the relative-grading method "${String((lp.policy.relative as { method?: string }).method)}" used by ${code} (the NDA formula has not been supplied)`, { subjectCode: code, details: { registered: listRelativeStrategies() } });
      }
    }
  }

  // ── marks, per assessment ──
  const byAsm = new Map<string, typeof ctx.entries>();
  for (const e of ctx.entries) byAsm.set(e.assessmentId, [...(byAsm.get(e.assessmentId) ?? []), e]);
  for (const a of ctx.assessments) {
    const es = byAsm.get(a.id) ?? [];
    const byCadet = new Map(es.map((e) => [e.cadetId, e]));
    const missing = ctx.cadets.filter((c) => { const e = byCadet.get(c.id); return !e || (e.marks === null && !e.isAbsent && !e.isAtc); });
    if (missing.length) add("MISSING_MARKS", `${missing.length} cadet(s) have no marks for ${a.subject.code} · ${a.title}`, { subjectCode: a.subject.code, assessmentId: a.id, assessmentTitle: a.title, count: missing.length, cadets: cadetRef(missing.map((m) => m.id)) });
    const drafts = es.filter((e) => e.status === "DRAFT" && (e.marks !== null || e.isAbsent || e.isAtc));
    if (drafts.length) add("UNSUBMITTED_MARKS", `${drafts.length} entr${drafts.length > 1 ? "ies" : "y"} for ${a.subject.code} · ${a.title} are still drafts (drafts never feed a result)`, { subjectCode: a.subject.code, assessmentId: a.id, assessmentTitle: a.title, count: drafts.length, cadets: cadetRef(drafts.map((d) => d.cadetId)) });
    const bad = es.filter((e) => e.marks !== null && !validateMark(e.marks, Number(a.maxMarks)).ok);
    if (bad.length) add("INVALID_SCORE", `${bad.length} mark(s) for ${a.subject.code} · ${a.title} are outside 0–${Number(a.maxMarks)}`, { subjectCode: a.subject.code, assessmentId: a.id, assessmentTitle: a.title, count: bad.length, cadets: cadetRef(bad.map((b) => b.cadetId)) });
    // absentee / ATC
    const flagged = es.filter((e) => e.isAbsent || e.isAtc);
    const unresolved = flagged.filter((e) => e.status !== "DRAFT" && ctx.absences.get(e.id)?.resolutionStatus !== "RESOLVED");
    if (unresolved.length) add("ABSENCE_UNRESOLVED", `${unresolved.length} absent/ATC case(s) for ${a.subject.code} · ${a.title} have no recorded treatment`, { subjectCode: a.subject.code, assessmentId: a.id, assessmentTitle: a.title, count: unresolved.length, cadets: cadetRef(unresolved.map((u) => u.cadetId)) });
    const choice = ctx.subjectPolicy.get(a.subjectId);
    const pol = choice?.policyVersionId ? ctx.policies.get(choice.policyVersionId)?.policy : undefined;
    const unmapped = flagged.filter((e) => { const r = ctx.absences.get(e.id); return r?.resolutionStatus === "RESOLVED" && r.treatmentCode && !pol?.absenceTreatments?.[r.treatmentCode]; });
    if (unmapped.length) add("TREATMENT_NOT_MAPPED", `${unmapped.length} resolved absent/ATC case(s) for ${a.subject.code} use a treatment code the grading policy does not map to a calculation`, { subjectCode: a.subject.code, assessmentId: a.id, assessmentTitle: a.title, count: unmapped.length, cadets: cadetRef(unmapped.map((u) => u.cadetId)) });
    if (!ctx.lockedAssessments.has(a.id)) add("MARKS_NOT_LOCKED", `${a.subject.code} · ${a.title} is not locked; marks could still change after compilation`, { subjectCode: a.subject.code, assessmentId: a.id, assessmentTitle: a.title });
  }
  if (ctx.settings.requireLocked) for (const i of issues) if (i.code === "MARKS_NOT_LOCKED") i.severity = "BLOCKING";

  const used = [...ctx.policies.values()].map((p) => ({ id: p.row!.id, version: p.row!.version, status: p.row!.status as string, name: p.policy.name }));
  const blocking = issues.filter((i) => i.severity === "BLOCKING").length;
  const blocksCompile = issues.some((i) => i.blocksCompile);
  const order: Record<Severity, number> = { BLOCKING: 0, WARNING: 1, INFO: 2 };
  issues.sort((a, b) => order[a.severity] - order[b.severity] || a.code.localeCompare(b.code));
  return {
    scope: { classGroupId: ctx.cls.id, classCode: ctx.cls.code, semesterId: ctx.sem.id, semesterLabel: ctx.sem.label },
    generatedAt: ctx.now.toISOString(), generatedAtIst: formatIst(ctx.now),
    policy: { defaultPolicyVersionId: ctx.defaultPolicyVersionId, used },
    summary: { blocking, warning: issues.filter((i) => i.severity === "WARNING").length, info: issues.filter((i) => i.severity === "INFO").length, blocksCompile, blocksApproval: blocking > 0, cadets: ctx.cadets.length, assessments: ctx.assessments.length, subjects: bySubject.size },
    canCompile: !blocksCompile, canApprove: blocking === 0,
    issues, classificationNote: "Severities are proposed defaults; NDA-confirmed rules override them via the compilation.severity_overrides setting.",
  };
}

export const validateScope = async (db: Db, scope: { classGroupId: string; semesterId: string }, defaultPolicyVersionId: string | null) => {
  const ctx = await loadContext(db, scope, defaultPolicyVersionId);
  return { ctx, report: buildReport(ctx) };
};
export type { GradingPolicy };
