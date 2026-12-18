import { describe, expect, it } from "vitest";
import { generate, validate, blocksOf, startsFor, type SessionReq, type TimetableContext } from "../src/services/teaching/timetableEngine.js";

const periods = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ number: n, isBreak: n === 4 })); // period 4 is a break
const baseCtx = (o: Partial<TimetableContext> = {}): TimetableContext => ({ days: [1, 2, 3, 4, 5, 6], periods, rooms: [{ id: "R1", roomType: "CLASSROOM", capacity: 40 }, { id: "R2", roomType: "CLASSROOM", capacity: 40 }, { id: "LAB", roomType: "LABORATORY", capacity: 20 }], unavailable: new Map(), maxDaily: new Map(), ...o });
const S = (id: string, cls: string, fac: string, o: Partial<SessionReq> = {}): SessionReq => ({ id, classGroupId: cls, subjectId: "S", facultyId: fac, kind: "THEORY", periods: 1, roomType: "CLASSROOM", classSize: 30, ...o });

describe("timetable engine", () => {
  it("blocks and legal starts respect breaks", () => {
    expect(blocksOf(periods)).toEqual([[1, 2, 3], [5, 6, 7]]);
    expect(startsFor(periods, 2)).toEqual([1, 2, 5, 6]); // never 3→5 across the break
    expect(startsFor(periods, 4)).toEqual([]);
  });

  it("places everything without any hard-constraint violation and validates clean", () => {
    const reqs: SessionReq[] = [];
    for (let c = 1; c <= 6; c++) for (let k = 0; k < 5; k++) reqs.push(S(`c${c}-s${k}`, `cls${c}`, `T${(c + k) % 4}`));
    const ctx = baseCtx();
    const r = generate(reqs, ctx);
    expect(r.unresolved).toEqual([]);
    expect(validate(reqs, r.placed, ctx)).toEqual([]);
    expect(generate(reqs, ctx)).toEqual(r); // deterministic
  });

  it("respects teacher unavailability, daily limits, room type and capacity, and multi-period sessions", () => {
    const un = new Map([["T1", new Set(["1|1", "1|2", "1|3", "1|5", "1|6", "1|7"])]]); // T1 never free Monday
    const reqs = [S("a", "x", "T1"), S("b", "x", "T1"), S("c", "y", "T1"), S("lab1", "x", "T2", { kind: "PRACTICAL", periods: 2, roomType: "LABORATORY", classSize: 18 })];
    const ctx = baseCtx({ unavailable: un, maxDaily: new Map([["T1", 1]]) });
    const r = generate(reqs, ctx);
    expect(r.unresolved).toEqual([]);
    for (const p of r.placed.filter((p) => ["a", "b", "c"].includes(p.id))) expect(p.day).not.toBe(1);
    expect(new Set(r.placed.filter((p) => p.id !== "lab1").map((p) => p.day)).size).toBe(3); // daily limit 1 → three different days
    const lab = r.placed.find((p) => p.id === "lab1")!;
    expect(lab.roomId).toBe("LAB");
    expect([1, 2, 5, 6]).toContain(lab.start);
    expect(validate(reqs, r.placed, ctx)).toEqual([]);
  });

  it("reports partial coverage with reasons instead of hiding violations", () => {
    // one teacher, one class, one weekday with 6 teaching periods but 8 single-period sessions
    const reqs = Array.from({ length: 8 }, (_, i) => S(`s${i}`, "x", "T1"));
    const ctx = baseCtx({ days: [1] });
    const r = generate(reqs, ctx);
    expect(r.placed).toHaveLength(6);
    expect(r.unresolved).toHaveLength(2);
    expect(r.unresolved[0]!.reasons[0]!.code).toMatch(/CLASS_BUSY|TEACHER_BUSY/);
    expect(r.stats.coveragePct).toBe(75);
    expect(validate(reqs, r.placed, ctx)).toEqual([]);
    const noBlock = generate([S("big", "x", "T1", { periods: 4 })], ctx);
    expect(noBlock.unresolved[0]!.reasons[0]!.code).toBe("NO_BLOCK_OF_LENGTH");
  });

  it("locked sessions stay put; validate catches hand-edit violations", () => {
    const reqs = [S("L", "x", "T1"), S("m", "x", "T2")];
    const ctx = baseCtx();
    const r = generate(reqs, ctx, [{ id: "L", day: 2, start: 1, roomId: "R1", locked: true }]);
    expect(r.placed.find((p) => p.id === "L")).toMatchObject({ day: 2, start: 1, locked: true });
    const bad = validate(reqs, [{ id: "L", day: 2, start: 1, roomId: "R1", locked: false }, { id: "m", day: 2, start: 1, roomId: "R1", locked: false }], ctx);
    expect(bad.map((c) => c.code).sort()).toEqual(["CLASS_DOUBLE_BOOKED", "ROOM_DOUBLE_BOOKED"].sort());
    const bad2 = validate([S("p", "x", "T1", { periods: 2 })], [{ id: "p", day: 7, start: 3, roomId: "LAB", locked: false }], ctx);
    expect(bad2.map((c) => c.code)).toEqual(expect.arrayContaining(["NON_WORKING_DAY", "BREAK_OR_LENGTH", "ROOM_TYPE"]));
  });
});
