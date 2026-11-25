/**
 * Result engine — pure functions, no I/O, no framework coupling.
 *
 * All arithmetic uses exact decimals (decimal.js), never binary floats, so weighted
 * percentages, grade points and rounding are deterministic and independently testable.
 *
 * IMPORTANT: NO NDA grading thresholds, relative-grading distributions, CGPA conversions,
 * absentee/ATC treatment or rounding rules are hardcoded here. Everything flows from a
 * GradingPolicy supplied by the database. Policies with status !== "CONFIRMED" can compute
 * previews but can never finalize results.
 */
import Decimal from "decimal.js";

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export type PolicyStatus = "DRAFT" | "DEMO" | "CONFIRMED" | "RETIRED";
export type GradingMode = "ABSOLUTE" | "RELATIVE";
export type RoundingMode = "HALF_UP" | "HALF_EVEN" | "DOWN" | "UP";

export interface GradeBand {
  grade: string;
  /** inclusive lower bound on the weighted percentage */
  minPercent: number;
  /** optional documented upper bound; when present it is validated for overlap / gaps */
  maxPercent?: number | null;
  gradePoint: number;
  isPass: boolean;
}

export interface GradingPolicy {
  id: string;
  version: number;
  name: string;
  status: PolicyStatus;
  mode: GradingMode;
  bands: GradeBand[];
  /** decimal places for percentage and SGPA/CGPA output */
  rounding: { decimals: number; mode: RoundingMode };
  /** relative-grading parameters — opaque until NDA supplies the formula */
  relative?: Record<string, unknown> | null;
  /** how an absence treatment code is turned into a calculation action (NDA-supplied) */
  absenceTreatments?: Record<string, AbsenceTreatment> | null;
}

/** Structured "this needs an NDA-approved configuration" error. `code` + `details` are API-safe. */
export class PolicyConfigurationRequired extends Error {
  constructor(public readonly reason: string, public readonly code = "POLICY_CONFIGURATION_REQUIRED", public readonly details?: unknown) {
    super(`Policy Configuration Required: ${reason}`);
    this.name = "PolicyConfigurationRequired";
  }
}

export function assertFinalizable(policy: GradingPolicy): void {
  if (policy.status !== "CONFIRMED")
    throw new PolicyConfigurationRequired(
      `policy "${policy.name}" v${policy.version} has status ${policy.status}; only CONFIRMED policies may finalize results`,
    );
  if (policy.bands.length === 0) throw new PolicyConfigurationRequired("policy has no grade bands");
}

// ───────────────────────── Exact decimal helpers ─────────────────────────
const D = (v: Decimal.Value) => new Decimal(typeof v === "number" ? String(v) : v); // via string: 1.005 stays 1.005
const ROUNDING: Record<RoundingMode, Decimal.Rounding> = {
  HALF_UP: Decimal.ROUND_HALF_UP, HALF_EVEN: Decimal.ROUND_HALF_EVEN, DOWN: Decimal.ROUND_DOWN, UP: Decimal.ROUND_UP,
};

export function round(value: Decimal.Value, decimals: number, mode: RoundingMode): number {
  return D(value).toDecimalPlaces(decimals, ROUNDING[mode]).toNumber();
}

// ───────────────────────── Marks validation ─────────────────────────
export type MarkValidation = { ok: true } | { ok: false; code: "NEGATIVE" | "EXCEEDS_MAX" | "NOT_A_NUMBER" | "PRECISION"; message: string };

export function validateMark(value: unknown, max: number, opts: { maxDecimals?: number } = {}): MarkValidation {
  if (typeof value !== "number" || !Number.isFinite(value))
    return { ok: false, code: "NOT_A_NUMBER", message: "Marks must be a number" };
  if (value < 0) return { ok: false, code: "NEGATIVE", message: "Marks cannot be negative" };
  if (value > max) return { ok: false, code: "EXCEEDS_MAX", message: `Marks cannot exceed maximum (${max})` };
  const dec = opts.maxDecimals ?? 2;
  if (D(value).decimalPlaces() > dec) return { ok: false, code: "PRECISION", message: `At most ${dec} decimal places allowed` };
  return { ok: true };
}

