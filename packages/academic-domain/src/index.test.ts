import { afterEach, describe, expect, it } from "vitest";
import {
  AssessmentCalculationService, CumulativeResultService, DEMO_POLICY, GradingPolicyService, IllegalTransition, PolicyConfigurationRequired,
  RESULT_STATES, SemesterResultService, SubjectResultService, TRANSITIONS, assertFinalizable, assertTransition, canTransition, clearRelativeStrategies,
  computeSubject, gradePointAverage, gradeRelative, registerRelativeStrategy, round, validateBands, validateMark, validateRelativeEnvelope,
  type GradingPolicy, type SubjectScoreInput,
} from "./index";

const one = (id: string, obtained: number | null, max = 100, weightage = 1, extra: object = {}) => ({ assessmentId: id, obtained, max, weightage, ...extra });

describe("exact decimal rounding (no binary-float drift)", () => {
  it("HALF_UP on classic float traps", () => {
    expect(round(1.005, 2, "HALF_UP")).toBe(1.01);
    expect(round(2.675, 2, "HALF_UP")).toBe(2.68);
    expect(round(1.255, 2, "HALF_UP")).toBe(1.26);
    expect(round(0.285, 2, "HALF_UP")).toBe(0.29);
  });
  it("HALF_EVEN, DOWN, UP", () => {
    expect(round(0.125, 2, "HALF_EVEN")).toBe(0.12);
    expect(round(0.135, 2, "HALF_EVEN")).toBe(0.14);
    expect(round(2.999, 2, "DOWN")).toBe(2.99);
    expect(round(2.001, 2, "UP")).toBe(2.01);
  });
  it("is deterministic: same inputs, same output, every time", () => {
    const run = () => computeSubject({ subjectId: "s", credits: 3, assessments: [one("a", 33.33, 100, 33), one("b", 66.67, 100, 67)] }, DEMO_POLICY).percent;
    expect(new Set(Array.from({ length: 50 }, run)).size).toBe(1);
  });
  it("0.1 + 0.2 style sums are exact in weighted percentages", () => {
    // 10/100*30% + 20/100*70% = 17 exactly
    const r = AssessmentCalculationService.weightedPercent([one("a", 10, 100, 30), one("b", 20, 100, 70)]);
    expect(r.percent!.toString()).toBe("17");
  });
});

describe("marks validation", () => {
  it("rejects negative, over-max, NaN, excess precision", () => {
    expect(validateMark(-1, 50).ok).toBe(false);
    expect(validateMark(51, 50).ok).toBe(false);
    expect(validateMark(Number.NaN, 50).ok).toBe(false);
    expect(validateMark(10.123, 50).ok).toBe(false);
    expect(validateMark(0.1 + 0.2, 50).ok).toBe(false); // 0.30000000000000004 has more than 2 dp
  });
  it("accepts boundary values", () => {
    for (const v of [0, 50, 12.5, 12.55]) expect(validateMark(v, 50).ok).toBe(true);
  });
});

