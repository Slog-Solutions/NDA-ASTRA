/**
 * Result engine foundation — pure functions, no I/O, no framework coupling.
 *
 * IMPORTANT: NO NDA grading thresholds, relative-grading distributions, CGPA
 * conversions or rounding rules are hardcoded here. Everything flows from a
 * GradingPolicy supplied by the database. Policies with status !== "CONFIRMED"
 * can compute previews but can never finalize results.
 */

export type PolicyStatus = "DRAFT" | "DEMO" | "CONFIRMED" | "RETIRED";
export type GradingMode = "ABSOLUTE" | "RELATIVE";
export type RoundingMode = "HALF_UP" | "HALF_EVEN" | "DOWN" | "UP";

export interface GradeBand {
  grade: string;
  /** inclusive lower bound on weighted percentage */
  minPercent: number;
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
  /** relative grading parameters — opaque until NDA supplies the formula */
  relative?: Record<string, unknown>;
}

export class PolicyConfigurationRequired extends Error {
  constructor(public readonly reason: string) {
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

export function round(value: number, decimals: number, mode: RoundingMode): number {
  const f = 10 ** decimals;
  const x = value * f;
  // guard float noise like 1.005*100 = 100.49999999999999
  const n = Number(x.toPrecision(12));
  let r: number;
  switch (mode) {
    case "HALF_UP": r = Math.floor(n + 0.5); break;
    case "DOWN": r = Math.floor(n); break;
    case "UP": r = Math.ceil(n); break;
    case "HALF_EVEN": {
      const fl = Math.floor(n);
      const diff = n - fl;
      r = diff > 0.5 ? fl + 1 : diff < 0.5 ? fl : fl % 2 === 0 ? fl : fl + 1;
      break;
    }
  }
  return r / f;
}

// ---------------- Marks validation ----------------
export type MarkValidation = { ok: true } | { ok: false; code: "NEGATIVE" | "EXCEEDS_MAX" | "NOT_A_NUMBER" | "PRECISION"; message: string };

export function validateMark(value: unknown, max: number, opts: { maxDecimals?: number } = {}): MarkValidation {
  if (typeof value !== "number" || !Number.isFinite(value))
    return { ok: false, code: "NOT_A_NUMBER", message: "Marks must be a number" };
  if (value < 0) return { ok: false, code: "NEGATIVE", message: "Marks cannot be negative" };
  if (value > max) return { ok: false, code: "EXCEEDS_MAX", message: `Marks cannot exceed maximum (${max})` };
  const dec = opts.maxDecimals ?? 2;
  if (Math.abs(value * 10 ** dec - Math.round(value * 10 ** dec)) > 1e-9)
    return { ok: false, code: "PRECISION", message: `At most ${dec} decimal places allowed` };
  return { ok: true };
}

// ---------------- Calculation ----------------
export interface AssessmentScore {
  assessmentId: string;
  /** null when absent / not entered */
  obtained: number | null;
  max: number;
  /** relative weight within the subject; weights are normalised */
  weightage: number;
  absent?: boolean;
}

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
}

export function weightedPercent(assessments: AssessmentScore[]): { percent: number | null; incomplete: boolean } {
  const totalW = assessments.reduce((s, a) => s + a.weightage, 0);
  if (totalW <= 0 || assessments.length === 0) return { percent: null, incomplete: true };
  let acc = 0;
  for (const a of assessments) {
    if (a.absent) { /* absent counts as zero only if policy says so — handled by caller via obtained=0 */ }
    if (a.obtained === null || a.max <= 0) return { percent: null, incomplete: true };
    acc += (a.obtained / a.max) * (a.weightage / totalW);
  }
  return { percent: acc * 100, incomplete: false };
}

export function gradeForPercent(percent: number, policy: GradingPolicy): GradeBand {
  const sorted = [...policy.bands].sort((a, b) => b.minPercent - a.minPercent);
  const band = sorted.find((b) => percent >= b.minPercent);
  if (!band) throw new PolicyConfigurationRequired(`no grade band covers ${percent}%`);
  return band;
}

export function computeSubject(input: SubjectScoreInput, policy: GradingPolicy): SubjectComputed {
  if (policy.mode === "RELATIVE")
    throw new PolicyConfigurationRequired("relative grading formula not supplied by NDA");
  const { percent, incomplete } = weightedPercent(input.assessments);
  if (percent === null)
    return { subjectId: input.subjectId, credits: input.credits, percent: null, grade: null, gradePoint: null, isPass: null, incomplete, reason: "Missing marks" };
  const p = round(percent, policy.rounding.decimals, policy.rounding.mode);
  const band = gradeForPercent(p, policy);
  return { subjectId: input.subjectId, credits: input.credits, percent: p, grade: band.grade, gradePoint: band.gradePoint, isPass: band.isPass, incomplete: false };
}

/** Credit-weighted grade-point average (SGPA for one semester, CGPA when given all semesters). */
export function gradePointAverage(subjects: SubjectComputed[], policy: GradingPolicy): number | null {
  const done = subjects.filter((s) => s.gradePoint !== null && s.credits > 0);
  if (done.length === 0 || done.length !== subjects.length) return null;
  const credits = done.reduce((s, x) => s + x.credits, 0);
  const pts = done.reduce((s, x) => s + (x.gradePoint as number) * x.credits, 0);
  return round(pts / credits, policy.rounding.decimals, policy.rounding.mode);
}

// ---------------- Result lifecycle ----------------
export const RESULT_STATES = [
  "DRAFT_MARKS", "SUBMITTED", "VALIDATED", "LOCKED", "PRELIMINARY", "UNDER_REVIEW", "MODERATED", "APPROVED", "PUBLISHED",
] as const;
export type ResultState = (typeof RESULT_STATES)[number];

/** Proposed workflow; moderation step is skippable pending NDA confirmation. */
const TRANSITIONS: Record<ResultState, ResultState[]> = {
  DRAFT_MARKS: ["SUBMITTED"],
  SUBMITTED: ["VALIDATED", "DRAFT_MARKS"],
  VALIDATED: ["LOCKED", "SUBMITTED"],
  LOCKED: ["PRELIMINARY"],
  PRELIMINARY: ["UNDER_REVIEW"],
  UNDER_REVIEW: ["MODERATED", "APPROVED", "PRELIMINARY"],
  MODERATED: ["APPROVED", "UNDER_REVIEW"],
  APPROVED: ["PUBLISHED"],
  PUBLISHED: [], // never mutated — use controlled amendment (new publication version)
};

export function canTransition(from: ResultState, to: ResultState): boolean {
  return TRANSITIONS[from].includes(to);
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
