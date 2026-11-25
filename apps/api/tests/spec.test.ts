import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../src/db.js";
import { app, bootRbac, login, makeFixture, makeUser, PW, tag, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let fx: Fixture;
let admin: S, instA: S, instB: S, exam: S, tech: S, monitor: S;
let squadronId: string;
const del = (s: S, url: string) => s.agent.delete(url).set("X-CSRF-Token", s.csrf);

beforeAll(async () => {
  await bootRbac();
  fx = await makeFixture();
  admin = await login((await makeUser("RESULT_ADMIN", fx.t, "admin")).username);
  exam = await login((await makeUser("EXAM_ADMIN", fx.t, "exam")).username);
  tech = await login((await makeUser("TECH_ADMIN", fx.t, "tech")).username);
  monitor = await login((await makeUser("OFFICIAL_MONITOR", fx.t, "monitor")).username);
  instA = await login(fx.facultyA.username);
  instB = await login(fx.facultyB.username);
  const sq = await prisma.squadron.create({ data: { code: `SQ-${fx.t}`, name: "itest sqn", isDemo: true } });
  squadronId = sq.id;
  await prisma.cadet.update({ where: { id: fx.cadets[0]!.id }, data: { squadronId, fullNameHindi: "परीक्षण कैडेट", fatherName: "Itest Father" } });
});

describe("authentication & sessions", () => {
  it("rejects weak, reused and wrongly-authenticated password changes", async () => {
    const u = await login((await makeUser("INSTRUCTOR", tag(), "pw")).username);
    expect((await u.post("/api/v1/auth/change-password", { currentPassword: PW, newPassword: "short" })).body.error.code).toBe("WEAK_PASSWORD");
    expect((await u.post("/api/v1/auth/change-password", { currentPassword: PW, newPassword: "alllowercase1234!" })).status).toBe(400);
    expect((await u.post("/api/v1/auth/change-password", { currentPassword: "wrong-current-pw", newPassword: "Another-Passw0rd!z9" })).status).toBe(401);
    expect((await u.post("/api/v1/auth/change-password", { currentPassword: PW, newPassword: PW })).body.error.code).toBe("REUSED_PASSWORD");
  });

  it("idle expiry and absolute expiry both end the session server-side", async () => {
    const a = await login((await makeUser("INSTRUCTOR", tag(), "idle")).username);
    const s = await prisma.session.findFirstOrThrow({ where: { user: { username: { contains: "idle" } }, revokedAt: null }, orderBy: { createdAt: "desc" } });
    await prisma.session.update({ where: { id: s.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await a.get("/api/v1/auth/me")).status).toBe(401);
    const b = await login((await makeUser("INSTRUCTOR", tag(), "abs")).username);
    const s2 = await prisma.session.findFirstOrThrow({ where: { user: { username: { contains: "abs" } }, revokedAt: null }, orderBy: { createdAt: "desc" } });
    await prisma.session.update({ where: { id: s2.id }, data: { absoluteExpiresAt: new Date(Date.now() - 1000) } });
    expect((await b.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("disabling an account kills its live sessions immediately", async () => {
    const u = await makeUser("INSTRUCTOR", tag(), "victim");
    const v = await login(u.username);
    expect((await v.get("/api/v1/auth/me")).status).toBe(200);
    expect((await admin.post(`/api/v1/admin/users/${u.id}/status`, { status: "DISABLED", reason: "left the academy" })).status).toBe(200);
    expect((await v.get("/api/v1/auth/me")).status).toBe(401);
    expect((await request(app).post("/api/v1/auth/login").send({ username: u.username, password: PW })).status).toBe(401);
  });

  it("accepts the official/employee ID as the login identifier", async () => {
    const u = await makeUser("INSTRUCTOR", tag(), "emp");
    await prisma.user.update({ where: { id: u.id }, data: { employeeId: `EMP-${tag()}` } });
    const eid = (await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).employeeId!;
    const r = await request(app).post("/api/v1/auth/login").send({ username: eid, password: PW });
    expect(r.status).toBe(200);
  });

  it("every business endpoint refuses unauthenticated callers", async () => {
    for (const u of ["/cadets", "/cadets/stats", "/dashboard/overview", "/dashboard/performance", "/dashboard/compilation-status", "/dashboard/upcoming-examinations", "/dashboard/recent-activities", "/masters/curricula", "/faculty/class-assignments", "/admin/security-events", "/marks/assessments", "/reports", "/results"])
      expect((await request(app).get(`/api/v1${u}`)).status, u).toBe(401);
  });
});

describe("cadet registry (search, filters, sorting, scope, privacy)", () => {
  it("administrators search by English name, Academy No., Hindi name and father's name", async () => {
    const by = async (q: string) => (await admin.get(`/api/v1/cadets?q=${encodeURIComponent(q)}`)).body.items.map((c: any) => c.academyNumber);
    expect(await by(fx.cadets[0] ? `ITEST-${fx.t}-1` : "")).toContain(`ITEST-${fx.t}-1`);
    expect(await by("परीक्षण")).toContain(`ITEST-${fx.t}-1`);
    expect(await by("Itest Father")).toContain(`ITEST-${fx.t}-1`);
    await prisma.cadet.update({ where: { id: fx.cadets[1]!.id }, data: { fullName: `Zeta Unique ${fx.t}` } }); // names accumulate across test runs, so search for a unique one
    expect(await by(`Zeta Unique ${fx.t}`)).toEqual([`ITEST-${fx.t}-2`]);
  });

  it("filters by class, squadron, status; sorts; paginates", async () => {
    const byClass = await admin.get(`/api/v1/cadets?classGroupId=${fx.cls.id}&pageSize=2&sortBy=academyNumber&sortDir=desc`);
    expect(byClass.body.total).toBe(3);
    expect(byClass.body.items).toHaveLength(2);
    expect(byClass.body.items[0].academyNumber).toBe(`ITEST-${fx.t}-3`);
    expect(byClass.body.items[0].currentClass.code).toBe(`ITEST-CLS-${fx.t}`);
    const p2 = await admin.get(`/api/v1/cadets?classGroupId=${fx.cls.id}&pageSize=2&page=2&sortDir=desc`);
    expect(p2.body.items).toHaveLength(1);
    expect((await admin.get(`/api/v1/cadets?squadronId=${squadronId}`)).body.total).toBe(1);
    expect((await admin.get(`/api/v1/cadets?classGroupId=${fx.cls.id}&status=RESIGNED`)).body.total).toBe(0);
    expect((await admin.get(`/api/v1/cadets?sortBy=password`)).status).toBe(400); // sort fields are whitelisted
  });

  it("instructors see only cadets of their assigned classes (list, detail, stats, photo, reports)", async () => {
    const mine = await instA.get("/api/v1/cadets");
    expect(mine.body.total).toBe(3);
    expect(mine.body.items.every((c: any) => c.academyNumber.startsWith(`ITEST-${fx.t}`))).toBe(true);
    const none = await instB.get("/api/v1/cadets");
    expect(none.body.total).toBe(0);
    expect((await instB.get(`/api/v1/cadets/${fx.cadets[0]!.id}`)).status).toBe(404);
    expect((await instB.get(`/api/v1/cadets/${fx.cadets[0]!.id}/academic-history`)).status).toBe(404);
    expect((await instB.get(`/api/v1/cadets/${fx.cadets[0]!.id}/photo`)).status).toBe(404);
    expect((await instB.get("/api/v1/cadets/stats")).body.total).toBe(0);
    expect((await instA.get("/api/v1/cadets/stats")).body.total).toBe(3);
    expect((await instB.get("/api/v1/reports/cadet-list")).body.rows).toHaveLength(0);
    expect((await instA.get("/api/v1/reports/cadet-list")).body.rows).toHaveLength(3);
    // a monitoring official without a faculty record is not class-scoped
    expect((await monitor.get("/api/v1/cadets")).body.total).toBeGreaterThanOrEqual(3);
  });

  it("enforces unique Academy Numbers and audits creation and changes without leaking Aadhaar", async () => {
    const num = `NEW-${tag()}`;
    const c = await admin.post("/api/v1/cadets", { academyNumber: num, fullName: "Fresh Cadet", personal: { aadhaar: "123456789012", state: "Goa" } });
    expect(c.status).toBe(201);
    expect((await admin.post("/api/v1/cadets", { academyNumber: num, fullName: "Clone" })).status).toBe(409);
    expect((await admin.post("/api/v1/cadets", { academyNumber: `X-${tag()}`, fullName: "Bad", personal: { aadhaar: "12" } })).status).toBe(400);
    const up = await admin.patch(`/api/v1/cadets/${c.body.id}`, { fatherName: "Updated Father" });
    expect(up.status).toBe(200);
    const hist = await admin.get(`/api/v1/cadets/${c.body.id}/audit`);
    const actions = hist.body.items.map((e: any) => e.action);
    expect(actions).toEqual(expect.arrayContaining(["cadet.created", "cadet.updated"]));
    const updated = hist.body.items.find((e: any) => e.action === "cadet.updated");
    expect(updated.before.fatherName).toBeNull();
    expect(updated.after.fatherName).toBe("Updated Father");
    expect(JSON.stringify(hist.body)).not.toContain("123456789012");
    const detail = (await admin.get(`/api/v1/cadets/${c.body.id}`)).body;
    expect(detail.personal.aadhaarMasked).toBe("XXXX XXXX 9012");
    expect(JSON.stringify(detail)).not.toContain("123456789012");
    expect(JSON.stringify((await admin.get(`/api/v1/cadets?q=${num}`)).body)).not.toContain("9012");
    expect((await instA.get(`/api/v1/cadets/${c.body.id}/audit`)).status).toBe(403);
  });

  it("status and class changes work via both canonical and compatibility routes, with history", async () => {
    const c = (await admin.post("/api/v1/cadets", { academyNumber: `ST-${tag()}`, fullName: "Status Cadet" })).body;
    const year = await prisma.academicYear.findFirstOrThrow({ where: { label: `ITEST-${fx.t}` } });
    const alloc = await admin.patch(`/api/v1/cadets/${c.id}/class-allocation`, { classGroupId: fx.cls.id, academicYearId: year.id, reason: "initial placement" });
    expect(alloc.status).toBe(201);
    expect((await admin.patch(`/api/v1/cadets/${c.id}/class-allocation`, { classGroupId: fx.cls.id, academicYearId: year.id, reason: "again" })).status).toBe(409);
    const st = await admin.patch(`/api/v1/cadets/${c.id}/academic-status`, { status: "RELEGATED", reason: "Relegated to next course" });
    expect(st.status).toBe(200);
    expect(st.body.status).toBe("RELEGATED");
    const h = (await admin.get(`/api/v1/cadets/${c.id}/academic-history`)).body;
    expect(h.statusHistory.map((x: any) => x.toStatus)).toEqual(["ACTIVE", "RELEGATED"]);
    expect(h.allocations[0].toDate).not.toBeNull(); // relegation closed the class allocation; history retained
    expect((await instA.patch(`/api/v1/cadets/${c.id}/academic-status`, { status: "ACTIVE", reason: "instructor attempt" })).status).toBe(403);
    expect((await instA.patch(`/api/v1/cadets/${c.id}/class-allocation`, { classGroupId: fx.cls.id, academicYearId: year.id, reason: "instructor attempt" })).status).toBe(403);
  });

  it("stats reflect the database exactly and return zeros for empty scope", async () => {
    const s = (await admin.get(`/api/v1/cadets/stats?classGroupId=${fx.cls.id}`)).body;
    expect(s.total).toBeGreaterThanOrEqual(3);
    expect(Object.values(s.byStatus).reduce((a: number, b: any) => a + b, 0)).toBe(s.total);
    expect(s.withPhoto + s.withoutPhoto).toBe(s.total);
    const empty = (await admin.get("/api/v1/cadets/stats?status=PASSED_OUT&classGroupId=" + fx.cls.id)).body;
    expect(empty.total).toBe(0);
    expect(empty.byStatus).toEqual({});
  });
});

describe("academic masters & curriculum credits", () => {
  it("master records: create, duplicate rejected, deactivate (no delete), active filter, permission checks", async () => {
    const code = `ST-${tag()}`;
    const c = await exam.post("/api/v1/masters/academic-streams", { code, name: "Test Stream" });
    expect(c.status).toBe(201);
    expect((await exam.post("/api/v1/masters/academic-streams", { code, name: "Dup" })).status).toBe(409);
    expect((await exam.patch(`/api/v1/masters/academic-streams/${c.body.id}`, { active: false })).status).toBe(200);
    expect((await exam.get(`/api/v1/masters/academic-streams?active=false&q=${code}`)).body.items).toHaveLength(1);
    expect((await exam.get(`/api/v1/masters/academic-streams?active=true&q=${code}`)).body.items).toHaveLength(0);
    expect((await del(exam, `/api/v1/masters/academic-streams/${c.body.id}`)).status).toBe(404); // no delete route exists
    expect((await instA.post("/api/v1/masters/academic-streams", { code: `X${tag()}`, name: "no" })).status).toBe(403);
    expect((await exam.post("/api/v1/masters/subjects", { code: `SUB-${tag()}`, name: "Exam admin subject" })).status).toBe(201);
    expect((await admin.get(`/api/v1/admin/audit-events?entityType=AcademicStream&entityId=${c.body.id}`)).body.total).toBeGreaterThanOrEqual(2);
  });

  it("curriculum: draft → add credits → confirm → frozen", async () => {
    const stream = await prisma.academicStream.findFirstOrThrow({ where: { code: `ITEST-S-${fx.t}` } });
    const cur = await exam.post("/api/v1/masters/curricula", { streamId: stream.id, label: "Spec test curriculum" });
    expect(cur.status).toBe(201);
    expect(cur.body.version).toBe(2); // fixture already holds v1 for this stream
    const id = cur.body.id;
    expect((await exam.post(`/api/v1/masters/curricula/${id}/confirm`, { reason: "attempt on empty curriculum" })).status).toBe(422);
    const row = await exam.post(`/api/v1/masters/curricula/${id}/subjects`, { semesterId: fx.semester.id, subjectId: fx.subject.id, credits: 3.5 });
    expect(row.status).toBe(201);
    expect((await exam.post(`/api/v1/masters/curricula/${id}/subjects`, { semesterId: fx.semester.id, subjectId: fx.subject.id, credits: 2 })).status).toBe(409);
    expect((await exam.post(`/api/v1/masters/curricula/${id}/subjects`, { semesterId: fx.semester.id, subjectId: fx.subject.id, credits: -1 })).status).toBe(400);
    expect((await exam.patch(`/api/v1/masters/curricula/${id}/subjects/${row.body.id}`, { credits: 4 })).body.credits).toBe(4);
    expect((await exam.get(`/api/v1/masters/curricula/${id}`)).body.creditsBySemester).toEqual({ "1": 4 });
    expect((await instA.post(`/api/v1/masters/curricula/${id}/subjects`, { semesterId: fx.semester.id, subjectId: fx.subject.id, credits: 1 })).status).toBe(403);
    expect((await exam.post(`/api/v1/masters/curricula/${id}/confirm`, { reason: "Approved by academic board (test)" })).status).toBe(200);
    const frozen = await exam.patch(`/api/v1/masters/curricula/${id}/subjects/${row.body.id}`, { credits: 9 });
    expect(frozen.status).toBe(409);
    expect(frozen.body.error.code).toBe("CURRICULUM_FROZEN");
    expect((await del(exam, `/api/v1/masters/curricula/${id}/subjects/${row.body.id}`)).status).toBe(409);
  });
});

describe("faculty assignments", () => {
  it("subject assignment: no duplicates, ended assignments leave history, and scope updates immediately", async () => {
    const asg = await prisma.facultySubjectAssignment.findFirstOrThrow({ where: { facultyId: fx.facultyA.id, endedAt: null } });
    expect((await admin.post("/api/v1/faculty/assignments", { facultyId: fx.facultyA.id, subjectId: fx.subject.id, classGroupId: fx.cls.id })).status).toBe(409);
    expect((await instA.post("/api/v1/faculty/assignments", { facultyId: fx.facultyB.id, subjectId: fx.subject.id, classGroupId: fx.cls.id })).status).toBe(403);
    // B gets assigned → instantly sees the roster
    const made = await admin.post("/api/v1/faculty/assignments", { facultyId: fx.facultyB.id, subjectId: fx.subject.id, classGroupId: fx.cls.id });
    expect(made.status).toBe(201);
    expect((await instB.get(`/api/v1/marks/assessments/${fx.assessment.id}/roster`)).status).toBe(200);
    // ended → instantly out of scope, record kept
    expect((await admin.post(`/api/v1/faculty/assignments/${made.body.id}/end`, {})).status).toBe(200);
    expect((await instB.get(`/api/v1/marks/assessments/${fx.assessment.id}/roster`)).status).toBe(403);
    const hist = (await admin.get(`/api/v1/faculty/assignments?facultyId=${fx.facultyB.id}&activeOnly=false`)).body.items;
    expect(hist).toHaveLength(1);
    expect(hist[0].endedAt).not.toBeNull();
    expect(asg.endedAt).toBeNull();
  });

  it("class assignments (instructor / Course OIC / HoF) with history", async () => {
    const a = await admin.post("/api/v1/faculty/class-assignments", { facultyId: fx.facultyB.id, classGroupId: fx.cls.id, role: "COURSE_OIC" });
    expect(a.status).toBe(201);
    expect((await admin.post("/api/v1/faculty/class-assignments", { facultyId: fx.facultyB.id, classGroupId: fx.cls.id, role: "COURSE_OIC" })).status).toBe(409);
    expect((await instA.post("/api/v1/faculty/class-assignments", { facultyId: fx.facultyA.id, classGroupId: fx.cls.id })).status).toBe(403);
    // an OIC's class assignment grants cadet visibility for that class, not marks entry
    expect((await instB.get("/api/v1/cadets")).body.total).toBe(3);
    expect((await instB.put(`/api/v1/marks/assessments/${fx.assessment.id}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 1 }] })).status).toBe(403);
    expect((await admin.post(`/api/v1/faculty/class-assignments/${a.body.id}/end`, {})).status).toBe(200);
    expect((await admin.get(`/api/v1/faculty/class-assignments?classGroupId=${fx.cls.id}&activeOnly=false`)).body.items.length).toBeGreaterThanOrEqual(1);
    expect((await instB.get("/api/v1/cadets")).body.total).toBe(0);
  });
});

describe("examination configuration validation", () => {
  let spSubject = "", spClass = "", spSem = "", spStream = "", spExamType = "";
  beforeAll(async () => {
    const t = tag();
    const y = await prisma.academicYear.create({ data: { label: `EX-${t}`, startDate: new Date("2032-01-01"), endDate: new Date("2032-12-31"), isDemo: true } });
    const sem = await prisma.semester.create({ data: { academicYearId: y.id, number: 1, label: "exam cfg sem", isDemo: true } });
    const st = await prisma.academicStream.create({ data: { code: `EX-S-${t}`, name: "exam cfg stream", isDemo: true } });
    const co = await prisma.academyCourse.create({ data: { code: `EX-C-${t}`, name: "exam cfg course", streamId: st.id, isDemo: true } });
    spClass = (await prisma.classGroup.create({ data: { code: `EX-CLS-${t}`, name: "exam cfg class", courseId: co.id, semesterId: sem.id, isDemo: true } })).id;
    spSubject = (await prisma.subject.create({ data: { code: `SPS-${t}`, name: "spec subject", isDemo: true } })).id;
    spSem = sem.id; spStream = st.id;
    spExamType = (await prisma.examinationType.create({ data: { code: `EX-ET-${t}`, name: "exam cfg type", isDemo: true } })).id;
  });
  const base = () => ({ subjectId: spSubject, classGroupId: spClass, semesterId: spSem, title: `T-${tag()}`, maxMarks: 50, weightage: 10 });
  it("rejects wrong semester, inactive masters, bad windows, duplicates and over-100 weightage", async () => {
    const et = { id: spExamType };
    const ok = await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, title: "Spec-1" });
    expect(ok.status).toBe(201);
    expect((await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, title: "Spec-1" })).status).toBe(409); // duplicate definition

    const otherYear = await prisma.academicYear.create({ data: { label: `OTHER-${tag()}`, startDate: new Date("2031-01-01"), endDate: new Date("2031-12-31"), isDemo: true } });
    const otherSem = await prisma.semester.create({ data: { academicYearId: otherYear.id, number: 1, label: "other", isDemo: true } });
    const mis = await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, semesterId: otherSem.id });
    expect(mis.body.error.code).toBe("SEMESTER_MISMATCH");

    const inactive = await prisma.subject.create({ data: { code: `INA-${tag()}`, name: "inactive", active: false, isDemo: true } });
    expect((await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, subjectId: inactive.id })).body.error.code).toBe("INACTIVE_MASTER");

    expect((await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, maxMarks: 0 })).status).toBe(400);
    expect((await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, entryOpensAt: "2030-02-02", entryClosesAt: "2030-01-01" })).status).toBe(400);
    expect((await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, entryClosesAt: "2030-03-01", autoLockAt: "2030-02-01" })).body.error.code).toBe("LOCK_BEFORE_CLOSE");
    expect((await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, weightage: 95 })).body.error.code).toBe("WEIGHTAGE_EXCEEDED");
    expect((await instA.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id })).status).toBe(403);
  });

  it("status machine: illegal moves refused; assessments with marks cannot be cancelled; schedules validated", async () => {
    const et = { id: spExamType };
    const a = (await exam.post("/api/v1/examinations/assessments", { ...base(), examTypeId: et.id, title: "SM-1", weightage: 5 })).body;
    expect((await exam.post(`/api/v1/examinations/assessments/${a.id}/status`, { status: "LOCKED" })).status).toBe(409);
    expect((await exam.post(`/api/v1/examinations/assessments/${a.id}/status`, { status: "OPEN" })).status).toBe(200);
    await prisma.marksEntry.create({ data: { cadetId: fx.cadets[0]!.id, assessmentId: a.id, marks: 1, enteredById: fx.facultyA.userId } });
    expect((await exam.post(`/api/v1/examinations/assessments/${a.id}/status`, { status: "CANCELLED" })).status).toBe(409);
    expect((await exam.post("/api/v1/examinations/schedules", { examTypeId: et.id, title: "Bad", startsAt: "2030-05-02T10:00:00Z", endsAt: "2030-05-02T09:00:00Z" })).status).toBe(422);
    const sc = await exam.post("/api/v1/examinations/schedules", { examTypeId: et.id, title: "Good", startsAt: "2099-05-02T09:00:00Z", endsAt: "2099-05-02T12:00:00Z", venue: "Hall 1" });
    expect(sc.status).toBe(201);
  });
});

describe("audit & security events", () => {
  it("audit rows are append-only (no mutation routes) and readable only with audit.read", async () => {
    const ev = await prisma.auditEvent.findFirstOrThrow({ orderBy: { at: "desc" } });
    for (const m of ["delete", "put", "patch"] as const) expect(((await (admin.agent as any)[m](`/api/v1/admin/audit-events/${ev.id}`).set("X-CSRF-Token", admin.csrf).send({})) as any).status).toBe(404);
    expect((await instA.get("/api/v1/admin/audit-events")).status).toBe(403);
    expect((await tech.get("/api/v1/admin/audit-events")).status).toBe(200);
    expect((await instA.get("/api/v1/admin/security-events")).status).toBe(403);
    const se = await tech.get("/api/v1/admin/security-events?type=login");
    expect(se.body.items.length).toBeGreaterThan(0);
  });

  it("failed and successful logins are recorded", async () => {
    const u = await makeUser("INSTRUCTOR", tag(), "audlog");
    await request(app).post("/api/v1/auth/login").send({ username: u.username, password: "Wrong-Passw0rd!1" });
    await request(app).post("/api/v1/auth/login").send({ username: u.username, password: PW });
    const att = await prisma.loginAttempt.findMany({ where: { username: u.username.toLowerCase() }, orderBy: { createdAt: "asc" } });
    expect(att.map((a) => a.success)).toEqual([false, true]);
    expect(await prisma.securityEvent.count({ where: { userId: u.id, type: "login.success" } })).toBe(1);
  });
});

describe("grading policy versioning", () => {
  const bands = [{ grade: "P", minPercent: 40, gradePoint: 1, isPass: true }, { grade: "F", minPercent: 0, gradePoint: 0, isPass: false }];
  it("creates sequential DRAFT versions, validates bands, and confirmation is explicit and one-way", async () => {
    const code = `SPEC-${tag()}`;
    const body = { policyCode: code, name: "Spec policy (test values, not NDA)", roundingDecimals: 2, roundingMode: "HALF_UP", bands, authority: "Spec test fixture authority" };
    const v1 = await admin.post("/api/v1/policies/versions", body);
    const v2 = await admin.post("/api/v1/policies/versions", { ...body, bands: [{ grade: "P", minPercent: 35, gradePoint: 1, isPass: true }, { grade: "F", minPercent: 0, gradePoint: 0, isPass: false }] });
    expect([v1.body.version, v2.body.version, v1.body.status]).toEqual([1, 2, "DRAFT"]);
    expect((await admin.post("/api/v1/policies/versions", { ...body, bands: [{ grade: "P", minPercent: 40, gradePoint: 1, isPass: true }] })).status).toBe(422);
    expect((await admin.post("/api/v1/policies/versions", { ...body, bands: [bands[0], bands[0], bands[1]] })).status).toBe(422);
    expect((await instA.post("/api/v1/policies/versions", body)).status).toBe(403);
    expect((await instA.get("/api/v1/policies/versions")).status).toBe(403);
    const ver = (await admin.get("/api/v1/policies/versions")).body.items.filter((x: any) => x.policy.code === code);
    expect(ver.every((x: any) => x.usableForFinalResults === false)).toBe(true);

    expect((await admin.post(`/api/v1/policies/versions/${v1.body.id}/confirm`, { reason: "short" })).status).toBe(400);
    expect((await admin.post(`/api/v1/policies/versions/${v1.body.id}/confirm`, { reason: "Per academic board minutes (test)" })).status).toBe(200);
    expect((await admin.post(`/api/v1/policies/versions/${v1.body.id}/confirm`, { reason: "Per academic board minutes (test)" })).status).toBe(409);
    // v1 is now immutable data; v2 untouched and still DRAFT
    expect((await prisma.policyVersion.findUniqueOrThrow({ where: { id: v2.body.id } })).status).toBe("DRAFT");
  });

  it("a run records the exact policy version, and a DRAFT policy can never finalize", async () => {
    // a subject with no credits in any curriculum, assessed in this class
    const noCredit = await prisma.subject.create({ data: { code: `NOCR-${tag()}`, name: "no credits", isDemo: true } });
    const et0 = await prisma.examinationType.findFirstOrThrow({ where: { code: `ITEST-ET-${fx.t}` } });
    await prisma.assessment.create({ data: { subjectId: noCredit.id, classGroupId: fx.cls.id, semesterId: fx.semester.id, examTypeId: et0.id, title: "NOCR", maxMarks: 10, weightage: 100, status: "OPEN", isDemo: true } });
    const pv = (await prisma.policyVersion.findFirstOrThrow({ where: { status: "DRAFT", policy: { code: { startsWith: "SPEC-" } } } }));
    await prisma.marksEntry.updateMany({ where: { assessmentId: fx.assessment.id, marks: null }, data: { marks: 30, isAbsent: false } });
    const key = (n: number) => ({ classGroupId: fx.cls.id, semesterId: fx.semester.id, policyVersionId: pv.id, idempotencyKey: `spec-${fx.t}-draft-${n}` });
    // safeguard: a subject without configured credits blocks compilation
    const blocked = await admin.post("/api/v1/results", key(0));
    expect(blocked.status).toBe(422);
    expect(blocked.body.error.code).toBe("COMPILATION_BLOCKED");
    expect(blocked.body.error.details.runs[0].state).toBe("VALIDATION_FAILED");
    expect(blocked.body.error.details.runs[0].blockedBy.map((x: any) => x.code)).toContain("CREDITS_MISSING");
    const cur = await prisma.curriculumVersion.findFirstOrThrow({ where: { stream: { code: `ITEST-S-${fx.t}` }, version: 1 } });
    for (const sid of [...new Set((await prisma.assessment.findMany({ where: { classGroupId: fx.cls.id, status: { not: "CANCELLED" } } })).map((x) => x.subjectId))].filter((x) => x === noCredit.id))
      await prisma.curriculumSubject.upsert({ where: { curriculumId_semesterId_subjectId: { curriculumId: cur.id, semesterId: fx.semester.id, subjectId: sid } }, update: {}, create: { curriculumId: cur.id, semesterId: fx.semester.id, subjectId: sid, credits: 2 } });
    const r = await admin.post("/api/v1/results", key(1));
    expect(r.status).toBe(201);
    expect(r.body.run.policyVersionId).toBe(pv.id);
    expect(r.body.run.isFinalizable).toBe(false);
  });
});

describe("dashboard aggregation", () => {
  it("overview counts equal direct database counts and honour permissions", async () => {
    const o = (await admin.get("/api/v1/dashboard/overview")).body;
    expect(o.cadets.total).toBe(await prisma.cadet.count());
    expect(o.cadets.active).toBe(await prisma.cadet.count({ where: { status: "ACTIVE" } }));
    expect(o.academics.activeStreams).toBe(await prisma.academicStream.count({ where: { active: true } }));
    expect(o.subjects.active).toBe(await prisma.subject.count({ where: { active: true } }));
    expect(o.examinations.total).toBe(await prisma.assessment.count());
    const i = (await instA.get("/api/v1/dashboard/overview")).body;
    expect(i.cadets).toEqual({ total: 3, active: 3, scoped: true });
    const t = (await tech.get("/api/v1/dashboard/overview")).body;
    expect(t.cadets).toBeUndefined(); // technical admin has no academic permissions
    expect(t.examinations).toBeUndefined();
  });

  it("performance / compilation status are permission-gated and truthful when empty or provisional", async () => {
    expect((await tech.get("/api/v1/dashboard/performance")).status).toBe(403);
    expect((await instA.get("/api/v1/dashboard/compilation-status")).status).toBe(403);
    const perf = (await admin.get("/api/v1/dashboard/performance")).body;
    expect(Array.isArray(perf.items)).toBe(true);
    for (const r of perf.items) expect(typeof r.provisional).toBe("boolean");
    // unpublished/DEMO-policy runs are never presented as official
    expect(perf.items.filter((r: any) => r.policyStatus !== "CONFIRMED").every((r: any) => r.provisional)).toBe(true);
    const comp = (await admin.get("/api/v1/dashboard/compilation-status")).body;
    const total = Object.values(comp.byState).reduce((a: number, b: any) => a + b, 0);
    expect(total).toBe(await prisma.resultCompilationRun.count());
    const mine = comp.classReadiness.find((c: any) => c.classGroupId === fx.cls.id);
    expect(mine.assessments).toBeGreaterThan(0);
    // an instructor-only view cannot see unpublished runs
    const iperf = (await instA.get("/api/v1/dashboard/performance")).body;
    expect(iperf.items.every((r: any) => r.state === "PUBLISHED")).toBe(true);
  });

  it("upcoming examinations and recent activities are scoped to the caller", async () => {
    const closes = new Date(Date.now() + 5 * 86_400_000);
    const et = await prisma.examinationType.findFirstOrThrow({ where: { code: `ITEST-ET-${fx.t}` } });
    const mineA = await prisma.assessment.create({ data: { subjectId: fx.subject.id, classGroupId: fx.cls.id, semesterId: fx.semester.id, examTypeId: et.id, title: `DL-${tag()}`, maxMarks: 10, weightage: 1, status: "OPEN", entryClosesAt: closes, isDemo: true } });
    const a = (await instA.get("/api/v1/dashboard/upcoming-examinations")).body;
    expect(a.marksEntryDeadlines.map((x: any) => x.id)).toContain(mineA.id);
    expect((await instB.get("/api/v1/dashboard/upcoming-examinations")).body.marksEntryDeadlines).toHaveLength(0);

    const ra = (await instA.get("/api/v1/dashboard/recent-activities")).body;
    expect(ra.scope).toBe("own");
    expect(ra.items.every((e: any) => e.actorUsername === fx.facultyA.username)).toBe(true);
    expect(Array.isArray(ra.items)).toBe(true);
    const rt = (await admin.get("/api/v1/dashboard/recent-activities?limit=5")).body;
    expect(rt.items.length).toBeLessThanOrEqual(5);
    expect(rt.items[0]).not.toHaveProperty("before"); // no data payloads on the dashboard feed
    expect(rt.items[0]).not.toHaveProperty("after");
    expect(rt.scope).toBe("all"); // result admin holds audit.read
  });
});