describe("assessment & subject computation (demo policy)", () => {
  it("computes weighted percent and grade", () => {
    const r = computeSubject({ subjectId: "s1", credits: 3, assessments: [one("a", 40, 50, 30), one("b", 70, 100, 70)] }, DEMO_POLICY);
    expect(r.percent).toBe(73);
    expect(r.grade).toBe("B");
    expect(r.isPass).toBe(true);
    expect(r.explanation?.weightedPercentExact).toBe("73");
    expect(r.explanation?.assessments.map((a) => a.counted)).toEqual([true, true]);
  });
  it("marks incomplete when any mark is missing", () => {
    const r = computeSubject({ subjectId: "s", credits: 2, assessments: [one("a", null, 50)] }, DEMO_POLICY);
    expect(r.incomplete).toBe(true);
    expect(r.grade).toBeNull();
    expect(r.reason).toBe("Missing marks");
  });
  it("normalises weights that do not sum to 100", () => {
    const r = AssessmentCalculationService.weightedPercent([one("a", 50, 100, 1), one("b", 100, 100, 1)]);
    expect(r.percent!.toString()).toBe("75");
  });
  it("rejects zero/negative max or weight as invalid configuration", () => {
    expect(AssessmentCalculationService.weightedPercent([one("a", 5, 0, 1)]).incomplete).toBe(true);
    expect(AssessmentCalculationService.weightedPercent([one("a", 5, 10, 0)]).reason).toBe("Invalid assessment configuration");
  });
  it("band boundaries are inclusive on the lower bound", () => {
    expect(computeSubject({ subjectId: "s", credits: 1, assessments: [one("a", 80)] }, DEMO_POLICY).grade).toBe("A");
    expect(computeSubject({ subjectId: "s", credits: 1, assessments: [one("a", 79.99)] }, DEMO_POLICY).grade).toBe("B");
  });
});

describe("absence / ATC handling — never silently zero", () => {
  it("absence without a configured treatment leaves the subject incomplete", () => {
    const r = computeSubject({ subjectId: "s", credits: 1, assessments: [one("a", null, 100, 50, { absence: "ABSENT" }), one("b", 90, 100, 50)] }, DEMO_POLICY);
    expect(r.incomplete).toBe(true);
    expect(r.reason).toMatch(/ABSENT treatment not configured/);
    expect(r.percent).toBeNull();
  });
  it("a configured EXCLUDE treatment renormalises the remaining weights", () => {
    const r = computeSubject({ subjectId: "s", credits: 1, assessments: [one("a", null, 100, 50, { absence: "ATC", treatment: { action: "EXCLUDE" } }), one("b", 90, 100, 50)] }, DEMO_POLICY);
    expect(r.percent).toBe(90);
    expect(r.explanation?.assessments[0]).toMatchObject({ counted: false, treatment: "EXCLUDE" });
  });
  it("a configured AWARD_PERCENT treatment is applied exactly", () => {
    const r = computeSubject({ subjectId: "s", credits: 1, assessments: [one("a", null, 50, 50, { absence: "ABSENT", treatment: { action: "AWARD_PERCENT", percent: 40 } }), one("b", 100, 100, 50)] }, DEMO_POLICY);
    expect(r.percent).toBe(70); // (20/50)*50% + 100%*50%
  });
  it("excluding every assessment is incomplete, not zero", () => {
    expect(computeSubject({ subjectId: "s", credits: 1, assessments: [one("a", null, 100, 100, { absence: "ABSENT", treatment: { action: "EXCLUDE" } })] }, DEMO_POLICY).incomplete).toBe(true);
  });
});

describe("grade band validation", () => {
  const b = (grade: string, minPercent: number, extra: object = {}) => ({ grade, minPercent, gradePoint: 0, isPass: true, ...extra });
  it("accepts a clean threshold policy", () => expect(validateBands(DEMO_POLICY.bands).errors).toEqual([]));
  it("rejects duplicate grade, duplicate minimum and missing zero band", () => {
    expect(validateBands([b("A", 50), b("A", 0)]).errors.map((e) => e.code)).toContain("DUPLICATE_GRADE");
    expect(validateBands([b("A", 50), b("B", 50), b("C", 0)]).errors.map((e) => e.code)).toContain("OVERLAP");
    expect(validateBands([b("A", 50), b("B", 10)]).errors.map((e) => e.code)).toContain("NO_ZERO_BAND");
  });
  it("rejects overlapping and gapped explicit ranges", () => {
    expect(validateBands([b("F", 0, { maxPercent: 50 }), b("P", 50, { maxPercent: 100 })]).errors.map((e) => e.code)).toContain("OVERLAP");
    expect(validateBands([b("F", 0, { maxPercent: 39 }), b("P", 40, { maxPercent: 100 })]).errors.map((e) => e.code)).toContain("GAP"); // 39.5 would fall through at 2 dp
    expect(validateBands([b("F", 0, { maxPercent: 39.99 }), b("P", 40, { maxPercent: 100 })]).errors).toEqual([]);
    expect(validateBands([b("F", 0, { maxPercent: 39.99 }), b("P", 40, { maxPercent: 95 })]).errors.map((e) => e.code)).toContain("GAP"); // top stops short of 100
  });
  it("rejects out-of-range values; warns on non-monotonic points", () => {
    expect(validateBands([b("X", 120), b("F", 0)]).errors.map((e) => e.code)).toContain("MIN_OUT_OF_RANGE");
    expect(validateBands([b("F", 0, { gradePoint: 5 }), b("P", 40, { gradePoint: 1 })]).warnings.map((w) => w.code)).toContain("NON_MONOTONIC_POINTS");
    expect(GradingPolicyService.validateBands([]).errors[0]!.code).toBe("EMPTY");
  });
});

