import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeFixture, makeUser, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
const A = "/api/v1/allotment";
let admin: S, exam: S, inst: S;

/** Fresh scope: one course/semester/year, 3 target classes, 6 ACTIVE cadets without any class. */
async function scope() {
  const f: Fixture = await makeFixture();
  const cls = await prisma.classGroup.findUniqueOrThrow({ where: { id: f.cls.id }, include: { semester: true } });
  const mk = (n: string) => prisma.classGroup.create({ data: { code: `AL${n}-${f.t}`, name: `ITEST allot ${n}`, courseId: cls.courseId, semesterId: cls.semesterId, isDemo: true } });
  const [ca, cb] = [await mk("A"), await mk("B")];
  const cadets = [...f.cadets];
  for (let i = 4; i <= 6; i++) cadets.push(await prisma.cadet.create({ data: { academyNumber: `ITEST-${f.t}-${i}`, fullName: `ITEST Cadet ${i}`, isDemo: true } }));
  await prisma.cadet.updateMany({ where: { id: { in: cadets.map((c) => c.id) } }, data: { courseId: cls.courseId, status: "ACTIVE" } });
  await prisma.cadetClassAllocation.deleteMany({ where: { cadetId: { in: cadets.map((c) => c.id) } } });
  const sc = { academicYearId: cls.semester!.academicYearId, courseId: cls.courseId };
  const rule = (name: string, targetClassId: string, extra: object = {}) => ({ name, ...sc, semesterId: cls.semesterId, targetClassId, ...extra });
  return { f, cls, ca, cb, cadets, sc, rule };
}
const open = (classId: string) => prisma.cadetClassAllocation.count({ where: { classGroupId: classId, toDate: null } });
const confirm = (id: string) => exam.post(`${A}/rules/${id}/confirm`, { authority: "Synthetic itest authority (not NDA)", reason: "confirmed for the itest" });

beforeAll(async () => {
  await bootRbac();
  const f = await makeFixture();
  admin = await login((await makeUser("RESULT_ADMIN", f.t, "alAdmin")).username);
  exam = await login((await makeUser("EXAM_ADMIN", f.t, "alExam")).username);
  inst = await login(f.facultyA.username);
});

