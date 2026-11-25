import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { planAllotment } from "../src/services/allotment.js";
import { bootRbac, login, makeFixture, makeUser, tag } from "./helpers.js";

beforeAll(async () => { await bootRbac(); });

describe("allotment planner (pure)", () => {
  const cadets = (n: number, sq: string | null = null) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, academyNumber: `A${String(i).padStart(3, "0")}`, fullName: `N${i}`, squadronId: sq, currentClassId: null }));
  const rule = (id: string, over: object = {}) => ({ id, name: id, targetClassId: `cls-${id}`, priority: 100, maxCapacity: null as number | null, occupied: 0, criteria: {}, ...over });

  it("is deterministic and fills in priority order up to capacity", () => {
    const a = planAllotment(cadets(5), [rule("r2", { priority: 2 }), rule("r1", { priority: 1, maxCapacity: 3 })]);
    const b = planAllotment([...cadets(5)].reverse(), [rule("r1", { priority: 1, maxCapacity: 3 }), rule("r2", { priority: 2 })]);
    expect(a.assignments.filter((x) => x.ruleId === "r1").map((x) => x.cadetId)).toEqual(["c0", "c1", "c2"]);
    expect(a.assignments.filter((x) => x.ruleId === "r2").map((x) => x.cadetId)).toEqual(["c3", "c4"]);
    expect(a).toEqual(b);
  });
  it("reports unallocated cadets with a reason, honours existing occupancy and squadron criteria", () => {
    const p = planAllotment([...cadets(2, "s1"), ...cadets(1, "s2").map((c) => ({ ...c, id: "x" }))], [rule("r", { maxCapacity: 3, occupied: 2, criteria: { squadronIds: ["s1"] } })]);
    expect(p.assignments).toHaveLength(1);
    expect(p.unallocated).toContainEqual({ cadetId: "c1", reason: "CAPACITY_FULL" });
    expect(p.unallocated).toContainEqual({ cadetId: "x", reason: "NO_MATCHING_RULE" });
  });
  it("leaves cadets already in the target class untouched", () => {
    const p = planAllotment([{ ...cadets(1)[0]!, currentClassId: "cls-r" }], [rule("r")]);
    expect(p.assignments).toHaveLength(0);
    expect(p.alreadyPlaced).toHaveLength(1);
  });
});