describe("semester and cumulative averages", () => {
  const sub = (id: string, credits: number, pct: number): SubjectScoreInput => ({ subjectId: id, credits, assessments: [one("x" + id, pct)] });
  it("is credit weighted and exact", () => {
    const a = computeSubject(sub("1", 4, 90), DEMO_POLICY), c = computeSubject(sub("2", 2, 45), DEMO_POLICY);
    expect(SemesterResultService.gradePointAverage([a, c], DEMO_POLICY)).toBe(3);
    expect(gradePointAverage([a, c], DEMO_POLICY)).toBe(3);
  });
  it("cumulative spans semesters; any incomplete subject makes it null (never partial)", () => {
    const a = computeSubject(sub("1", 3, 90), DEMO_POLICY), b = computeSubject(sub("2", 3, 70), DEMO_POLICY);
    expect(CumulativeResultService.gradePointAverage([a, b], DEMO_POLICY)).toBe(3.5);
    const inc = computeSubject({ subjectId: "3", credits: 3, assessments: [one("z", null)] }, DEMO_POLICY);
    expect(CumulativeResultService.gradePointAverage([a, b, inc], DEMO_POLICY)).toBeNull();
    expect(CumulativeResultService.gradePointAverage([], DEMO_POLICY)).toBeNull();
  });
  it("rounding follows the policy", () => {
    const pol: GradingPolicy = { ...DEMO_POLICY, rounding: { decimals: 1, mode: "DOWN" } };
    const a = computeSubject(sub("1", 1, 90), pol), b = computeSubject(sub("2", 2, 70), pol);
    expect(gradePointAverage([a, b], pol)).toBe(3.3); // (4*1 + 3*2)/3 = 3.333… → DOWN at 1 dp
  });
});

describe("finalization guard", () => {
  it("DEMO and DRAFT policies can never finalize", () => {
    expect(() => assertFinalizable(DEMO_POLICY)).toThrow(PolicyConfigurationRequired);
    expect(() => assertFinalizable({ ...DEMO_POLICY, status: "DRAFT" })).toThrow();
  });
  it("CONFIRMED policy with bands passes; one without bands does not", () => {
    expect(() => assertFinalizable({ ...DEMO_POLICY, status: "CONFIRMED" })).not.toThrow();
    expect(() => assertFinalizable({ ...DEMO_POLICY, status: "CONFIRMED", bands: [] })).toThrow();
  });
});

