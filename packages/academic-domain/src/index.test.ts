import { describe, it, expect } from "vitest";
import {
  DEMO_POLICY, assertFinalizable, computeSubject, gradePointAverage, round, validateMark,
  canTransition, PolicyConfigurationRequired, type GradingPolicy,
} from "./index";

describe("rounding", () => {
  it("HALF_UP handles float noise", () => expect(round(1.005, 2, "HALF_UP")).toBe(1.01));
  it("HALF_EVEN banker's rounding", () => {
    expect(round(0.125, 2, "HALF_EVEN")).toBe(0.12);
    expect(round(0.135, 2, "HALF_EVEN")).toBe(0.14);
  });
  it("DOWN truncates", () => expect(round(2.999, 2, "DOWN")).toBe(2.99));
});

describe("marks validation", () => {
  it("rejects negative, over-max, NaN, excess precision", () => {
    expect(validateMark(-1, 50).ok).toBe(false);
    expect(validateMark(51, 50).ok).toBe(false);
    expect(validateMark(Number.NaN, 50).ok).toBe(false);
    expect(validateMark(10.123, 50).ok).toBe(false);
  });
  it("accepts boundary values", () => {
    expect(validateMark(0, 50).ok).toBe(true);
    expect(validateMark(50, 50).ok).toBe(true);
    expect(validateMark(12.5, 50).ok).toBe(true);
  });
});

describe("subject computation (demo policy)", () => {
  it("computes weighted percent and grade", () => {
    const r = computeSubject({
      subjectId: "s1", credits: 3,
      assessments: [
        { assessmentId: "a", obtained: 40, max: 50, weightage: 30 },
        { assessmentId: "b", obtained: 70, max: 100, weightage: 70 },
      ],
    }, DEMO_POLICY);
    expect(r.percent).toBe(73); // .8*.3 + .7*.7 = .73
    expect(r.grade).toBe("B");
    expect(r.isPass).toBe(true);
  });
  it("marks incomplete when any mark is missing", () => {
    const r = computeSubject({ subjectId: "s", credits: 2, assessments: [{ assessmentId: "a", obtained: null, max: 50, weightage: 1 }] }, DEMO_POLICY);
    expect(r.incomplete).toBe(true);
    expect(r.grade).toBeNull();
  });
  it("band boundaries are inclusive on the lower bound", () => {
    const r = computeSubject({ subjectId: "s", credits: 1, assessments: [{ assessmentId: "a", obtained: 80, max: 100, weightage: 1 }] }, DEMO_POLICY);
    expect(r.grade).toBe("A");
  });
  it("relative grading refuses without an NDA formula", () => {
    const rel: GradingPolicy = { ...DEMO_POLICY, mode: "RELATIVE" };
    expect(() => computeSubject({ subjectId: "s", credits: 1, assessments: [] }, rel)).toThrow(PolicyConfigurationRequired);
  });
});

describe("grade point average", () => {
  it("is credit weighted", () => {
    const a = computeSubject({ subjectId: "1", credits: 4, assessments: [{ assessmentId: "x", obtained: 90, max: 100, weightage: 1 }] }, DEMO_POLICY);
    const b = computeSubject({ subjectId: "2", credits: 2, assessments: [{ assessmentId: "y", obtained: 45, max: 100, weightage: 1 }] }, DEMO_POLICY);
    expect(gradePointAverage([a, b], DEMO_POLICY)).toBe(3); // A=4 x 4cr + D=1 x 2cr => 18/6
  });
});

describe("finalization guard", () => {
  it("DEMO and DRAFT policies can never finalize", () => {
    expect(() => assertFinalizable(DEMO_POLICY)).toThrow(PolicyConfigurationRequired);
    expect(() => assertFinalizable({ ...DEMO_POLICY, status: "DRAFT" })).toThrow();
  });
  it("CONFIRMED policy with bands passes", () => {
    expect(() => assertFinalizable({ ...DEMO_POLICY, status: "CONFIRMED" })).not.toThrow();
  });
});

describe("lifecycle", () => {
  it("allows the proposed path and forbids skipping/mutating published", () => {
    expect(canTransition("LOCKED", "PRELIMINARY")).toBe(true);
    expect(canTransition("DRAFT_MARKS", "PUBLISHED")).toBe(false);
    expect(canTransition("PUBLISHED", "DRAFT_MARKS")).toBe(false);
  });
});
