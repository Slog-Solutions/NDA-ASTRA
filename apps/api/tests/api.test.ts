import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../src/db.js";
import { app, bootRbac, login, makeFixture, makeUser, PW, tag, type Fixture } from "./helpers.js";

let fx: Fixture;
let admin: Awaited<ReturnType<typeof login>>;
let instA: Awaited<ReturnType<typeof login>>;
let instB: Awaited<ReturnType<typeof login>>;
let tech: Awaited<ReturnType<typeof login>>;

beforeAll(async () => {
  await bootRbac();
  fx = await makeFixture();
  const a = await makeUser("RESULT_ADMIN", fx.t, "admin");
  const t = await makeUser("TECH_ADMIN", fx.t, "tech");
  admin = await login(a.username);
  tech = await login(t.username);
  instA = await login(fx.facultyA.username);
  instB = await login(fx.facultyB.username);
});

const A = () => `/api/v1/marks/assessments/${fx.assessment.id}`;

describe("authentication", () => {
  it("rejects unauthenticated access to protected routes", async () => {
    expect((await request(app).get("/api/v1/cadets")).status).toBe(401);
  });

  it("gives identical responses for wrong password and unknown user (no enumeration)", async () => {
    const real = await request(app).post("/api/v1/auth/login").send({ username: fx.facultyA.username, password: "wrong-password-1" });
    const ghost = await request(app).post("/api/v1/auth/login").send({ username: `ghost.${tag()}`, password: "wrong-password-1" });
    expect(real.status).toBe(401);
    expect(ghost.status).toBe(401);
    expect(real.body.error.message).toBe(ghost.body.error.message);
  });

  it("locks out after repeated failures even for correct password afterwards", async () => {
    const u = await makeUser("INSTRUCTOR", tag(), "lockme");
    for (let i = 0; i < 5; i++) await request(app).post("/api/v1/auth/login").send({ username: u.username, password: "bad-password-xx" });
    const ok = await request(app).post("/api/v1/auth/login").send({ username: u.username, password: PW });
    expect(ok.status).toBe(429);
  });

  it("session cookie is HttpOnly and no token is in the body", async () => {
    const u = await makeUser("INSTRUCTOR", tag(), "cookie");
    const r = await request(app).post("/api/v1/auth/login").send({ username: u.username, password: PW });
    const c = (r.headers["set-cookie"] as unknown as string[])[0]!;
    expect(c).toMatch(/HttpOnly/i);
    expect(c).toMatch(/SameSite=Lax/i);
    expect(JSON.stringify(r.body)).not.toMatch(/nda_sid/);
  });

  it("rejects state-changing requests without the CSRF token", async () => {
    const r = await admin.agent.post("/api/v1/locks").send({ scope: "GLOBAL", reason: "no csrf" });
    expect(r.status).toBe(403);
  });

  it("logout invalidates the session server-side", async () => {
    const u = await makeUser("INSTRUCTOR", tag(), "logout");
    const s = await login(u.username);
    expect((await s.get("/api/v1/auth/me")).status).toBe(200);
    await s.post("/api/v1/auth/logout");
    expect((await s.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("forced password change blocks business routes until completed", async () => {
    const u = await makeUser("INSTRUCTOR", tag(), "force");
    await prisma.user.update({ where: { id: u.id }, data: { mustChangePassword: true } });
    const s = await login(u.username);
    const r = await s.get("/api/v1/cadets");
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");
    const ch = await s.post("/api/v1/auth/change-password", { currentPassword: PW, newPassword: "Another-Passw0rd!y2" });
    expect(ch.status).toBe(200);
  });
});

describe("RBAC (backend enforced)", () => {
  it("instructor cannot reach admin or cadet-creation APIs", async () => {
    expect((await instA.get("/api/v1/admin/users")).status).toBe(403);
    expect((await instA.get("/api/v1/admin/audit-events")).status).toBe(403);
    expect((await instA.post("/api/v1/cadets", { academyNumber: "X1", fullName: "No" })).status).toBe(403);
  });

  it("separation of duties: technical admin has no marks/results powers", async () => {
    expect((await tech.get("/api/v1/marks/assessments")).status).toBe(403);
    expect((await tech.get("/api/v1/results")).status).toBe(403);
    expect((await tech.get("/api/v1/admin/users")).status).toBe(200);
  });

  it("a user cannot grant a role holding permissions they lack", async () => {
    const target = await makeUser("INSTRUCTOR", tag(), "target");
    const r = await tech.put(`/api/v1/admin/users/${target.id}/roles`, { roleCodes: ["RESULT_ADMIN"] });
    expect(r.status).toBe(403); // tech admin lacks roles.assign
  });
});

describe("record-level scope", () => {
  it("assigned instructor sees the roster; unassigned instructor is denied (read and write)", async () => {
    const ok = await instA.get(`${A()}/roster`);
    expect(ok.status).toBe(200);
    expect(ok.body.rows).toHaveLength(3);
    expect(ok.body.canEnter).toBe(true);

    expect((await instB.get(`${A()}/roster`)).status).toBe(403);
    const w = await instB.put(`${A()}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 10 }] });
    expect(w.status).toBe(403);
    expect(await prisma.marksEntry.count({ where: { assessmentId: fx.assessment.id } })).toBe(0);
  });

  it("assessment list only contains assigned work for instructors", async () => {
    const a = await instA.get("/api/v1/marks/assessments");
    expect(a.body.items.map((i: any) => i.id)).toContain(fx.assessment.id);
    const b = await instB.get("/api/v1/marks/assessments");
    expect(b.body.items).toHaveLength(0);
  });
});

describe("marks entry integrity", () => {
  it("rejects the WHOLE batch when any row is invalid (nothing is partially saved)", async () => {
    const r = await instA.put(`${A()}/entries`, {
      entries: [
        { cadetId: fx.cadets[0]!.id, marks: 40 },
        { cadetId: fx.cadets[1]!.id, marks: 51 }, // > max 50
      ],
    });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("ROW_ERRORS");
    expect(await prisma.marksEntry.count({ where: { assessmentId: fx.assessment.id } })).toBe(0);
  });

  it("rejects marks for a cadet outside the class and marks on an absent cadet", async () => {
    const other = await prisma.cadet.create({ data: { academyNumber: `ITEST-OUT-${tag()}`, fullName: "outsider", isDemo: true } });
    const r = await instA.put(`${A()}/entries`, { entries: [{ cadetId: other.id, marks: 5 }, { cadetId: fx.cadets[0]!.id, marks: 5, isAbsent: true }] });
    expect(r.status).toBe(409);
    const codes = r.body.error.details.map((d: any) => d.code);
    expect(codes).toContain("NOT_IN_CLASS");
    expect(codes).toContain("MARKS_WITH_ABSENCE");
  });

  it("saves drafts, detects stale versions, and refuses submit while marks are missing", async () => {
    const save = await instA.put(`${A()}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 40 }, { cadetId: fx.cadets[1]!.id, marks: null, isAbsent: true }] });
    expect(save.status).toBe(200);
    const v = save.body.saved.find((s: any) => s.cadetId === fx.cadets[0]!.id).version;

    const stale = await instA.put(`${A()}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 41, expectedVersion: v + 5 }] });
    expect(stale.status).toBe(409);
    expect(stale.body.error.details[0].code).toBe("STALE_VERSION");

    const noVersion = await instA.put(`${A()}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 41 }] });
    expect(noVersion.status).toBe(409); // overwrite without presenting a version is refused

    const early = await instA.post(`${A()}/submit`, {});
    expect(early.status).toBe(422);
    expect(early.body.error.code).toBe("MISSING_MARKS");
    expect(early.body.error.details).toHaveLength(1);
  });

  it("submits, then locks the entries against ordinary edits", async () => {
    const e = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: fx.assessment.id, cadetId: fx.cadets[0]!.id } });
    const up = await instA.put(`${A()}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 42, expectedVersion: e.version }, { cadetId: fx.cadets[2]!.id, marks: 33 }] });
    expect(up.status).toBe(200);
    const sub = await instA.post(`${A()}/submit`, { note: "final" });
    expect(sub.status).toBe(200);
    expect(sub.body.submission.entryCount).toBe(3);
    // absent cadet produced an absentee record
    expect(await prisma.absenteeRecord.count({ where: { entry: { assessmentId: fx.assessment.id } } })).toBe(1);

    const again = await instA.put(`${A()}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 50, expectedVersion: e.version + 5 }] });
    expect(again.status).toBe(409);
    expect(again.body.error.details[0].code).toMatch(/NOT_EDITABLE|STALE_VERSION/);
    const final = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: fx.assessment.id, cadetId: fx.cadets[0]!.id } });
    expect(Number(final.marks)).toBe(42);
    expect(final.status).toBe("SUBMITTED");
  });
});