// ───────────────────────── Grade band validation ─────────────────────────
export interface BandProblem { code: string; message: string; grade?: string }

/**
 * Structural validation only — never judges NDA policy. Overlap/gap checks apply when `maxPercent` is supplied;
 * a gap is a hole wider than the policy's rounding step (a percentage that no band would catch).
 */
export function validateBands(bands: GradeBand[], decimals = 2): { errors: BandProblem[]; warnings: BandProblem[] } {
  const errors: BandProblem[] = [], warnings: BandProblem[] = [];
  if (bands.length === 0) return { errors: [{ code: "EMPTY", message: "At least one grade band is required" }], warnings };
  const grades = new Set<string>(), mins = new Set<string>();
  for (const b of bands) {
    if (grades.has(b.grade)) errors.push({ code: "DUPLICATE_GRADE", message: `Grade ${b.grade} appears more than once`, grade: b.grade });
    grades.add(b.grade);
    const key = D(b.minPercent).toString();
    if (mins.has(key)) errors.push({ code: "OVERLAP", message: `Two bands start at ${key}%`, grade: b.grade });
    mins.add(key);
    if (b.minPercent < 0 || b.minPercent > 100) errors.push({ code: "MIN_OUT_OF_RANGE", message: `${b.grade}: minimum must be within 0–100`, grade: b.grade });
    if (b.maxPercent !== undefined && b.maxPercent !== null) {
      if (b.maxPercent > 100 || b.maxPercent < b.minPercent) errors.push({ code: "MAX_INVALID", message: `${b.grade}: maximum must be between its minimum and 100`, grade: b.grade });
    }
  }
  const sorted = [...bands].sort((a, b) => a.minPercent - b.minPercent);
  if (!sorted.some((b) => b.minPercent === 0)) errors.push({ code: "NO_ZERO_BAND", message: "A band starting at 0% is required so every percentage maps to a grade" });
  const step = D(1).div(D(10).pow(decimals));
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i]!, next = sorted[i + 1];
    if (cur.maxPercent !== undefined && cur.maxPercent !== null) {
      if (next && D(cur.maxPercent).gte(next.minPercent)) errors.push({ code: "OVERLAP", message: `${cur.grade} (to ${cur.maxPercent}) overlaps ${next.grade} (from ${next.minPercent})`, grade: cur.grade });
      if (next && D(next.minPercent).minus(cur.maxPercent).gt(step)) errors.push({ code: "GAP", message: `Percentages between ${cur.maxPercent} and ${next.minPercent} would have no grade`, grade: cur.grade });
      if (!next && D(cur.maxPercent).lt(100)) errors.push({ code: "GAP", message: `Top band ${cur.grade} stops at ${cur.maxPercent}%; percentages up to 100 would have no grade`, grade: cur.grade });
    }
    if (next && next.gradePoint < cur.gradePoint) warnings.push({ code: "NON_MONOTONIC_POINTS", message: `${next.grade} (higher marks) has fewer grade points than ${cur.grade}`, grade: next.grade });
  }
  return { errors, warnings };
}

// ───────────────────────── Assessment calculation ─────────────────────────
export type AbsenceTreatment = { action: "AWARD_PERCENT"; percent: number } | { action: "EXCLUDE" };

export interface AssessmentScore {
  assessmentId: string;
  /** null when not entered */
  obtained: number | null;
  max: number;
  /** relative weight within the subject; weights are normalised */
  weightage: number;
  /** set when the cadet was absent / ATC for this assessment */
  absence?: "ABSENT" | "ATC" | null;
  /** NDA-configured treatment for that absence; without one the subject stays incomplete (never silently zero) */
  treatment?: AbsenceTreatment | null;
}