describe("allotment API", () => {
  async function setup() {
    const f = await makeFixture();
    const cls = await prisma.classGroup.findUniqueOrThrow({ where: { id: f.cls.id }, include: { semester: true } });
    const admin = await login((await makeUser("RESULT_ADMIN", f.t, "alot-admin")).username);
    const exam = await login((await makeUser("EXAM_ADMIN", f.t, "alot-exam")).username);
    // cadets of the fixture belong to the course; remove their class so the engine has work to do
    for (const c of f.cadets) await prisma.cadet.update({ where: { id: c.id }, data: { courseId: cls.courseId, status: "ACTIVE" } });
    await prisma.cadetClassAllocation.deleteMany({ where: { cadetId: { in: f.cadets.map((c) => c.id) } } });
    return { f, cls, admin, exam, scope: { academicYearId: cls.semester!.academicYearId, courseId: cls.courseId } };
  }

  it("with no rules the engine is policy-blocked, never inventing one", async () => {
    const s = await setup();
    const r = await s.admin.post("/api/v1/allotment/preview", s.scope);
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe("POLICY_CONFIGURATION_REQUIRED");
  });

  it("draft rules preview but cannot commit; a confirmed rule commits atomically, once, keeping history", async () => {
    const s = await setup();
    const body = { name: "synthetic test rule", ...s.scope, semesterId: s.cls.semesterId, targetClassId: s.f.cls.id, priority: 1, maxCapacity: 2 };
    expect((await s.admin.post("/api/v1/allotment/rules", { ...body, targetClassId: "nope" })).body.error.code).toBe("INVALID_TARGET_CLASS");
    const rule = await s.admin.post("/api/v1/allotment/rules", body);
    expect(rule.status).toBe(201);
    const prev = await s.admin.post("/api/v1/allotment/preview", s.scope);
    expect(prev.status).toBe(201);
    expect(prev.body.canCommit).toBe(false);
    expect(prev.body.summary).toMatchObject({ toAllocate: 2, unallocated: 1 });
    expect((await s.admin.post(`/api/v1/allotment/runs/${prev.body.run.id}/commit`, { reason: "attempt before confirmation" })).body.error.code).toBe("POLICY_CONFIGURATION_REQUIRED");
    // separation of duties + authority
    expect((await s.admin.post(`/api/v1/allotment/rules/${rule.body.id}/confirm`, { authority: "Synthetic test authority", reason: "own rule" })).status).toBe(403);
    expect((await s.exam.post(`/api/v1/allotment/rules/${rule.body.id}/confirm`, { reason: "no authority given" })).status).toBe(400);
    expect((await s.exam.post(`/api/v1/allotment/rules/${rule.body.id}/confirm`, { authority: "Synthetic test authority", reason: "confirm for test" })).status).toBe(200);
    expect((await s.admin.patch(`/api/v1/allotment/rules/${rule.body.id}`, { priority: 5 })).body.error.code).toBe("RULE_IMMUTABLE");

    const p2 = await s.admin.post("/api/v1/allotment/preview", s.scope);
    expect(p2.body.canCommit).toBe(true);
    const commit = await s.admin.post(`/api/v1/allotment/runs/${p2.body.run.id}/commit`, { reason: "synthetic allotment" });
    expect(commit.status).toBe(200);
    expect(commit.body.applied).toBe(2);
    expect(commit.body.unallocated).toHaveLength(1);
    expect(await prisma.cadetClassAllocation.count({ where: { classGroupId: s.f.cls.id, toDate: null, method: "AUTO" } })).toBe(2);
    // idempotent
    expect((await s.admin.post(`/api/v1/allotment/runs/${p2.body.run.id}/commit`, { reason: "again again" })).body.error.code).toBe("ALREADY_COMMITTED");
    // the earlier preview is stale now
    expect((await s.admin.post(`/api/v1/allotment/runs/${prev.body.run.id}/commit`, { reason: "stale preview" })).status).toBeGreaterThanOrEqual(409);
  });

  it("a stale preview is rejected when the roster changes before commit", async () => {
    const s = await setup();
    const rule = await s.admin.post("/api/v1/allotment/rules", { name: "rule r", ...s.scope, targetClassId: s.f.cls.id, priority: 1 });
    await s.exam.post(`/api/v1/allotment/rules/${rule.body.id}/confirm`, { authority: "Synthetic test authority", reason: "confirm for test" });
    const p = await s.admin.post("/api/v1/allotment/preview", s.scope);
    await prisma.cadet.update({ where: { id: s.f.cadets[0]!.id }, data: { status: "WITHDRAWN" as never } });
    const c = await s.admin.post(`/api/v1/allotment/runs/${p.body.run.id}/commit`, { reason: "after roster change" });
    expect(c.status).toBe(409);
    expect(c.body.error.code).toBe("STALE_PLAN");
  });

  it("instructors cannot use the allotment engine", async () => {
    const s = await setup();
    const inst = await login(s.f.facultyA.username);
    expect((await inst.post("/api/v1/allotment/preview", s.scope)).status).toBe(403);
  });

  it("manual allocation rejects a class of another course", async () => {
    const s = await setup();
    const other = await prisma.academyCourse.create({ data: { code: `OTH-${tag()}`, name: "other", streamId: (await prisma.academyCourse.findUniqueOrThrow({ where: { id: s.scope.courseId } })).streamId, isDemo: true } });
    const otherCls = await prisma.classGroup.create({ data: { code: `OTHC-${tag()}`, name: "o", courseId: other.id, semesterId: s.cls.semesterId, isDemo: true } });
    const r = await s.admin.post(`/api/v1/cadets/${s.f.cadets[0]!.id}/allocate`, { classGroupId: otherCls.id, academicYearId: s.scope.academicYearId, reason: "wrong course" });
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe("COURSE_MISMATCH");
  });
});