describe("corrections keep the original mark", () => {
  it("instructors cannot correct; admin correction preserves previous value and is audited", async () => {
    const e = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: fx.assessment.id, cadetId: fx.cadets[0]!.id } });
    const denied = await instA.post("/api/v1/marks/corrections", { marksEntryId: e.id, newMarks: 45, reason: "instructor trying to edit" });
    expect(denied.status).toBe(403);

    const short = await admin.post("/api/v1/marks/corrections", { marksEntryId: e.id, newMarks: 45, reason: "x" });
    expect(short.status).toBe(400);

    const ok = await admin.post("/api/v1/marks/corrections", { marksEntryId: e.id, newMarks: 45, reason: "Totalling error found on re-check" });
    expect(ok.status).toBe(201);
    expect(ok.body.correction.previousMarks).toBe(42);
    expect(ok.body.correction.newMarks).toBe(45);

    const after = await prisma.marksEntry.findUniqueOrThrow({ where: { id: e.id } });
    expect(Number(after.marks)).toBe(45);
    expect(after.version).toBeGreaterThan(e.version);
    const ev = await prisma.auditEvent.findFirst({ where: { action: "marks.corrected", entityId: e.id } });
    expect(ev).not.toBeNull();
    expect((ev!.before as any).marks).toBe(42);
    expect((ev!.after as any).marks).toBe(45);
  });

  it("refuses corrections above max marks", async () => {
    const e = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: fx.assessment.id, cadetId: fx.cadets[2]!.id } });
    const r = await admin.post("/api/v1/marks/corrections", { marksEntryId: e.id, newMarks: 99, reason: "typo attempt beyond max" });
    expect(r.status).toBe(400);
  });
});