export interface AssessmentExplanation {
  assessmentId: string; max: number; weightage: number; obtained: number | null; absence: string | null;
  treatment: string | null; counted: boolean; contributionPercent: string | null;
}

/** AssessmentCalculationService — weighted percentage of one subject from its assessments. */
export const AssessmentCalculationService = {
  weightedPercent(assessments: AssessmentScore[]): { percent: Decimal | null; incomplete: boolean; reason?: string; explanation: AssessmentExplanation[] } {
    const explanation: AssessmentExplanation[] = [];
    if (assessments.length === 0) return { percent: null, incomplete: true, reason: "No assessments configured", explanation };
    const active: { a: AssessmentScore; value: Decimal }[] = [];
    let unresolved: string | undefined;
    for (const a of assessments) {
      const base = { assessmentId: a.assessmentId, max: a.max, weightage: a.weightage, obtained: a.obtained, absence: a.absence ?? null };
      if (a.max <= 0 || a.weightage <= 0) { unresolved = "Invalid assessment configuration"; explanation.push({ ...base, treatment: null, counted: false, contributionPercent: null }); continue; }
      if (a.absence) {
        if (!a.treatment) { unresolved = `${a.absence} treatment not configured/resolved`; explanation.push({ ...base, treatment: null, counted: false, contributionPercent: null }); continue; }
        if (a.treatment.action === "EXCLUDE") { explanation.push({ ...base, treatment: "EXCLUDE", counted: false, contributionPercent: null }); continue; }
        active.push({ a, value: D(a.max).times(a.treatment.percent).div(100) });
        explanation.push({ ...base, treatment: `AWARD_PERCENT:${a.treatment.percent}`, counted: true, contributionPercent: null });
        continue;
      }
      if (a.obtained === null) { unresolved = "Missing marks"; explanation.push({ ...base, treatment: null, counted: false, contributionPercent: null }); continue; }
      active.push({ a, value: D(a.obtained) });
      explanation.push({ ...base, treatment: null, counted: true, contributionPercent: null });
    }
    if (unresolved) return { percent: null, incomplete: true, reason: unresolved, explanation };
    if (active.length === 0) return { percent: null, incomplete: true, reason: "Every assessment was excluded", explanation };
    // exact weighted sum, weights normalised over the counted assessments
    const totalW = active.reduce((s, x) => s.plus(x.a.weightage), D(0));
    let acc = D(0);
    for (const x of active) {
      const part = x.value.div(x.a.max).times(D(x.a.weightage).div(totalW)).times(100);
      acc = acc.plus(part);
      const e = explanation.find((y) => y.assessmentId === x.a.assessmentId)!;
      e.contributionPercent = part.toDecimalPlaces(6).toString();
    }
    return { percent: acc, incomplete: false, explanation };
  },
};

// ───────────────────────── Grading policy (pure part) ─────────────────────────
export const GradingPolicyService = {
  gradeForPercent(percent: Decimal.Value, policy: GradingPolicy): GradeBand {
    const p = D(percent);
    const sorted = [...policy.bands].sort((a, b) => b.minPercent - a.minPercent);
    const band = sorted.find((b) => p.gte(b.minPercent));
    if (!band) throw new PolicyConfigurationRequired(`no grade band covers ${p.toString()}%`, "NO_BAND_FOR_PERCENT");
    return band;
  },
  validateBands,
  assertFinalizable,
};
export const gradeForPercent = (percent: number, policy: GradingPolicy) => GradingPolicyService.gradeForPercent(percent, policy);

// ───────────────────────── Relative grading architecture ─────────────────────────
/**
 * The approved NDA relative-grading formula is not known, so NO strategy ships with the engine.
 * A strategy is a plug-in implementing this interface and registered by name; a policy selects one through
 * `relative.method`. Without a registered, validated strategy the engine returns a structured
 * configuration-required error and manufactures no grades.
 */