describe("faculty records persist every field", () => {
  it("creates with all fields, rejects duplicates, edits, and records an audit trail", async () => {
    const t = tag();
    const admin = await login((await makeUser("RESULT_ADMIN", t, "fac-admin")).username);
    const dept = await prisma.department.create({ data: { code: `D-${t}`, name: `Dept ${t}`, isDemo: true } });
    const body = { fullName: `ITEST Faculty ${t}`, employeeNo: `EMP-${t}`, rank: "Major", designation: "Assistant Professor", email: `f${t}@example.invalid`, phone: "000", qualifications: "M.Sc.", specialization: "Testing", departmentIds: [dept.id] };
    const c = await admin.post("/api/v1/faculty", body);
    expect(c.status).toBe(201);
    expect(c.body).toMatchObject({ designation: "Assistant Professor", email: body.email, qualifications: "M.Sc.", specialization: "Testing" });
    expect((await admin.post("/api/v1/faculty", body)).body.error.code).toBe("DUPLICATE");
    expect((await admin.post("/api/v1/faculty", { ...body, employeeNo: `E2-${t}`, departmentIds: ["missing"] })).status).toBe(400);
    const p = await admin.patch(`/api/v1/faculty/${c.body.id}`, { designation: "Professor", active: false });
    expect(p.status).toBe(200);
    const list = await admin.get(`/api/v1/faculty?q=${t}`);
    expect(list.body.items[0]).toMatchObject({ designation: "Professor", active: false });
    expect(await prisma.auditEvent.count({ where: { entityId: c.body.id, action: { in: ["faculty.created", "faculty.updated"] } } })).toBe(2);
    const inst = await login((await makeUser("INSTRUCTOR", t, "fac-inst")).username);
    expect((await inst.patch(`/api/v1/faculty/${c.body.id}`, { designation: "x" })).status).toBe(403);
  });
});

describe("schedule removal and search/notifications", () => {
  it("only unpublished schedules can be removed, with an audited reason", async () => {
    const f = await makeFixture();
    const exam = await login((await makeUser("EXAM_ADMIN", f.t, "sch-exam")).username);
    const et = await prisma.examinationType.findFirstOrThrow({ where: { code: { startsWith: "ITEST-ET-" } } });
    const s = await exam.post("/api/v1/examination-schedules", { examTypeId: et.id, title: "ITEST paper", startsAt: "2031-03-01T09:00", endsAt: "2031-03-01T12:00" });
    expect(s.status).toBe(201);
    expect((await exam.delete(`/api/v1/examination-schedules/${s.body.id}`, { reason: "x" })).status).toBe(400);
    await exam.post(`/api/v1/examination-schedules/${s.body.id}/publish`, {});
    expect((await exam.delete(`/api/v1/examination-schedules/${s.body.id}`, { reason: "withdrawn by test" })).body.error.code).toBe("SCHEDULE_PUBLISHED");
    await exam.post(`/api/v1/examination-schedules/${s.body.id}/unpublish`, {});
    expect((await exam.delete(`/api/v1/examination-schedules/${s.body.id}`, { reason: "withdrawn by test" })).status).toBe(200);
    expect(await prisma.examinationSchedule.count({ where: { id: s.body.id } })).toBe(0);
    expect(await prisma.auditEvent.count({ where: { entityId: s.body.id, action: "schedule.removed" } })).toBe(1);
  });

  it("search is permission- and scope-limited and notifications are computed from real records", async () => {
    const f = await makeFixture();
    const instA = await login(f.facultyA.username);
    const mine = await instA.get(`/api/v1/search?q=${f.cadets[0] ? "ITEST Cadet" : ""}`);
    expect(mine.status).toBe(200);
    expect(mine.body.results.filter((r: { category: string }) => r.category === "Cadets").length).toBeGreaterThan(0);
    const other = await prisma.cadet.create({ data: { academyNumber: `ITEST-OUT-${f.t}`, fullName: `ITEST Cadet OUTSIDE ${f.t}`, isDemo: true } });
    const r = await instA.get(`/api/v1/search?q=OUTSIDE ${f.t}`);
    expect(r.body.results.some((x: { title: string }) => x.title.includes("OUTSIDE"))).toBe(false); // not in the instructor's classes
    expect(other.id).toBeTruthy();
    expect((await instA.get("/api/v1/search?q=a")).status).toBe(400);
    const n = await instA.get("/api/v1/notifications");
    expect(n.status).toBe(200);
    expect(Array.isArray(n.body.notifications)).toBe(true);
    expect(n.body.notifications.some((x: { title: string }) => x.title === "Marks entry open")).toBe(true);
    expect((await (await import("supertest")).default((await import("./helpers.js")).app).get("/api/v1/notifications")).status).toBe(401);
  });
});