describe("locking is enforced by the backend", () => {
  it("assessment lock blocks writes with 423; unlock requires a reason and restores access", async () => {
    // fresh draft assessment so we can attempt writes
    const t = tag();
    const a2 = await prisma.assessment.create({ data: { subjectId: fx.subject.id, classGroupId: fx.cls.id, semesterId: fx.semester.id, examTypeId: (await prisma.examinationType.findFirstOrThrow()).id, title: `LOCK-${t}`, maxMarks: 20, weightage: 10, status: "OPEN", isDemo: true } });
    const path = `/api/v1/marks/assessments/${a2.id}/entries`;
    const lock = await admin.post("/api/v1/locks", { scope: "ASSESSMENT", assessmentId: a2.id, reason: "Exam cell freeze" });
    expect(lock.status).toBe(201);

    const blocked = await instA.put(path, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 5 }] });
    expect(blocked.status).toBe(423);
    // even the admin entry path respects locks
    expect((await admin.put(path, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 5 }] })).status).toBe(423);

    expect((await instA.post(`/api/v1/locks/${lock.body.lock.id}/unlock`, { reason: "I want in" })).status).toBe(403);
    expect((await admin.post(`/api/v1/locks/${lock.body.lock.id}/unlock`, { reason: "x" })).status).toBe(400);
    expect((await admin.post(`/api/v1/locks/${lock.body.lock.id}/unlock`, { reason: "Freeze lifted by Exam Cell" })).status).toBe(200);
    expect((await instA.put(path, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 5 }] })).status).toBe(200);
  });

  it("automatic date-based lock applies without any lock record", async () => {
    const a3 = await prisma.assessment.create({ data: { subjectId: fx.subject.id, classGroupId: fx.cls.id, semesterId: fx.semester.id, examTypeId: (await prisma.examinationType.findFirstOrThrow()).id, title: `AUTO-${tag()}`, maxMarks: 20, weightage: 5, status: "OPEN", autoLockAt: new Date(Date.now() - 1000), isDemo: true } });
    const r = await instA.put(`/api/v1/marks/assessments/${a3.id}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 5 }] });
    expect(r.status).toBe(423);
  });

  it("user-targeted lock blocks only that user", async () => {
    const lock = await admin.post("/api/v1/locks", { scope: "USER", targetUserId: fx.facultyA.userId, reason: "Account under review" });
    const roster = await instA.get(`${A()}/roster`);
    expect(roster.body.lock.locked).toBe(true);
    await admin.post(`/api/v1/locks/${lock.body.lock.id}/unlock`, { reason: "Review complete" });
  });
});

describe("result engine foundation", () => {
  it("compiles a preview under the DEMO policy but can never finalize", async () => {
    // make sure every cadet has a counted mark so only the policy blocks finalization
    // the lock tests above created extra assessments in this class; cancel them so the weightage total stays valid
    await prisma.assessment.updateMany({ where: { classGroupId: fx.cls.id, id: { not: fx.assessment.id } }, data: { status: "CANCELLED" } });
    await prisma.marksEntry.updateMany({ where: { assessmentId: fx.assessment.id, isAbsent: true }, data: { isAbsent: false, marks: 20 } });
    const pol = await prisma.academicPolicy.upsert({ where: { code: "ITEST-DEMO" }, update: {}, create: { code: "ITEST-DEMO", kind: "GRADING", name: "ITEST fictional" } });
    const pv = await prisma.policyVersion.upsert({
      where: { policyId_version: { policyId: pol.id, version: 1 } }, update: {},
      create: { policyId: pol.id, version: 1, status: "DEMO", bands: { create: [{ grade: "P", minPercent: 40, gradePoint: 1, isPass: true }, { grade: "F", minPercent: 0, gradePoint: 0, isPass: false }] } },
    });
    const body = { classGroupId: fx.cls.id, semesterId: fx.semester.id, policyVersionId: pv.id, idempotencyKey: `itest-${fx.t}-key-1` };
    const first = await admin.post("/api/v1/results", body);
    expect(first.status).toBe(201);
    expect(first.body.run.isFinalizable).toBe(false);
    expect(first.body.run.snapshotHash).toMatch(/^[0-9a-f]{64}$/);

    const replay = await admin.post("/api/v1/results", body);
    expect(replay.status).toBe(200);
    expect(replay.body.replayed).toBe(true);
    expect(replay.body.run.id).toBe(first.body.run.id);

    const id = first.body.run.id;
    // review is allowed, finalization is not
    const review = await admin.post(`/api/v1/results/${id}/advance`, { to: "UNDER_REVIEW" });
    expect(review.status).toBe(200);

    // skipping steps is illegal
    expect((await admin.post(`/api/v1/results/${id}/advance`, { to: "PUBLISHED" })).status).toBe(409); // illegal transition
  });

  it("approval is blocked by the policy guard even for an authorised approver", async () => {
    const principal = await login((await makeUser("PRINCIPAL", fx.t, "principal")).username);
    const run = await prisma.resultCompilationRun.findFirstOrThrow({ where: { idempotencyKey: { startsWith: `itest-${fx.t}-key-1` } } });
    const r = await principal.post(`/api/v1/results/${run.id}/advance`, { to: "APPROVED" });
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe("POLICY_CONFIGURATION_REQUIRED");
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: run.id } })).state).toBe("UNDER_REVIEW");
  });

  it("DEMO policies can never be confirmed", async () => {
    const pv = await prisma.policyVersion.findFirstOrThrow({ where: { status: "DEMO" } });
    const r = await admin.post(`/api/v1/policies/versions/${pv.id}/confirm`, { reason: "Trying to promote demo policy" });
    expect([403, 409]).toContain(r.status);
  });
});