export interface RelativePopulationEntry { key: string; percent: number }
export interface RelativeAssignment { grade: string; gradePoint: number; isPass: boolean }
export interface RelativeGradingStrategy {
  method: string;
  /** strategy-specific validation of `policy.relative` (return a list of problems) */
  validateConfig(config: Record<string, unknown>): string[];
  assign(population: RelativePopulationEntry[], config: Record<string, unknown>, policy: GradingPolicy): Map<string, RelativeAssignment>;
}
const strategies = new Map<string, RelativeGradingStrategy>();
export const registerRelativeStrategy = (s: RelativeGradingStrategy) => { strategies.set(s.method, s); };
export const clearRelativeStrategies = () => strategies.clear();
export const hasRelativeStrategy = (method: string) => strategies.has(method);
export const listRelativeStrategies = () => [...strategies.keys()];
export const COMPARISON_GROUPS = ["CLASS", "COURSE", "SUBJECT_ALL_CLASSES"] as const;

/** Generic envelope every relative policy must satisfy, independent of the (unknown) formula. */
export function validateRelativeEnvelope(config: Record<string, unknown> | null | undefined): string[] {
  const p: string[] = [];
  if (!config || typeof config !== "object") return ["relative configuration is missing"];
  if (typeof config.method !== "string" || !config.method) p.push("`method` (name of the approved relative-grading method) is required");
  if (!COMPARISON_GROUPS.includes(config.comparisonGroup as never)) p.push(`\`comparisonGroup\` must be one of ${COMPARISON_GROUPS.join(", ")}`);
  if (!Number.isInteger(config.minPopulation) || (config.minPopulation as number) < 1) p.push("`minPopulation` must be an integer ≥ 1");
  return p;
}

export function gradeRelative(population: RelativePopulationEntry[], policy: GradingPolicy): Map<string, RelativeAssignment> {
  const envelope = validateRelativeEnvelope(policy.relative);
  if (envelope.length) throw new PolicyConfigurationRequired("relative grading configuration is incomplete", "RELATIVE_CONFIG_INVALID", { problems: envelope });
  const cfg = policy.relative as Record<string, unknown>;
  const strat = strategies.get(cfg.method as string);
  if (!strat) throw new PolicyConfigurationRequired(`no implementation is registered for the relative-grading method "${String(cfg.method)}" (NDA formula not yet supplied)`, "RELATIVE_STRATEGY_NOT_IMPLEMENTED", { method: cfg.method, registered: [...strategies.keys()] });
  const bad = strat.validateConfig(cfg);
  if (bad.length) throw new PolicyConfigurationRequired("relative grading configuration is invalid for the selected method", "RELATIVE_CONFIG_INVALID", { problems: bad });
  if (population.length < (cfg.minPopulation as number))
    throw new PolicyConfigurationRequired(`comparison group has ${population.length} cadets; the policy requires at least ${String(cfg.minPopulation)}`, "RELATIVE_POPULATION_TOO_SMALL", { population: population.length, required: cfg.minPopulation });
  return strat.assign(population, cfg, policy);
}

// ───────────────────────── Subject results ─────────────────────────
export interface SubjectScoreInput { subjectId: string; credits: number; assessments: AssessmentScore[] }

export interface SubjectComputed {
  subjectId: string;
  credits: number;
  percent: number | null;
  grade: string | null;
  gradePoint: number | null;
  isPass: boolean | null;
  incomplete: boolean;
  reason?: string;
  /** exact inputs + outcome, so any result can be explained later */
  explanation?: { assessments: AssessmentExplanation[]; weightedPercentExact: string | null; roundedPercent: number | null; band: string | null; mode: GradingMode };
}

const incompleteRow = (input: SubjectScoreInput, reason: string, explanation: AssessmentExplanation[], mode: GradingMode): SubjectComputed => ({
  subjectId: input.subjectId, credits: input.credits, percent: null, grade: null, gradePoint: null, isPass: null, incomplete: true, reason,
  explanation: { assessments: explanation, weightedPercentExact: null, roundedPercent: null, band: null, mode },
});

