import { describe, expect, it } from "vitest";
import { allocate, validateAssignments, type Component, type TeacherInput, type Eligibility } from "../src/services/teaching/allocationEngine.js";

const T = (id: string, o: Partial<TeacherInput> = {}): TeacherInput => ({ id, name: id, active: true, maxClassGroups: null, maxWeeklyPeriods: 20, targetWeeklyPeriods: null, otherPeriods: 0, freeSlots: null, ...o });
const E = (facultyId: string, subjectId: string, o: Partial<Eligibility> = {}): Eligibility => ({ facultyId, subjectId, canTheory: true, canPractical: false, preference: 0, ...o });
const C = (n: number, subjectId: string, periods = 3, kind: Component["kind"] = "THEORY"): Component => ({ id: `c${String(n).padStart(2, "0")}-${subjectId}-${kind}`, requirementId: `r${n}-${subjectId}`, classGroupId: `cls${n}`, subjectId, kind, periods, mandatory: true });
const twenty = (s: string, periods = 3, kind: Component["kind"] = "THEORY") => Array.from({ length: 20 }, (_, i) => C(i + 1, s, periods, kind));

describe("faculty allocation engine", () => {
  it("one subject required by twenty class groups is spread across teachers of different capacities, within every limit", () => {
    const teachers = [T("A", { maxWeeklyPeriods: 30 }), T("B", { maxWeeklyPeriods: 18 }), T("C", { maxWeeklyPeriods: 12 })]; // 60 capacity for 60 periods
    const r = allocate({ components: twenty("MATH"), teachers, eligibility: teachers.map((t) => E(t.id, "MATH")), pinned: [], continuity: [] });
    expect(r.unassigned).toEqual([]);
    expect(r.assignments).toHaveLength(20);
    const w = Object.fromEntries(r.workload.map((x) => [x.facultyId, x.periods]));
    expect(w.A ?? 0).toBeLessThanOrEqual(30); expect(w.B ?? 0).toBeLessThanOrEqual(18); expect(w.C ?? 0).toBeLessThanOrEqual(12);
    expect((w.A ?? 0) + (w.B ?? 0) + (w.C ?? 0)).toBe(60);
    expect(new Set(r.assignments.map((a) => a.componentId)).size).toBe(20); // no duplicates
    expect(r.stats.coveragePct).toBe(100);
  });

  it("ignores ineligible and inactive teachers and explains what cannot be covered", () => {
    const teachers = [T("A", { maxWeeklyPeriods: 6 }), T("INACTIVE", { active: false }), T("NOELIG")];
    const comps = [C(1, "PHY"), C(2, "PHY"), C(3, "PHY"), C(4, "CHEM")];
    const r = allocate({ components: comps, teachers, eligibility: [E("A", "PHY"), E("INACTIVE", "PHY"), E("INACTIVE", "CHEM")], pinned: [], continuity: [] });
    expect(r.assignments.every((a) => a.facultyId === "A")).toBe(true);
    expect(r.assignments).toHaveLength(2); // 6 periods / 3
    const byId = Object.fromEntries(r.unassigned.map((u) => [u.componentId, u.reasons[0]!.code]));
    expect(byId[comps[2]!.id]).toBe("INSUFFICIENT_CAPACITY");
    expect(byId[comps[3]!.id]).toBe("ALL_INACTIVE");
  });

  it("class-group limit is distinct from weekly periods", () => {
    const teachers = [T("A", { maxWeeklyPeriods: 20, maxClassGroups: 2 })];
    const comps = [C(1, "S", 1), C(2, "S", 1), C(3, "S", 1)];
    const r = allocate({ components: comps, teachers, eligibility: [E("A", "S")], pinned: [], continuity: [] });
    expect(r.assignments).toHaveLength(2);
    expect(r.unassigned[0]!.reasons[0]!.code).toBe("CLASS_GROUP_LIMIT");
    // one class group with twenty periods is fine
    const one: Component[] = Array.from({ length: 10 }, (_, i) => ({ ...C(1, `S${i}`, 2), classGroupId: "same", id: `x${i}`, requirementId: `rx${i}` }));
    const r2 = allocate({ components: one, teachers: [T("A", { maxWeeklyPeriods: 20, maxClassGroups: 1 })], eligibility: one.map((c) => E("A", c.subjectId)), pinned: [], continuity: [] });
    expect(r2.unassigned).toEqual([]);
  });

  it("practical needs practical eligibility; fixed assignments are honoured and invalid pins are reported", () => {
    const teachers = [T("A"), T("B")];
    const th = C(1, "LAB", 3, "THEORY"), pr = C(1, "LAB", 4, "PRACTICAL");
    const elig = [E("A", "LAB", { canTheory: true, canPractical: false }), E("B", "LAB", { canTheory: true, canPractical: true })];
    const r = allocate({ components: [th, pr], teachers, eligibility: elig, pinned: [{ componentId: th.id, facultyId: "A" }], continuity: [] });
    expect(r.assignments.find((a) => a.componentId === th.id)).toMatchObject({ facultyId: "A", pinned: true });
    expect(r.assignments.find((a) => a.componentId === pr.id)!.facultyId).toBe("B");
    const bad = allocate({ components: [pr], teachers, eligibility: elig, pinned: [{ componentId: pr.id, facultyId: "A" }], continuity: [] });
    expect(bad.assignments).toEqual([]);
    expect(bad.unassigned[0]!.reasons[0]!.code).toBe("PINNED_INVALID");
  });

  it("augmenting repair places a component by displacing a movable one", () => {
    // greedy order puts the flexible one on A; X only A can teach → needs the repair step if greedy blocks
    const teachers = [T("A", { maxWeeklyPeriods: 3 }), T("B", { maxWeeklyPeriods: 3 })];
    const flexible = C(1, "ANY", 3), onlyA = C(2, "A_ONLY", 3);
    const r = allocate({ components: [flexible, onlyA], teachers, eligibility: [E("A", "ANY"), E("B", "ANY"), E("A", "A_ONLY")], pinned: [], continuity: [] });
    expect(r.unassigned).toEqual([]);
    expect(r.assignments.find((a) => a.componentId === onlyA.id)!.facultyId).toBe("A");
    expect(r.assignments.find((a) => a.componentId === flexible.id)!.facultyId).toBe("B");
  });

  it("balances workload and prefers continuity; identical input gives identical output", () => {
    const teachers = [T("A", { targetWeeklyPeriods: 12 }), T("B", { targetWeeklyPeriods: 12 })];
    const comps = Array.from({ length: 8 }, (_, i) => C(i + 1, "S", 3));
    const input = { components: comps, teachers, eligibility: [E("A", "S"), E("B", "S")], pinned: [], continuity: [`A|cls1|S`, `B|cls2|S`] };
    const r1 = allocate(input), r2 = allocate(input);
    expect(r2).toEqual(r1);
    const w = Object.fromEntries(r1.workload.map((x) => [x.facultyId, x.periods]));
    expect(Math.abs(w.A! - w.B!)).toBeLessThanOrEqual(3);
    expect(r1.assignments.find((a) => a.componentId.startsWith("c01"))!.facultyId).toBe("A");
    expect(r1.assignments.find((a) => a.componentId.startsWith("c02"))!.facultyId).toBe("B");
  });

  it("availability (free slots) and other responsibilities reduce capacity", () => {
    const teachers = [T("A", { maxWeeklyPeriods: 20, otherPeriods: 14 }), T("B", { maxWeeklyPeriods: 20, freeSlots: 3 })];
    const r = allocate({ components: [C(1, "S"), C(2, "S"), C(3, "S")], teachers, eligibility: [E("A", "S"), E("B", "S")], pinned: [], continuity: [] });
    expect(r.workload.find((w) => w.facultyId === "A")!.capacity).toBe(6);
    expect(r.workload.find((w) => w.facultyId === "B")!.capacity).toBe(3);
    expect(r.unassigned).toEqual([]);
  });

  it("validateAssignments rejects manual edits that break hard rules", () => {
    const teachers = [T("A", { maxWeeklyPeriods: 3 }), T("GONE", { active: false })];
    const comps = [C(1, "S"), C(2, "S")];
    const base = { components: comps, teachers, eligibility: [E("A", "S"), E("GONE", "S")] };
    expect(validateAssignments(base, [{ componentId: comps[0]!.id, facultyId: "A" }]).valid).toBe(true);
    const bad = validateAssignments(base, [{ componentId: comps[0]!.id, facultyId: "A" }, { componentId: comps[1]!.id, facultyId: "A" }, { componentId: comps[1]!.id, facultyId: "GONE" }]);
    expect(bad.problems.map((p) => p.code).sort()).toEqual(["DUPLICATE", "INACTIVE", "OVER_CAPACITY"].sort());
    expect(validateAssignments(base, [{ componentId: comps[0]!.id, facultyId: "NOBODY" }]).problems[0]!.code).toBe("UNKNOWN_TEACHER");
  });
});