describe("rule management", () => {
  it("priorities 100 and 200 are persisted and returned exactly; unknown fields are rejected, never silently defaulted", async () => {
    const s = await scope();
    const r1 = await admin.post(`${A}/rules`, s.rule("P100", s.ca.id, { priority: 100 }));
    const r2 = await admin.post(`${A}/rules`, s.rule("P200", s.cb.id, { priority: 200 }));
    expect([r1.status, r2.status]).toEqual([201, 201]);
    expect([r1.body.priority, r2.body.priority]).toEqual([100, 200]);
    const db = await prisma.allotmentRule.findMany({ where: { id: { in: [r1.body.id, r2.body.id] } }, orderBy: { priority: "asc" } });
    expect(db.map((r) => r.priority)).toEqual([100, 200]);
    const list = await admin.get(`${A}/rules?courseId=${s.sc.courseId}`);
    expect(list.body.items.map((r: any) => [r.name, r.priority])).toEqual([["P100", 100], ["P200", 200]]);
    const one = await admin.get(`${A}/rules/${r2.body.id}`);
    expect(one.body.priority).toBe(200);
    // a misnamed field must fail loudly (previously it was stripped and priority silently became the default 100)
    const bad = await admin.post(`${A}/rules`, s.rule("Typo", s.cb.id, { priorityLevel: 200 }));
    expect(bad.status).toBe(400);
    // an omitted priority is the documented default (100) — and is visible in the response
    expect((await admin.post(`${A}/rules`, s.rule("Default", s.cb.id))).body.priority).toBe(100);
    // string / out-of-range priorities are errors, not coerced
    for (const p of ["200", 0, 10001, 1.5]) expect((await admin.post(`${A}/rules`, s.rule("Bad", s.cb.id, { priority: p }))).status).toBe(400);
    // editing priority persists
    expect((await admin.patch(`${A}/rules/${r1.body.id}`, { priority: 250 })).body.priority).toBe(250);
    expect((await admin.patch(`${A}/rules/${r1.body.id}`, { priorityLevel: 5 })).status).toBe(400);
  });

  it("detail resolves readable class/course/year/semester/squadron context (ids are never the only display)", async () => {
    const s = await scope();
    const sq = await prisma.squadron.create({ data: { code: `SQ-${s.f.t}`, name: "ITEST squadron", isDemo: true } });
    const r = await admin.post(`${A}/rules`, s.rule("Readable", s.ca.id, { maxCapacity: 3, criteria: { squadronIds: [sq.id], order: "NAME" } }));
    const d = (await admin.get(`${A}/rules/${r.body.id}`)).body;
    expect(d.targetClass).toMatchObject({ code: `ALA-${s.f.t}`, name: "ITEST allot A", active: true });
    expect(d.course.code).toBeTruthy();
    expect(d.academicYear.label).toBeTruthy();
    expect(d.semester.label).toBeTruthy();
    expect(d.squadrons[0]).toMatchObject({ code: `SQ-${s.f.t}` });
    const l = (await admin.get(`${A}/rules?courseId=${s.sc.courseId}`)).body.items[0];
    expect(l.targetClass.code).toBe(`ALA-${s.f.t}`);
    expect((await admin.get(`${A}/rules/nope`)).status).toBe(404);
  });

  it("drafts are editable and deletable (with a reason); confirmed rules are protected; history survives deletion", async () => {
    const s = await scope();
    const r = await admin.post(`${A}/rules`, s.rule("Editable", s.ca.id, { priority: 10 }));
    const ed = await admin.patch(`${A}/rules/${r.body.id}`, { name: "Renamed", targetClassId: s.cb.id, maxCapacity: 4, priority: 20 });
    expect(ed.body).toMatchObject({ name: "Renamed", targetClassId: s.cb.id, maxCapacity: 4, priority: 20 });
    expect((await admin.patch(`${A}/rules/${r.body.id}`, { targetClassId: s.f.cls.id.replace(/.$/, "x") })).status).toBe(422); // INVALID_TARGET_CLASS
    expect((await inst.patch(`${A}/rules/${r.body.id}`, { name: "x" })).status).toBe(403);
    // delete
    expect((await admin.delete(`${A}/rules/${r.body.id}`, {})).status).toBe(400);
    expect((await inst.delete(`${A}/rules/${r.body.id}`, { reason: "instructor attempt" })).status).toBe(403);
    expect((await admin.delete(`${A}/rules/${r.body.id}`, { reason: "Created by mistake (itest)" })).status).toBe(200);
    expect(await prisma.allotmentRule.count({ where: { id: r.body.id } })).toBe(0);
    const h = await admin.get(`${A}/rules/${r.body.id}/history`);
    expect(h.body.items.map((e: any) => e.action)).toEqual(["allotment.rule_created", "allotment.rule_updated", "allotment.rule_deleted"]);
    // confirmed rule: no edit, no delete
    const c = await admin.post(`${A}/rules`, s.rule("Protected", s.ca.id));
    expect((await confirm(c.body.id)).status).toBe(200);
    expect((await admin.delete(`${A}/rules/${c.body.id}`, { reason: "try deleting history" })).body.error.code).toBe("RULE_IMMUTABLE");
    expect((await admin.patch(`${A}/rules/${c.body.id}`, { priority: 1 })).body.error.code).toBe("RULE_IMMUTABLE");
  });

  it("two-person confirmation: the author cannot confirm; a revision replaces its confirmed predecessor atomically", async () => {
    const s = await scope();
    const r = await admin.post(`${A}/rules`, s.rule("Original", s.ca.id, { priority: 100, maxCapacity: 2 }));
    expect((await admin.post(`${A}/rules/${r.body.id}/confirm`, { authority: "Synthetic itest authority", reason: "self-confirmation" })).status).toBe(403);
    expect((await exam.post(`${A}/rules/${r.body.id}/confirm`, { reason: "no authority cited here" })).status).toBe(400); // authority is never invented
    expect((await confirm(r.body.id)).status).toBe(200);
    // revise
    expect((await admin.post(`${A}/rules/${r.body.id}/revise`, { reason: "x" })).status).toBe(400);
    const rev = await admin.post(`${A}/rules/${r.body.id}/revise`, { reason: "Capacity raised for the itest" });
    expect(rev.status).toBe(201);
    expect(rev.body).toMatchObject({ status: "DRAFT", revisedFromId: r.body.id, revisionReason: "Capacity raised for the itest", maxCapacity: 2, priority: 100 });
    expect((await admin.post(`${A}/rules/${r.body.id}/revise`, { reason: "second revision attempt" })).body.error.code).toBe("DRAFT_EXISTS");
    expect((await admin.patch(`${A}/rules/${rev.body.id}`, { maxCapacity: 5 })).body.maxCapacity).toBe(5);
    expect((await admin.post(`${A}/rules/${rev.body.id}/confirm`, { authority: "Synthetic itest authority", reason: "reviser confirming" })).status).toBe(403);
    expect((await prisma.allotmentRule.findUniqueOrThrow({ where: { id: r.body.id } })).status).toBe("CONFIRMED"); // not replaced until the revision is confirmed
    expect((await confirm(rev.body.id)).status).toBe(200);
    const old = await prisma.allotmentRule.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(old.status).toBe("RETIRED");
    expect(old.retiredReason).toContain(rev.body.id);
    expect((await admin.get(`${A}/rules/${rev.body.id}`)).body.revisedFrom.id).toBe(r.body.id);
    expect(await prisma.auditEvent.count({ where: { action: "allotment.rule_superseded", entityId: r.body.id } })).toBe(1);
    // drafts and retired rules cannot be revised
    expect((await admin.post(`${A}/rules/${r.body.id}/revise`, { reason: "revising retired rule" })).body.error.code).toBe("NOT_CONFIRMED");
    // explicit retirement keeps history and records the reason
    expect((await exam.post(`${A}/rules/${rev.body.id}/retire`, { reason: "No longer required (itest)" })).body.status).toBe("RETIRED");
  });
});