/** SubjectResultService — turns assessment scores into subject results under a policy. */
export const SubjectResultService = {
  /** Absolute mode, one cadet. */
  computeAbsolute(input: SubjectScoreInput, policy: GradingPolicy): SubjectComputed {
    if (policy.mode === "RELATIVE") throw new PolicyConfigurationRequired("relative grading requires the whole comparison group; use computePopulation", "RELATIVE_NEEDS_POPULATION");
    const r = AssessmentCalculationService.weightedPercent(input.assessments);
    if (r.percent === null) return incompleteRow(input, r.reason ?? "Incomplete", r.explanation, policy.mode);
    const p = round(r.percent, policy.rounding.decimals, policy.rounding.mode);
    const band = GradingPolicyService.gradeForPercent(p, policy);
    return {
      subjectId: input.subjectId, credits: input.credits, percent: p, grade: band.grade, gradePoint: band.gradePoint, isPass: band.isPass, incomplete: false,
      explanation: { assessments: r.explanation, weightedPercentExact: r.percent.toString(), roundedPercent: p, band: band.grade, mode: "ABSOLUTE" },
    };
  },

  /** Any mode, a whole comparison group (needed by relative grading). Keys are caller-chosen ids (e.g. cadet ids). */
  computePopulation(inputs: Map<string, SubjectScoreInput>, policy: GradingPolicy): Map<string, SubjectComputed> {
    const out = new Map<string, SubjectComputed>();
    if (policy.mode === "ABSOLUTE") {
      for (const [k, v] of inputs) out.set(k, SubjectResultService.computeAbsolute(v, policy));
      return out;
    }
    const pct = new Map<string, { percent: number; exact: Decimal; expl: AssessmentExplanation[] }>();
    for (const [k, v] of inputs) {
      const r = AssessmentCalculationService.weightedPercent(v.assessments);
      if (r.percent === null) out.set(k, incompleteRow(v, r.reason ?? "Incomplete", r.explanation, "RELATIVE"));
      else pct.set(k, { percent: round(r.percent, policy.rounding.decimals, policy.rounding.mode), exact: r.percent, expl: r.explanation });
    }
    const assigned = gradeRelative([...pct].map(([key, x]) => ({ key, percent: x.percent })), policy); // throws a structured error if not configured
    for (const [k, x] of pct) {
      const a = assigned.get(k);
      const v = inputs.get(k)!;
      if (!a) { out.set(k, incompleteRow(v, "Relative strategy returned no grade", x.expl, "RELATIVE")); continue; }
      out.set(k, { subjectId: v.subjectId, credits: v.credits, percent: x.percent, grade: a.grade, gradePoint: a.gradePoint, isPass: a.isPass, incomplete: false, explanation: { assessments: x.expl, weightedPercentExact: x.exact.toString(), roundedPercent: x.percent, band: a.grade, mode: "RELATIVE" } });
    }
    return out;
  },
};

/** Backwards-compatible single-cadet entry point (absolute policies). */
export function computeSubject(input: SubjectScoreInput, policy: GradingPolicy): SubjectComputed {
  if (policy.mode === "RELATIVE") throw new PolicyConfigurationRequired("relative grading formula not supplied by NDA", "RELATIVE_NEEDS_POPULATION");
  return SubjectResultService.computeAbsolute(input, policy);
}

/** Back-compat helper returning a number. */
export function weightedPercent(assessments: AssessmentScore[]): { percent: number | null; incomplete: boolean } {
  const r = AssessmentCalculationService.weightedPercent(assessments);
  return { percent: r.percent === null ? null : r.percent.toNumber(), incomplete: r.incomplete };
}