describe("relative grading — architecture only, no invented formula", () => {
  afterEach(() => clearRelativeStrategies());
  const rel = (relative: Record<string, unknown> | null): GradingPolicy => ({ ...DEMO_POLICY, mode: "RELATIVE", relative });
  const pop = new Map<string, SubjectScoreInput>([["c1", { subjectId: "s", credits: 1, assessments: [one("a", 90)] }], ["c2", { subjectId: "s", credits: 1, assessments: [one("a", 40)] }]]);

  it("refuses single-cadet computation", () => {
    expect(() => computeSubject(pop.get("c1")!, rel({}))).toThrow(PolicyConfigurationRequired);
  });
  it("returns structured errors for a missing, invalid or unimplemented configuration", () => {
    const t = (p: GradingPolicy) => { try { SubjectResultService.computePopulation(pop, p); } catch (e) { return e as PolicyConfigurationRequired; } throw new Error("no error"); };
    expect(t(rel(null)).code).toBe("RELATIVE_CONFIG_INVALID");
    expect(t(rel({ method: "X" })).code).toBe("RELATIVE_CONFIG_INVALID");
    const e = t(rel({ method: "NDA_APPROVED", comparisonGroup: "CLASS", minPopulation: 2 }));
    expect(e.code).toBe("RELATIVE_STRATEGY_NOT_IMPLEMENTED");
    expect((e.details as { registered: string[] }).registered).toEqual([]);
    expect(validateRelativeEnvelope({ method: "m", comparisonGroup: "CLASS", minPopulation: 2 })).toEqual([]);
  });
  it("a registered strategy plugs in (FICTIONAL rank-split used only to prove the interface)", () => {
    registerRelativeStrategy({
      method: "FICTIONAL_TEST_ONLY",
      validateConfig: () => [],
      assign: (population) => {
        const sorted = [...population].sort((a, b) => b.percent - a.percent);
        return new Map(sorted.map((p, i) => [p.key, i === 0 ? { grade: "TOP", gradePoint: 4, isPass: true } : { grade: "REST", gradePoint: 1, isPass: true }]));
      },
    });
    const out = SubjectResultService.computePopulation(pop, rel({ method: "FICTIONAL_TEST_ONLY", comparisonGroup: "CLASS", minPopulation: 2 }));
    expect(out.get("c1")!.grade).toBe("TOP");
    expect(out.get("c2")!.grade).toBe("REST");
    expect(out.get("c1")!.explanation?.mode).toBe("RELATIVE");
  });
  it("enforces the minimum population before delegating", () => {
    registerRelativeStrategy({ method: "F", validateConfig: () => [], assign: () => new Map() });
    expect(() => gradeRelative([{ key: "a", percent: 50 }], rel({ method: "F", comparisonGroup: "CLASS", minPopulation: 5 }))).toThrowError(/at least 5/);
  });
});

describe("result lifecycle", () => {
  it("allows the proposed path", () => {
    const path = ["PENDING", "VALIDATING", "COMPILING", "COMPILED", "UNDER_REVIEW", "MODERATION_PENDING", "UNDER_REVIEW", "APPROVED", "PUBLISHED", "SUPERSEDED"] as const;
    for (let i = 0; i < path.length - 1; i++) expect(canTransition(path[i]!, path[i + 1]!), `${path[i]}→${path[i + 1]}`).toBe(true);
  });
  it("forbids skipping approval, editing published data, and leaving terminal states", () => {
    for (const [a, b] of [["COMPILED", "APPROVED"], ["COMPILED", "PUBLISHED"], ["UNDER_REVIEW", "PUBLISHED"], ["PUBLISHED", "COMPILED"], ["PUBLISHED", "UNDER_REVIEW"], ["SUPERSEDED", "COMPILED"], ["FAILED", "COMPILED"], ["VALIDATION_FAILED", "COMPILING"], ["PENDING", "APPROVED"]] as const)
      expect(canTransition(a, b), `${a}→${b}`).toBe(false);
    expect(() => assertTransition("COMPILED", "PUBLISHED")).toThrow(IllegalTransition);
  });
  it("every state has an entry and only references known states", () => {
    for (const s of RESULT_STATES) { expect(TRANSITIONS[s]).toBeDefined(); for (const t of TRANSITIONS[s]) expect(RESULT_STATES).toContain(t); }
  });
});