describe("allocation behaviour", () => {
  it("priority order, capacity, tie-break, unallocated handling; preview never mutates; commit applies exactly the previewed plan", async () => {
    const s = await scope();
    const a = (await admin.post(`${A}/rules`, s.rule("Cap2", s.ca.id, { priority: 100, maxCapacity: 2 }))).body.id;
    const b = (await admin.post(`${A}/rules`, s.rule("Rest", s.cb.id, { priority: 200 }))).body.id;
    await confirm(a); await confirm(b);
    const before = await prisma.cadetClassAllocation.count({ where: { cadetId: { in: s.cadets.map((c) => c.id) } } });
    const p = await admin.post(`${A}/preview`, s.sc);
    expect(p.status).toBe(201);
    expect(p.body.canCommit).toBe(true);
    expect(await prisma.cadetClassAllocation.count({ where: { cadetId: { in: s.cadets.map((c) => c.id) } } })).toBe(before); // preview is read-only
    // lower number first; cadets by academy number: 1,2 fill class A (capacity 2); 3..6 overflow to class B
    const to = (cls: string) => p.body.resolved.assignments.filter((x: any) => x.toClass.code === cls).map((x: any) => x.academyNumber.slice(-1));
    expect(to(`ALA-${s.f.t}`)).toEqual(["1", "2"]);
    expect(to(`ALB-${s.f.t}`)).toEqual(["3", "4", "5", "6"]);
    expect(p.body.resolved.assignments[0]).toMatchObject({ fullName: expect.any(String), toClass: { code: expect.any(String), name: expect.any(String) }, rule: { name: "Cap2", priority: 100 } });
    expect(p.body.resolved.perRule.find((x: any) => x.rule.name === "Cap2")).toMatchObject({ assigned: 2, capacity: 2, remaining: 0 });
    const run = (await admin.get(`${A}/runs/${p.body.run.id}`)).body;
    expect(run.resolved.assignments).toHaveLength(6);
    const c = await admin.post(`${A}/runs/${p.body.run.id}/commit`, { reason: "itest commit" });
    expect(c.status).toBe(200);
    expect(c.body.applied).toBe(6);
    expect(await open(s.ca.id)).toBe(2);
    expect(await open(s.cb.id)).toBe(4);
    expect((await admin.post(`${A}/runs/${p.body.run.id}/commit`, { reason: "second commit attempt" })).body.error.code).toBe("ALREADY_COMMITTED");
    expect(await prisma.auditEvent.count({ where: { action: "allotment.committed", entityId: p.body.run.id } })).toBe(1);
    // a re-preview of the same data has nothing left to do
    const again = await admin.post(`${A}/preview`, s.sc);
    expect(again.body.summary).toMatchObject({ toAllocate: 0, alreadyPlaced: 6 });
  });

  it("a full class leaves the cadet unallocated and unchanged (CAPACITY_FULL); existing occupancy counts against capacity", async () => {
    const s = await scope();
    const outsider = await prisma.cadet.create({ data: { academyNumber: `OUT-${s.f.t}`, fullName: "ITEST other-course cadet", isDemo: true } });
    await prisma.cadetClassAllocation.create({ data: { cadetId: outsider.id, classGroupId: s.ca.id, academicYearId: s.sc.academicYearId } });
    const a = (await admin.post(`${A}/rules`, s.rule("OnlyA", s.ca.id, { maxCapacity: 3 }))).body.id;
    await confirm(a);
    const p = await admin.post(`${A}/preview`, s.sc);
    // 1 of 3 seats is already taken by someone outside the plan → 2 seats left for 6 cadets
    expect(p.body.summary).toMatchObject({ toAllocate: 2, unallocated: 4 });
    expect(p.body.resolved.unallocated.every((u: any) => u.reason === "CAPACITY_FULL" && u.explanation.length > 10)).toBe(true);
    const c = await admin.post(`${A}/runs/${p.body.run.id}/commit`, { reason: "itest capacity commit" });
    expect(c.body.applied).toBe(2);
    expect(await open(s.ca.id)).toBe(3); // never above the configured maximum
    const unplaced = await prisma.cadetClassAllocation.count({ where: { cadetId: { in: s.cadets.map((x) => x.id) }, toDate: null } });
    expect(unplaced).toBe(2); // the other four keep "no class"
  });

  it("existing assignments are historised, never deleted; stale previews are refused", async () => {
    const s = await scope();
    const first = s.cadets[0]!;
    await prisma.cadetClassAllocation.create({ data: { cadetId: first.id, classGroupId: s.cb.id, academicYearId: s.sc.academicYearId } });
    const a = (await admin.post(`${A}/rules`, s.rule("ToA", s.ca.id, { priority: 1 }))).body.id;
    await confirm(a);
    const p = await admin.post(`${A}/preview`, s.sc);
    // a manual change after the preview makes the plan stale
    expect((await admin.post(`/api/v1/cadets/${s.cadets[5]!.id}/allocate`, { classGroupId: s.ca.id, academicYearId: s.sc.academicYearId, reason: "manual itest placement" })).status).toBeLessThan(300);
    const stale = await admin.post(`${A}/runs/${p.body.run.id}/commit`, { reason: "commit of a stale preview" });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe("STALE_PLAN");
    expect(await open(s.ca.id)).toBe(1); // nothing was applied
    const p2 = await admin.post(`${A}/preview`, s.sc);
    expect((await admin.post(`${A}/runs/${p2.body.run.id}/commit`, { reason: "fresh commit itest" })).status).toBe(200);
    const history = await prisma.cadetClassAllocation.findMany({ where: { cadetId: first.id }, orderBy: { fromDate: "asc" } });
    expect(history).toHaveLength(2);
    expect(history[0]).toMatchObject({ classGroupId: s.cb.id });
    expect(history[0]!.toDate).not.toBeNull(); // closed, kept
    expect(history[1]).toMatchObject({ classGroupId: s.ca.id, toDate: null, method: "AUTO" });
  });

  it("concurrent commits of equivalent previews: exactly one applies, capacity is never exceeded", async () => {
    const s = await scope();
    const a = (await admin.post(`${A}/rules`, s.rule("Cap4", s.ca.id, { maxCapacity: 4 }))).body.id;
    await confirm(a);
    const [p1, p2] = [await admin.post(`${A}/preview`, s.sc), await admin.post(`${A}/preview`, s.sc)];
    const res = await Promise.all([p1, p2].map((p) => admin.post(`${A}/runs/${p.body.run.id}/commit`, { reason: "concurrent itest commit" })));
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await open(s.ca.id)).toBe(4);
    expect(await prisma.cadetClassAllocation.count({ where: { classGroupId: s.ca.id, method: "AUTO" } })).toBe(4);
  });

  it("manual reassignment validation: reason required, active class of the same course, cadet must be active", async () => {
    const s = await scope();
    const ok = { classGroupId: s.ca.id, academicYearId: s.sc.academicYearId };
    const c = s.cadets[0]!.id;
    expect((await admin.post(`/api/v1/cadets/${c}/allocate`, ok)).status).toBe(400); // no reason
    const other = await makeFixture();
    expect((await admin.post(`/api/v1/cadets/${c}/allocate`, { ...ok, classGroupId: other.cls.id, reason: "class of another course" })).status).toBeGreaterThanOrEqual(400);
    await prisma.classGroup.update({ where: { id: s.cb.id }, data: { active: false } });
    expect((await admin.post(`/api/v1/cadets/${c}/allocate`, { ...ok, classGroupId: s.cb.id, reason: "inactive class" })).status).toBe(404);
    expect((await inst.post(`/api/v1/cadets/${c}/allocate`, { ...ok, reason: "instructor attempt" })).status).toBe(403);
    expect((await admin.post(`/api/v1/cadets/${c}/allocate`, { ...ok, reason: "valid manual placement" })).status).toBeLessThan(300);
    expect(await open(s.ca.id)).toBe(1);
  });
});