// ───────────────────────── Semester & cumulative ─────────────────────────
function creditWeightedAverage(subjects: SubjectComputed[], policy: GradingPolicy): number | null {
  if (subjects.length === 0 || subjects.some((s) => s.gradePoint === null || s.credits <= 0)) return null;
  const credits = subjects.reduce((s, x) => s.plus(x.credits), D(0));
  const pts = subjects.reduce((s, x) => s.plus(D(x.gradePoint as number).times(x.credits)), D(0));
  return round(pts.div(credits), policy.rounding.decimals, policy.rounding.mode);
}
/** SemesterResultService — credit-weighted grade-point average for one semester (SGPA-like). */
export const SemesterResultService = { gradePointAverage: creditWeightedAverage };
/** CumulativeResultService — the same average over every semester supplied (CGPA-like). Repeat/backlog rules are NDA-pending: callers decide what to pass. */
export const CumulativeResultService = { gradePointAverage: creditWeightedAverage };
export const gradePointAverage = creditWeightedAverage;

// ───────────────────────── Result lifecycle ─────────────────────────
export const RESULT_STATES = [
  "PENDING", "VALIDATING", "VALIDATION_FAILED", "COMPILING", "COMPILED", "UNDER_REVIEW", "MODERATION_PENDING", "APPROVED", "PUBLISHED", "SUPERSEDED", "FAILED",
] as const;
export type ResultState = (typeof RESULT_STATES)[number];

/** Proposed workflow (NDA to confirm). The single source of truth for legal transitions. */
export const TRANSITIONS: Record<ResultState, ResultState[]> = {
  PENDING: ["VALIDATING", "FAILED"],
  VALIDATING: ["VALIDATION_FAILED", "COMPILING", "FAILED"],
  VALIDATION_FAILED: [],
  COMPILING: ["COMPILED", "FAILED"],
  COMPILED: ["UNDER_REVIEW", "SUPERSEDED"],
  UNDER_REVIEW: ["MODERATION_PENDING", "APPROVED", "COMPILED", "SUPERSEDED"],
  MODERATION_PENDING: ["UNDER_REVIEW", "COMPILED"],
  APPROVED: ["PUBLISHED", "UNDER_REVIEW", "SUPERSEDED"],
  PUBLISHED: ["SUPERSEDED"], // published data is never edited; only replaced by a newer version
  SUPERSEDED: [],
  FAILED: [],
};
export const TERMINAL_STATES: ResultState[] = ["VALIDATION_FAILED", "SUPERSEDED", "FAILED"];
/** States in which a run is still "live" for its scope (blocks an uncontrolled second run). */
export const ACTIVE_STATES: ResultState[] = ["PENDING", "VALIDATING", "COMPILING", "COMPILED", "UNDER_REVIEW", "MODERATION_PENDING", "APPROVED"];

export function canTransition(from: ResultState, to: ResultState): boolean {
  return (TRANSITIONS[from] ?? []).includes(to);
}
export class IllegalTransition extends Error {
  constructor(public from: string, public to: string) { super(`Illegal result transition ${from} → ${to}`); }
}
/** Central transition validator. */
export function assertTransition(from: ResultState, to: ResultState): void {
  if (!canTransition(from, to)) throw new IllegalTransition(from, to);
}

/** Fictional, clearly-labelled policy for development/tests ONLY. Not NDA data. */
export const DEMO_POLICY: GradingPolicy = {
  id: "demo-policy",
  version: 1,
  name: "FICTIONAL DEMO POLICY — NOT AN NDA POLICY",
  status: "DEMO",
  mode: "ABSOLUTE",
  rounding: { decimals: 2, mode: "HALF_UP" },
  bands: [
    { grade: "A", minPercent: 80, gradePoint: 4, isPass: true },
    { grade: "B", minPercent: 65, gradePoint: 3, isPass: true },
    { grade: "C", minPercent: 50, gradePoint: 2, isPass: true },
    { grade: "D", minPercent: 40, gradePoint: 1, isPass: true },
    { grade: "F", minPercent: 0, gradePoint: 0, isPass: false },
  ],
};
