import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../src/db.js";
import { acquireWriteGuard } from "../src/policies/marks.js";
import { recoverInterruptedRuns } from "../src/services/resultEngine/compile.js";
import { syncRbac } from "../src/services/rbac.js";
import { formatIst, parseInstitutional } from "../src/utils/time.js";
import { app, bootRbac, login, makeFixture, makeUser, tag, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async <T>(fn: () => Promise<T | null | false>, ms = 15000): Promise<T> => { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error("timed out"); await sleep(150); } };
const BANDS = [{ grade: "P", minPercent: 40, gradePoint: 2, isPass: true }, { grade: "F", minPercent: 0, gradePoint: 0, isPass: false }];

async function policy(code: string, o: { status?: "CONFIRMED" | "DRAFT"; mode?: string; bands?: typeof BANDS; config?: object; effectiveFrom?: Date } = {}) {
  const pol = await prisma.academicPolicy.create({ data: { code, kind: "GRADING", name: `P2 policy ${code}` } });
  return prisma.policyVersion.create({ data: { policyId: pol.id, version: 1, status: o.status ?? "CONFIRMED", mode: o.mode ?? "ABSOLUTE", config: (o.config ?? {}) as never, effectiveFrom: o.effectiveFrom, bands: { create: o.bands ?? BANDS } } });
}

interface Ready { f: Fixture; admin: S; principal: S; instA: S; instB: S; exam: S; tech: S; A: string; pv: { id: string } }
/** A class with 3 cadets whose marks (default 40/30/45 of 50) are SUBMITTED, plus a CONFIRMED policy. */
async function ready(o: { marks?: (number | null)[]; absentFirst?: boolean; submit?: boolean } = {}): Promise<Ready> {
  const f = await makeFixture();
  const admin = await login((await makeUser("RESULT_ADMIN", f.t, "admin")).username);
  const principal = await login((await makeUser("PRINCIPAL", f.t, "principal")).username);
  const exam = await login((await makeUser("EXAM_ADMIN", f.t, "exam")).username);
  const tech = await login((await makeUser("TECH_ADMIN", f.t, "tech")).username);
  const instA = await login(f.facultyA.username), instB = await login(f.facultyB.username);
  const A = `/api/v1/marks/assessments/${f.assessment.id}`;
  const m = o.marks ?? [40, 30, 45];
  if (o.submit !== false) {
    const r = await instA.put(`${A}/entries`, { entries: f.cadets.map((c, i) => (o.absentFirst && i === 0 ? { cadetId: c.id, marks: null, isAbsent: true } : { cadetId: c.id, marks: m[i] ?? 20 })) });
    expect(r.status).toBe(200);
    expect((await instA.post(`${A}/submit`, {})).status).toBe(200);
  }
  const pv = await policy(`P2-${f.t}`);
  return { f, admin, principal, instA, instB, exam, tech, A, pv };
}
const compile = (r: Ready, extra: object = {}, pv: { id: string } | null = r.pv) => r.admin.post("/api/v1/results", { classGroupId: r.f.cls.id, semesterId: r.f.semester.id, ...(pv ? { policyVersionId: pv.id } : {}), idempotencyKey: `p2-${tag()}-${tag()}`, ...extra });
const runIdOf = (res: any) => res.body.runs[0].id as string;

beforeAll(async () => { await bootRbac(); });

// ───────────────────────── Examination management ─────────────────────────
describe("examination management", () => {
  it("amendments preserve history and are guarded once marks exist", async () => {
    const r = await ready();
    const id = r.f.assessment.id;
    const base = `/api/v1/examinations/assessments/${id}`;
    expect((await r.exam.patch(base, { maxMarks: 60 })).body.error.code).toBe("USE_AMENDMENT");
    expect((await r.exam.patch(base, { weightage: 50 })).body.error.code).toBe("USE_AMENDMENT");
    expect((await r.exam.patch(base, { classGroupId: "x" })).body.error.code).toBe("IMMUTABLE_FIELD");
    expect((await r.exam.patch(base, { title: "Renamed" })).body.error.code).toBe("ASSESSMENT_IN_USE");
    expect((await r.exam.post(`${base}/amendments`, { maxMarks: 44, reason: "Lowering below an existing mark" })).body.error.code).toBe("MAX_BELOW_EXISTING_MARKS");
    expect((await r.exam.post(`${base}/amendments`, { maxMarks: 60, reason: "short" })).status).toBe(400);
    expect((await r.instA.post(`${base}/amendments`, { maxMarks: 60, reason: "Instructor trying to change it" })).status).toBe(403);
    const ok = await r.exam.post(`${base}/amendments`, { maxMarks: 60, reason: "Paper total revised by the examination board" });
    expect(ok.status).toBe(201);
    expect(ok.body.version).toBe(2);
    expect((await r.exam.post(`${base}/amendments`, { maxMarks: 60, reason: "Same value again, no change" })).body.error.code).toBe("NO_CHANGE");
    const d = (await r.exam.get(base)).body;
    expect(d.inUse).toBe(true);
    expect(d.amendments).toHaveLength(1);
    expect(d.amendments[0]).toMatchObject({ fromVersion: 1, toVersion: 2, before: { maxMarks: 50, weightage: 100 }, after: { maxMarks: 60, weightage: 100 } });
    const trail = await r.admin.get(`/api/v1/marks/audit?assessmentId=${id}&action=ASSESSMENT_AMENDED`);
    expect(trail.body.items).toHaveLength(1);
    await expect(prisma.assessmentAmendment.updateMany({ data: { reason: "rewritten history" } })).rejects.toThrow(/append-only/);
  });

  it("amending after compilation marks the run stale, and published results block amendments", async () => {
    const r = await ready();
    const run = await compile(r);
    expect(run.body.runs[0].state).toBe("COMPILED");
    const am = await r.exam.post(`/api/v1/examinations/assessments/${r.f.assessment.id}/amendments`, { maxMarks: 60, reason: "Board revised the paper total" });
    expect(am.body.staleRuns.map((x: any) => x.id)).toContain(runIdOf(run));
    expect((await r.admin.post(`/api/v1/results/${runIdOf(run)}/advance`, { to: "UNDER_REVIEW" })).status).toBe(200);
    expect((await r.principal.post(`/api/v1/results/${runIdOf(run)}/advance`, { to: "APPROVED" })).body.error.code).toBe("STALE_RESULT_RUN");
  });

  it("each assessment resolves to year → course → stream → semester; list filters work", async () => {
    const r = await ready({ submit: false });
    const cls = await prisma.classGroup.findUniqueOrThrow({ where: { id: r.f.cls.id }, include: { course: true, semester: true } });
    for (const q of [`classGroupId=${cls.id}`, `courseId=${cls.courseId}`, `streamId=${cls.course.streamId}`, `academicYearId=${cls.semester!.academicYearId}`, `semesterId=${cls.semesterId}`, `subjectId=${r.f.subject.id}`]) {
      const l = await r.admin.get(`/api/v1/examinations/assessments?${q}`);
      expect(l.body.items.map((i: any) => i.id), q).toContain(r.f.assessment.id);
    }
    const a = (await r.admin.get(`/api/v1/examinations/assessments?classGroupId=${cls.id}`)).body.items[0];
    expect(a.classGroup.course.stream.code).toBe(`ITEST-S-${r.f.t}`);
    expect(a.semester.academicYear.label).toBe(`ITEST-${r.f.t}`);
    expect((await r.admin.get(`/api/v1/examinations/assessments?courseId=nonexistent`)).body.total).toBe(0);
    expect((await r.admin.get("/api/v1/examinations")).status).toBe(200);
  });

  it("subject must belong to the confirmed curriculum; policy references validated; negative/invalid values rejected", async () => {
    const r = await ready({ submit: false });
    const stream = await prisma.academicStream.findFirstOrThrow({ where: { code: `ITEST-S-${r.f.t}` } });
    const cur = await prisma.curriculumVersion.create({ data: { streamId: stream.id, version: 9, label: "confirmed", status: "CONFIRMED" } });
    await prisma.curriculumSubject.create({ data: { curriculumId: cur.id, semesterId: r.f.semester.id, subjectId: r.f.subject.id, credits: 3 } });
    const other = await prisma.subject.create({ data: { code: `OTH-${tag()}`, name: "not in curriculum", isDemo: true } });
    const et = await prisma.examinationType.findFirstOrThrow({ where: { code: `ITEST-ET-${r.f.t}` } });
    const body = { subjectId: other.id, classGroupId: r.f.cls.id, semesterId: r.f.semester.id, examTypeId: et.id, title: "X", maxMarks: 10, weightage: 5 };
    expect((await r.exam.post("/api/v1/examinations/assessments", body)).body.error.code).toBe("SUBJECT_NOT_IN_CURRICULUM");
    expect((await r.exam.post("/api/v1/examinations/assessments", { ...body, subjectId: r.f.subject.id, policyVersionId: "nope" })).body.error.code).toBe("POLICY_UNAVAILABLE");
    for (const bad of [{ maxMarks: -5 }, { maxMarks: 0 }, { weightage: 0 }, { weightage: -1 }, { weightage: 1001 }, { title: "" }]) expect((await r.exam.post("/api/v1/examinations/assessments", { ...body, subjectId: r.f.subject.id, ...bad })).status, JSON.stringify(bad)).toBe(400);
  });

  it("deadlines: zone-less times are read as IST, explicit zones are honoured, IST labels are returned", async () => {
    expect(parseInstitutional("2031-03-01T10:00")!.toISOString()).toBe("2031-03-01T04:30:00.000Z");
    expect(parseInstitutional("2031-03-01T10:00:00Z")!.toISOString()).toBe("2031-03-01T10:00:00.000Z");
    expect(parseInstitutional("2031-03-01T10:00:00+05:30")!.toISOString()).toBe("2031-03-01T04:30:00.000Z");
    expect(parseInstitutional("2031-03-01")!.toISOString()).toBe("2031-02-28T18:30:00.000Z");
    expect(parseInstitutional("garbage")).toBeNull();
    expect(formatIst(new Date("2031-03-01T04:30:00Z"))).toMatch(/10:00|10\.00/); // 04:30 UTC = 10:00 IST
    const r = await ready({ submit: false });
    const p = await r.exam.patch(`/api/v1/examinations/assessments/${r.f.assessment.id}`, { entryClosesAt: "2031-03-01T10:00", autoLockAt: "2031-03-02T10:00:00Z" });
    expect(p.status).toBe(200);
    expect(p.body.entryClosesAt).toBe("2031-03-01T04:30:00.000Z");
    expect(p.body.entryClosesAtIst).toContain("IST");
    expect(p.body.autoLockAt).toBe("2031-03-02T10:00:00.000Z");
    expect((await r.exam.patch(`/api/v1/examinations/assessments/${r.f.assessment.id}`, { entryClosesAt: "not a date" })).status).toBe(400);
  });

  it("schedules: draft until published, clash detection, reasons for changing a published schedule", async () => {
    const r = await ready({ submit: false });
    const et = await prisma.examinationType.findFirstOrThrow({ where: { code: `ITEST-ET-${r.f.t}` } });
    const mk = (extra: object) => r.exam.post("/api/v1/examination-schedules", { examTypeId: et.id, title: "Paper", classGroupId: r.f.cls.id, subjectId: r.f.subject.id, startsAt: "2090-04-01T09:00", endsAt: "2090-04-01T12:00", venue: "Hall 2", ...extra });
    const s = await mk({});
    expect(s.status).toBe(201);
    expect(s.body.startsAt).toBe("2090-04-01T03:30:00.000Z"); // 09:00 IST
    expect((await mk({ startsAt: "2090-04-01T11:00", endsAt: "2090-04-01T13:00" })).body.error.code).toBe("SCHEDULE_CLASH");
    expect((await mk({ assessmentId: r.f.assessment.id, examTypeId: et.id, subjectId: "other", startsAt: "2090-05-01T09:00", endsAt: "2090-05-01T10:00" })).body.error.code).toBe("ASSESSMENT_MISMATCH");
    const sid = s.body.id;
    expect((await r.instA.get("/api/v1/examination-schedules")).body.items.map((i: any) => i.id)).not.toContain(sid); // not visible until published
    expect((await r.instA.post(`/api/v1/examination-schedules/${sid}/publish`, {})).status).toBe(403);
    expect((await r.exam.post(`/api/v1/examination-schedules/${sid}/publish`, {})).status).toBe(200);
    expect((await r.exam.post(`/api/v1/examination-schedules/${sid}/publish`, {})).status).toBe(409);
    expect((await r.instA.get("/api/v1/examination-schedules")).body.items.map((i: any) => i.id)).toContain(sid);
    expect((await r.exam.patch(`/api/v1/examination-schedules/${sid}`, { venue: "Hall 3" })).body.error.code).toBe("REASON_REQUIRED");
    expect((await r.exam.patch(`/api/v1/examination-schedules/${sid}`, { venue: "Hall 3", reason: "Hall 2 unavailable" })).body.venue).toBe("Hall 3");
    expect((await r.exam.post(`/api/v1/examination-schedules/${sid}/unpublish`, { reason: "Re-timing" })).status).toBe(200);
    expect((await r.instA.get("/api/v1/examination-schedules")).body.items.map((i: any) => i.id)).not.toContain(sid);
  });

  it("weightage and credit read models; spec resource aliases resolve", async () => {
    const r = await ready({ submit: false });
    const w = (await r.admin.get(`/api/v1/assessment-weightages?classGroupId=${r.f.cls.id}`)).body.items[0];
    expect(w.totalWeightage).toBe(100);
    expect(w.balance).toBe("EQUALS_100");
    const c = (await r.admin.get(`/api/v1/subject-credits?subjectId=${r.f.subject.id}`)).body.items[0];
    expect(c.credits).toBe(3);
    expect(c.effective).toBe(true);
    for (const u of ["/examination-types", "/assessments", "/examination-schedules", "/grading-policies/versions", "/result-compilations/status", "/results/status", "/results/review", "/marks/submissions", "/marks/locks", "/marks/corrections", "/marks/absentees"])
      expect((await r.admin.get(`/api/v1${u}`)).status, u).toBe(200);
  });
});

// ───────────────────────── Marks workflow ─────────────────────────
describe("instructor workflow, work queue and status", () => {
  it("work queue is built only from the caller's assignments and tracks progress", async () => {
    const r = await ready({ submit: false });
    const before = (await r.instA.get("/api/v1/faculty/marks-work")).body;
    expect(before.items[0]).toMatchObject({ assessmentId: r.f.assessment.id, rosterSize: 3, entered: 0, missing: 3, nextAction: "ENTER_MARKS" });
    await r.instA.put(`${r.A}/entries`, { entries: r.f.cadets.map((c) => ({ cadetId: c.id, marks: 10 })) });
    expect((await r.instA.get("/api/v1/faculty/marks-work")).body.items[0]).toMatchObject({ entered: 3, drafts: 3, nextAction: "READY_TO_SUBMIT" });
    await r.instA.post(`${r.A}/submit`, {});
    expect((await r.instA.get("/api/v1/faculty/marks-work")).body.items[0]).toMatchObject({ submitted: 3, nextAction: "SUBMITTED" });
    expect((await r.instB.get("/api/v1/faculty/marks-work")).body).toEqual({ assignments: 0, items: [] });
    expect((await r.admin.get("/api/v1/faculty/marks-work")).status).toBe(403); // not an instructor
    const st = (await r.instA.get(`${r.A}/status`)).body;
    expect(st).toMatchObject({ rosterSize: 3, entered: 3, submitted: 3, drafts: 0, complete: true, missing: [] });
    expect(st.submittedAtIst).toContain("IST");
    expect((await r.instB.get(`${r.A}/status`)).status).toBe(403);
    expect((await r.instA.get("/api/v1/marks/submissions")).body.items).toHaveLength(1);
    expect((await r.instB.get("/api/v1/marks/submissions")).body.items).toHaveLength(0);
  });

  it("concurrent saves cannot silently overwrite each other (atomic version check)", async () => {
    const r = await ready({ submit: false });
    await r.instA.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[0]!.id, marks: 5 }] });
    const v = (await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: r.f.assessment.id, cadetId: r.f.cadets[0]!.id } })).version;
    const [a, b] = await Promise.all([1, 2].map((n) => r.instA.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[0]!.id, marks: 10 + n, expectedVersion: v }] })));
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.error.details[0].code).toBe("STALE_VERSION");
    const row = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: r.f.assessment.id, cadetId: r.f.cadets[0]!.id } });
    expect(row.version).toBe(v + 1);
    // two simultaneous first-time saves of the same cadet: the unique constraint admits one
    const [c, d] = await Promise.all([1, 2].map((n) => r.instA.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[1]!.id, marks: 20 + n }] })));
    expect([c.status, d.status].sort()).toEqual([200, 409]);
    expect(await prisma.marksEntry.count({ where: { assessmentId: r.f.assessment.id, cadetId: r.f.cadets[1]!.id } })).toBe(1);
  });
});

describe("marks audit trail", () => {
  it("records every action with previous/new values, actor, role context and reason", async () => {
    const r = await ready();
    const id = r.f.assessment.id;
    const ev = (await r.instA.get(`/api/v1/marks/audit?assessmentId=${id}&pageSize=100`)).body.items as any[];
    const byAction = (a: string) => ev.filter((e) => e.action === a);
    expect(byAction("MARKS_ENTERED")).toHaveLength(3);
    expect(byAction("SUBMITTED")).toHaveLength(3);
    const first = byAction("MARKS_ENTERED").find((e) => e.cadetId === r.f.cadets[0]!.id);
    expect(first).toMatchObject({ previousMarks: null, newMarks: 40, actorUsername: r.f.facultyA.username, actorRoles: "INSTRUCTOR", authContext: "marks.enter+assignment", lockContext: "UNLOCKED" });
    expect(first.atIst).toContain("IST");
    // an update, then a controlled correction
    await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: id } });
    const entry = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: id, cadetId: r.f.cadets[0]!.id } });
    const cor = await r.admin.post("/api/v1/marks/corrections", { marksEntryId: entry.id, newMarks: 42, reason: "Totalling error found on re-check" });
    expect(cor.status).toBe(201);
    const all = (await r.admin.get(`/api/v1/marks/audit?cadetId=${r.f.cadets[0]!.id}&assessmentId=${id}&pageSize=100`)).body.items as any[];
    const requested = all.find((e) => e.action === "CORRECTION_REQUESTED"), applied = all.find((e) => e.action === "CORRECTION_APPLIED");
    expect(requested).toMatchObject({ previousMarks: 40, newMarks: 42, reason: "Totalling error found on re-check", approvalRef: cor.body.correction.id, authContext: "marks.correct" });
    expect(applied).toMatchObject({ previousMarks: 40, newMarks: 42 });
    expect((await r.instB.get(`/api/v1/marks/audit?assessmentId=${id}`)).status).toBe(403);
    expect((await r.instA.get("/api/v1/marks/audit")).status).toBe(400);
    const v = (await r.admin.get(`/api/v1/marks/audit/verify?scopeKey=${id}`)).body;
    expect(v.ok).toBe(true);
    expect(v.checked).toBeGreaterThanOrEqual(8);
    expect((await r.instA.get(`/api/v1/marks/audit/verify?scopeKey=${id}`)).status).toBe(403);
  });

  it("history is immutable in the database and tampering is detected", async () => {
    for (const sql of [`UPDATE "AuditEvent" SET action = 'x'`, `DELETE FROM "AuditEvent"`, `UPDATE "MarksAuditLog" SET "newMarks" = 1`, `DELETE FROM "MarksAuditLog"`, `UPDATE "ResultStateTransition" SET reason = 'x'`, `DELETE FROM "ResultStateTransition"`])
      await expect(prisma.$executeRawUnsafe(sql), sql).rejects.toThrow(/append-only/);

    const r = await ready({ submit: false });
    await r.instA.put(`${r.A}/entries`, { entries: r.f.cadets.map((c) => ({ cadetId: c.id, marks: 10 })) });
    const id = r.f.assessment.id;
    expect((await r.admin.get(`/api/v1/marks/audit/verify?scopeKey=${id}`)).body).toMatchObject({ ok: true, checked: 3 });
    // an administrator with raw SQL access disables the trigger and edits history...
    await prisma.$executeRawUnsafe(`ALTER TABLE "MarksAuditLog" DISABLE TRIGGER "MarksAuditLog_append_only"`);
    try { await prisma.$executeRawUnsafe(`UPDATE "MarksAuditLog" SET "newMarks" = 50 WHERE "scopeKey" = '${id}' AND seq = 2`); }
    finally { await prisma.$executeRawUnsafe(`ALTER TABLE "MarksAuditLog" ENABLE TRIGGER "MarksAuditLog_append_only"`); }
    // ...and the chain exposes it
    const v = (await r.admin.get(`/api/v1/marks/audit/verify?scopeKey=${id}`)).body;
    expect(v.ok).toBe(false);
    expect(v.brokenAtSeq).toBe(2);
  });
});

describe("locking engine", () => {
  it("every scope blocks writes server-side and unlocks with a reason", async () => {
    const r = await ready({ submit: false });
    const cls = await prisma.classGroup.findUniqueOrThrow({ where: { id: r.f.cls.id }, include: { semester: true } });
    const scopes: [string, object][] = [
      ["SUBJECT", { subjectId: r.f.subject.id }], ["CLASS", { classGroupId: r.f.cls.id }], ["SEMESTER", { semesterId: r.f.semester.id }],
      ["ACADEMIC_YEAR", { academicYearId: cls.semester!.academicYearId }], ["COURSE", { courseId: cls.courseId }], ["CLASS_SUBJECT", { classGroupId: r.f.cls.id, subjectId: r.f.subject.id }], ["ASSESSMENT", { assessmentId: r.f.assessment.id }],
    ];
    const ver = async () => (await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: r.f.assessment.id, cadetId: r.f.cadets[0]!.id } })).version;
    const write = async (s: S, marks: number) => s.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[0]!.id, marks, ...(marks === 5 ? {} : { expectedVersion: await ver() }) }] });
    expect((await write(r.instA, 5)).status).toBe(200);
    let n = 6;
    for (const [scope, ids] of scopes) {
      const l = await r.admin.post("/api/v1/marks/locks", { scope, ...ids, reason: `${scope} freeze` });
      expect(l.status, scope).toBe(201);
      expect((await r.admin.post("/api/v1/marks/locks", { scope, ...ids, reason: "again" })).status, `${scope} duplicate`).toBe(409);
      const blocked = await write(r.instA, n);
      expect(blocked.status, scope).toBe(423);
      expect(blocked.body.error.details.source).toBe(scope);
      expect((await write(r.admin, n)).status, `${scope} admin`).toBe(423); // the administrative path honours locks too
      expect((await r.admin.post(`/api/v1/marks/locks/${l.body.lock.id}/unlock`, { reason: `${scope} released by test` })).status).toBe(200);
      expect((await write(r.instA, n)).status, `${scope} after unlock`).toBe(200);
      n++;
    }
    // validation of lock requests
    expect((await r.admin.post("/api/v1/marks/locks", { scope: "COURSE", reason: "missing id" })).status).toBe(400);
    expect((await r.admin.post("/api/v1/marks/locks", { scope: "SUBJECT", subjectId: "ghost", reason: "unknown subject" })).status).toBe(404);
    expect((await r.instA.post("/api/v1/marks/locks", { scope: "GLOBAL", reason: "instructor" })).status).toBe(403);
  });

  it("scheduled locks bite only from their instant; the date-lock and entry window are enforced", async () => {
    const r = await ready({ submit: false });
    const put = (s: S, marks: number) => s.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[2]!.id, marks }] });
    const future = await r.admin.post("/api/v1/marks/locks", { scope: "ASSESSMENT", assessmentId: r.f.assessment.id, effectiveFrom: new Date(Date.now() + 3_600_000).toISOString(), reason: "Lock at deadline" });
    expect(future.status).toBe(201);
    expect(future.body.lock.effectiveFromIst).toContain("IST");
    expect((await put(r.instA, 7)).status).toBe(200); // not yet in force
    await r.admin.post(`/api/v1/marks/locks/${future.body.lock.id}/unlock`, { reason: "re-schedule the lock" });
    const past = await r.admin.post("/api/v1/marks/locks", { scope: "ASSESSMENT", assessmentId: r.f.assessment.id, effectiveFrom: new Date(Date.now() - 60_000).toISOString(), reason: "Deadline passed" });
    const blocked = await r.instA.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[2]!.id, marks: 8, expectedVersion: 1 }] });
    expect(blocked.status).toBe(423);
    await r.admin.post(`/api/v1/marks/locks/${past.body.lock.id}/unlock`, { reason: "lock test complete" });
    // closed entry window: instructor refused, administrative entry still permitted (but never past a lock)
    await prisma.assessment.update({ where: { id: r.f.assessment.id }, data: { entryClosesAt: new Date(Date.now() - 1000) } });
    const w = await r.instA.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[2]!.id, marks: 9, expectedVersion: 1 }] });
    expect(w.status).toBe(423);
    expect(w.body.error.details.source).toBe("WINDOW");
    expect((await r.admin.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[2]!.id, marks: 9, expectedVersion: 1 }] })).status).toBe(200);
    // automatic date lock
    await prisma.assessment.update({ where: { id: r.f.assessment.id }, data: { autoLockAt: new Date(Date.now() - 1000) } });
    expect((await r.admin.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[2]!.id, marks: 10, expectedVersion: 2 }] })).status).toBe(423);
  });

  it("unlock can require an approval reference (deployment setting) and records it", async () => {
    const r = await ready({ submit: false });
    const l = await r.admin.post("/api/v1/marks/locks", { scope: "ASSESSMENT", assessmentId: r.f.assessment.id, reason: "Exam cell freeze", approvalRef: "ORDER-1" });
    await prisma.systemSetting.update({ where: { key: "marks.unlock.requires_approval_ref" }, data: { value: true } });
    try {
      expect((await r.admin.post(`/api/v1/marks/locks/${l.body.lock.id}/unlock`, { reason: "release requested" })).body.error.code).toBe("APPROVAL_REF_REQUIRED");
      const u = await r.admin.post(`/api/v1/marks/locks/${l.body.lock.id}/unlock`, { reason: "release requested", approvalRef: "ORDER-2" });
      expect(u.status).toBe(200);
      expect(u.body.lock.unlockApprovalRef).toBe("ORDER-2");
    } finally { await prisma.systemSetting.update({ where: { key: "marks.unlock.requires_approval_ref" }, data: { value: false } }); }
    const trail = (await r.admin.get(`/api/v1/marks/audit?assessmentId=${r.f.assessment.id}`)).body.items.map((e: any) => `${e.action}:${e.approvalRef}`);
    expect(trail).toEqual(expect.arrayContaining(["LOCKED:ORDER-1", "UNLOCKED:ORDER-2"]));
  });

  it("a lock cannot be created while a marks write is in flight: lock creation waits for the writer (race guard)", async () => {
    const r = await ready({ submit: false });
    let writerDone = 0;
    const writer = prisma.$transaction(async (tx) => { await acquireWriteGuard(tx); await sleep(900); writerDone = Date.now(); }, { timeout: 10_000 });
    await sleep(200);
    const t0 = Date.now();
    const res = await r.admin.post("/api/v1/marks/locks", { scope: "ASSESSMENT", assessmentId: r.f.assessment.id, reason: "race guard test" });
    const lockDone = Date.now();
    await writer;
    expect(res.status).toBe(201);
    expect(lockDone).toBeGreaterThanOrEqual(writerDone);
    expect(lockDone - t0).toBeGreaterThan(400); // it really did wait
  });
});

describe("absentee and ATC handling", () => {
  it("never becomes zero: unresolved cases block approval; resolution needs NDA-configured codes", async () => {
    const r = await ready({ absentFirst: true });
    const cad0 = r.f.cadets[0]!.id;
    const abs = (await r.instA.get(`/api/v1/marks/absentees?assessmentId=${r.f.assessment.id}`)).body.items;
    expect(abs).toHaveLength(1);
    expect(abs[0]).toMatchObject({ kind: "ABSENT", resolutionStatus: "PENDING" });
    // 1) compile with the absence unresolved
    const c1 = await compile(r);
    const run1 = runIdOf(c1);
    expect(c1.body.runs[0].validation.blocking).toBeGreaterThanOrEqual(1);
    const res1 = await prisma.subjectResult.findFirstOrThrow({ where: { runId: run1, cadetId: cad0 } });
    expect(res1.incomplete).toBe(true);
    expect(res1.percent).toBeNull();           // not zero
    expect(res1.reason).toMatch(/treatment not configured/);
    expect(c1.body.runs[0].isFinalizable).toBe(false);
    const v1 = (await r.admin.get(`/api/v1/results/${run1}/validation`)).body.report;
    expect(v1.issues.find((i: any) => i.code === "ABSENCE_UNRESOLVED")).toMatchObject({ severity: "BLOCKING", blocksCompile: false, count: 1 });
    // 2) no treatment codes configured by NDA yet → cannot resolve
    const recId = abs[0].id;
    expect((await r.admin.post(`/api/v1/marks/absentees/${recId}/resolve`, { treatmentCode: "EXC", note: "approved by board" })).body.error.code).toBe("POLICY_BLOCKED");
    await prisma.systemSetting.update({ where: { key: "absentee.treatment_codes" }, data: { value: ["EXC"] } });
    try {
      expect((await r.admin.post(`/api/v1/marks/absentees/${recId}/resolve`, { treatmentCode: "NOPE", note: "approved by board" })).body.error.code).toBe("UNKNOWN_TREATMENT");
      expect((await r.instA.post(`/api/v1/marks/absentees/${recId}/resolve`, { treatmentCode: "EXC", note: "instructor attempt" })).status).toBe(403);
      expect((await r.admin.post(`/api/v1/marks/absentees/${recId}/resolve`, { treatmentCode: "EXC", note: "approved by board" })).body.resolutionStatus).toBe("RESOLVED");
      // 3) resolved, but the policy has no mapping for the code → still blocking, still not zero
      const c2 = await compile(r, { replaceRunId: run1 });
      expect(c2.body.runs[0].version).toBe(2);
      const v2 = (await r.admin.get(`/api/v1/results/${runIdOf(c2)}/validation`)).body.report;
      expect(v2.issues.map((i: any) => i.code)).toContain("TREATMENT_NOT_MAPPED");
      expect(v2.issues.map((i: any) => i.code)).not.toContain("ABSENCE_UNRESOLVED");
      // 4) a policy that maps the code to an action (test value) → calculated, finalizable
      const pv2 = await policy(`P2B-${r.f.t}`, { config: { absenceTreatments: { EXC: { action: "AWARD_PERCENT", percent: 50 } } } });
      const c3 = await compile(r, { replaceRunId: runIdOf(c2) }, pv2);
      const row = await prisma.subjectResult.findFirstOrThrow({ where: { runId: runIdOf(c3), cadetId: cad0 } });
      expect(Number(row.percent)).toBe(50);
      expect(row.grade).toBe("P");
      expect((row.explanation as any).assessments[0]).toMatchObject({ absence: "ABSENT", treatment: "AWARD_PERCENT:50", counted: true });
      expect(c3.body.runs[0].isFinalizable).toBe(true);
      const trail = (await r.admin.get(`/api/v1/marks/audit?assessmentId=${r.f.assessment.id}&action=ABSENCE_RESOLVED`)).body.items;
      expect(trail).toHaveLength(1);
    } finally { await prisma.systemSetting.update({ where: { key: "absentee.treatment_codes" }, data: { value: [] } }); }
  });
});

// ───────────────────────── Grading policies ─────────────────────────
describe("grading policy configuration", () => {
  const def = (code: string, over: object = {}) => ({ policyCode: code, name: "P2 test policy (not NDA)", roundingDecimals: 2, roundingMode: "HALF_UP", bands: BANDS, authority: "Test fixture authority", ...over });

  it("validates bands (overlap, gaps, duplicates, zero band) and rejects invalid definitions with details", async () => {
    const r = await ready({ submit: false });
    const post = (over: object) => r.admin.post("/api/v1/grading-policies/versions", def(`V-${tag()}`, over));
    const codes = (res: any) => res.body.error.details.errors.map((e: any) => e.code);
    expect(codes(await post({ bands: [{ grade: "F", minPercent: 0, maxPercent: 50, gradePoint: 0, isPass: false }, { grade: "P", minPercent: 50, maxPercent: 100, gradePoint: 1, isPass: true }] }))).toContain("OVERLAP");
    expect(codes(await post({ bands: [{ grade: "F", minPercent: 0, maxPercent: 39, gradePoint: 0, isPass: false }, { grade: "P", minPercent: 40, maxPercent: 100, gradePoint: 1, isPass: true }] }))).toContain("GAP");
    expect(codes(await post({ bands: [{ grade: "P", minPercent: 0, gradePoint: 1, isPass: true }, { grade: "P", minPercent: 40, gradePoint: 1, isPass: true }] }))).toContain("DUPLICATE_GRADE");
    expect(codes(await post({ bands: [{ grade: "A", minPercent: 40, gradePoint: 1, isPass: true }] }))).toContain("NO_ZERO_BAND");
    expect(codes(await post({ mode: "RELATIVE", config: { relative: { method: "X" } } }))).toContain("RELATIVE_CONFIG");
    expect(codes(await post({ config: { absenceTreatments: { BAD: { action: "ZERO" } } } }))).toContain("ABSENCE_TREATMENT_INVALID");
    expect((await post({ effectiveFrom: "2030-02-01", effectiveTo: "2030-01-01" })).status).toBe(400);
    expect((await r.instA.post("/api/v1/grading-policies/versions", def("X-1"))).status).toBe(403);
    const ok = await post({ bands: [{ grade: "F", minPercent: 0, maxPercent: 39.99, gradePoint: 0, isPass: false }, { grade: "P", minPercent: 40, maxPercent: 100, gradePoint: 1, isPass: true }], effectiveFrom: "2030-01-01" });
    expect(ok.status).toBe(201);
    expect(ok.body.effectiveFromIst).toContain("IST");
  });

  it("versions are sequential; drafts are editable; confirmed and retired versions are immutable history", async () => {
    const r = await ready({ submit: false });
    const code = `VER-${tag()}`;
    const v1 = (await r.admin.post("/api/v1/grading-policies/versions", def(code))).body, v2 = (await r.admin.post("/api/v1/grading-policies/versions", def(code))).body;
    expect([v1.version, v2.version]).toEqual([1, 2]);
    const edited = await r.admin.patch(`/api/v1/grading-policies/versions/${v1.id}`, { bands: [{ grade: "F", minPercent: 0, gradePoint: 0, isPass: false }, { grade: "P", minPercent: 45, gradePoint: 1, isPass: true }], reason: "Per board minutes (test)" });
    expect(edited.body.bands.find((b: any) => b.grade === "P").minPercent).toBe(45);
    expect((await r.admin.patch(`/api/v1/grading-policies/versions/${v1.id}`, { bands: [{ grade: "P", minPercent: 40, gradePoint: 1, isPass: true }], reason: "Missing zero band" })).status).toBe(422);
    expect((await r.admin.post(`/api/v1/grading-policies/versions/${v1.id}/validate`, {})).body).toMatchObject({ valid: true, finalizable: false });
    expect((await r.admin.post(`/api/v1/grading-policies/versions/${v1.id}/confirm`, { reason: "Approved by the academic board (test)" })).status).toBe(200);
    expect((await r.admin.patch(`/api/v1/grading-policies/versions/${v1.id}`, { roundingDecimals: 1, reason: "Trying to edit history" })).body.error.code).toBe("POLICY_IMMUTABLE");
    expect((await r.admin.post(`/api/v1/grading-policies/versions/${v1.id}/validate`, {})).body.finalizable).toBe(true);
    // retire: a retired policy cannot start new compilations, existing results keep their snapshot
    expect((await r.admin.post(`/api/v1/grading-policies/versions/${v1.id}/retire`, { reason: "Superseded by v2 (test)" })).body.status).toBe("RETIRED");
    const blocked = await compile(r, {}, v1);
    expect(blocked.status).toBe(422);
    expect(blocked.body.error.code).toBe("POLICY_UNAVAILABLE");
    expect((await r.admin.get(`/api/v1/grading-policies/versions/${v1.id}`)).body.validation.valid).toBe(true);
  });

  it("a compilation records the exact policy version(s) used, per run and per subject result", async () => {
    const r = await ready();
    const c = await compile(r);
    const run = await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: runIdOf(c) } });
    expect(run.policyVersionId).toBe(r.pv.id);
    expect(run.allPoliciesConfirmed).toBe(true);
    const snap = run.snapshot as any;
    expect(snap.policies).toHaveLength(1);
    expect(snap.policies[0]).toMatchObject({ id: r.pv.id, version: 1, status: "CONFIRMED" });
    expect(snap.policies[0].bands).toHaveLength(2);
    const rows = await prisma.subjectResult.findMany({ where: { runId: run.id } });
    expect(rows.every((x) => x.policyVersionId === r.pv.id)).toBe(true);
  });

  it("subject-specific policy assignments override the run default; clashes are refused", async () => {
    const r = await ready();
    const special = await policy(`SPEC-${r.f.t}`, { bands: [{ grade: "X", minPercent: 70, gradePoint: 9, isPass: true }, { grade: "Y", minPercent: 0, gradePoint: 1, isPass: false }] });
    const a = await r.admin.post("/api/v1/grading-policies/assignments", { policyVersionId: special.id, subjectId: r.f.subject.id, reason: "Subject graded under its own scheme (test)" });
    expect(a.status).toBe(201);
    expect((await r.admin.post("/api/v1/grading-policies/assignments", { policyVersionId: special.id, subjectId: r.f.subject.id, reason: "duplicate scope" })).body.error.code).toBe("ASSIGNMENT_CLASH");
    expect((await r.admin.post("/api/v1/grading-policies/assignments", { policyVersionId: special.id, reason: "no scope at all" })).status).toBe(400);
    const c = await compile(r);
    const rows = await prisma.subjectResult.findMany({ where: { runId: runIdOf(c) }, orderBy: { cadetId: "asc" } });
    expect(rows.every((x) => x.policyVersionId === special.id)).toBe(true);
    expect(rows.map((x) => x.grade).sort()).toEqual(["X", "X", "Y"]); // 80%, 60%, 90% under the subject policy (X needs 70)
  });

  it("with NO applicable policy compilation is refused with a configuration-required response and nothing is graded", async () => {
    const r = await ready();
    const c = await compile(r, {}, null);
    expect(c.status).toBe(422);
    expect(c.body.error.code).toBe("POLICY_CONFIGURATION_REQUIRED");
    const run = c.body.error.details.runs[0];
    expect(run.state).toBe("VALIDATION_FAILED");
    expect(run.blockedBy.map((x: any) => x.code)).toContain("POLICY_MISSING");
    expect(await prisma.subjectResult.count({ where: { runId: run.id } })).toBe(0);
  });

  it("relative grading is architecture only: configured but unimplemented ⇒ structured refusal, no grades manufactured", async () => {
    const r = await ready();
    const m = (await r.admin.get("/api/v1/grading-policies/relative-methods")).body;
    expect(m.registeredMethods).toEqual([]);
    const rel = await policy(`REL-${r.f.t}`, { mode: "RELATIVE", config: { relative: { method: "NDA_METHOD_TBD", comparisonGroup: "CLASS", minPopulation: 2 } } });
    const c = await compile(r, {}, rel);
    expect(c.status).toBe(422);
    expect(c.body.error.code).toBe("POLICY_CONFIGURATION_REQUIRED");
    const run = c.body.error.details.runs[0];
    expect(run.blockedBy.find((x: any) => x.code === "RELATIVE_NOT_READY").message).toMatch(/No implementation is registered/);
    expect(await prisma.subjectResult.count({ where: { runId: run.id } })).toBe(0);
    const incomplete = await policy(`REL2-${r.f.t}`, { mode: "RELATIVE", config: {} });
    const c2 = await compile(r, { replaceRunId: undefined }, incomplete);
    expect(c2.body.error.details.runs[0].blockedBy.map((x: any) => x.code)).toContain("RELATIVE_NOT_READY");
  });

  it("calculation is deterministic and explainable; the same inputs give the same results and hash", async () => {
    const r = await ready({ marks: [33.33, 16.67, 49.99] });
    const c1 = await compile(r);
    const c2 = await compile(r, { replaceRunId: runIdOf(c1) });
    const [a, b] = [runIdOf(c1), runIdOf(c2)];
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: a } })).snapshot).toMatchObject({ inputHash: ((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: b } })).snapshot as any).inputHash });
    const rows = async (id: string) => (await prisma.subjectResult.findMany({ where: { runId: id }, orderBy: { cadetId: "asc" } })).map((x) => [x.cadetId, Number(x.percent), x.grade]);
    expect(await rows(a)).toEqual(await rows(b));
    const ex = (await r.admin.get(`/api/v1/results/${b}/explain?cadetId=${r.f.cadets[0]!.id}`)).body.items[0];
    expect(ex.percent).toBe(66.66); // 33.33/50 exactly, rounded HALF_UP to 2 dp
    expect(ex.explanation.weightedPercentExact).toBe("66.66");
    expect(ex.explanation.assessments[0]).toMatchObject({ obtained: 33.33, max: 50, weightage: 100, counted: true });
    expect(ex.policy).toMatchObject({ id: r.pv.id, status: "CONFIRMED" });
  });
});

// ───────────────────────── Compilation & lifecycle ─────────────────────────
describe("compilation validation report", () => {
  it("classifies problems (blocking / warning / info) and separates 'cannot compile' from 'cannot approve'", async () => {
    const r = await ready({ submit: false });
    await r.instA.put(`${r.A}/entries`, { entries: [{ cadetId: r.f.cadets[0]!.id, marks: 10 }, { cadetId: r.f.cadets[1]!.id, marks: 20 }] }); // 2 drafts, 1 cadet blank
    const v = await r.admin.post("/api/v1/results/validate", { classGroupId: r.f.cls.id, semesterId: r.f.semester.id, policyVersionId: r.pv.id });
    expect(v.status).toBe(200);
    const rep = v.body.reports[0];
    const by = (c: string) => rep.issues.find((i: any) => i.code === c);
    expect(by("UNSUBMITTED_MARKS")).toMatchObject({ severity: "BLOCKING", blocksCompile: false, count: 2 });
    expect(by("MISSING_MARKS")).toMatchObject({ severity: "BLOCKING", blocksCompile: false, count: 1 });
    expect(by("MARKS_NOT_LOCKED").severity).toBe("WARNING");
    expect(by("ENROLLMENT_MISSING").severity).toBe("WARNING");
    expect(rep).toMatchObject({ canCompile: true, canApprove: false });
    expect(rep.summary.blocking).toBeGreaterThanOrEqual(2);
    expect(rep.generatedAtIst).toContain("IST");
    // severities are configurable: only NDA-confirmed rules decide what blocks
    await prisma.systemSetting.update({ where: { key: "compilation.severity_overrides" }, data: { value: { ENROLLMENT_MISSING: "INFO", MARKS_NOT_LOCKED: "BLOCKING" } } });
    try {
      const v2 = (await r.admin.post("/api/v1/results/validate", { classGroupId: r.f.cls.id, semesterId: r.f.semester.id, policyVersionId: r.pv.id })).body.reports[0];
      expect(v2.issues.find((i: any) => i.code === "ENROLLMENT_MISSING").severity).toBe("INFO");
      expect(v2.issues.find((i: any) => i.code === "MARKS_NOT_LOCKED").severity).toBe("BLOCKING");
    } finally { await prisma.systemSetting.update({ where: { key: "compilation.severity_overrides" }, data: { value: {} } }); }
  });

  it("structural problems block compilation itself: credits, weightage >100, policy, invalid scores", async () => {
    const r = await ready();
    const et = await prisma.examinationType.findFirstOrThrow({ where: { code: `ITEST-ET-${r.f.t}` } });
    const nocredit = await prisma.subject.create({ data: { code: `NC-${tag()}`, name: "no credit", isDemo: true } });
    await prisma.assessment.create({ data: { subjectId: nocredit.id, classGroupId: r.f.cls.id, semesterId: r.f.semester.id, examTypeId: et.id, title: "NC", maxMarks: 10, weightage: 100, status: "OPEN", isDemo: true } });
    await prisma.assessment.create({ data: { subjectId: r.f.subject.id, classGroupId: r.f.cls.id, semesterId: r.f.semester.id, examTypeId: et.id, title: "Extra", maxMarks: 10, weightage: 10, status: "OPEN", isDemo: true } }); // 110 total
    await prisma.marksEntry.updateMany({ where: { assessmentId: r.f.assessment.id, cadetId: r.f.cadets[0]!.id }, data: { marks: 999 } }); // out of range
    const rep = (await r.admin.post("/api/v1/results/validate", { classGroupId: r.f.cls.id, semesterId: r.f.semester.id })).body.reports[0];
    const codes = rep.issues.filter((i: any) => i.blocksCompile).map((i: any) => i.code);
    expect(codes).toEqual(expect.arrayContaining(["CREDITS_MISSING", "WEIGHTAGE_OVER_100", "POLICY_MISSING", "INVALID_SCORE"]));
    expect(rep.canCompile).toBe(false);
    expect(rep.issues.find((i: any) => i.code === "NO_FACULTY_ASSIGNMENT").subjectCode).toBe(nocredit.code);
    expect((await r.instA.post("/api/v1/results/validate", { classGroupId: r.f.cls.id })).status).toBe(403);
    expect((await r.admin.post("/api/v1/results/validate", { classGroupId: "ghost" })).status).toBe(404);
    expect((await r.admin.post("/api/v1/results/validate", {})).status).toBe(400);
    expect((await r.admin.post("/api/v1/results/validate", { courseId: (await prisma.classGroup.findUniqueOrThrow({ where: { id: r.f.cls.id } })).courseId })).body.reports).toHaveLength(1);
  });
});

describe("compilation runs: jobs, duplicates, idempotency, authorization", () => {
  it("async job reports progress and finishes in a recorded state", async () => {
    const r = await ready();
    const c = await compile(r, { async: true });
    expect(c.status).toBe(202);
    const id = runIdOf(c);
    const done: any = await until(async () => { const s = (await r.admin.get(`/api/v1/results/${id}/status`)).body; return s.done ? s : false; });
    expect(done.state).toBe("COMPILED");
    expect(done.progressPct).toBe(100);
    expect(done.failed).toBe(false);
    const tr = (await r.admin.get(`/api/v1/results/${id}/transitions`)).body.items.map((t: any) => t.toState);
    expect(tr).toEqual(["VALIDATING", "COMPILING", "COMPILED"]);
  });

  it("one live run per scope: duplicates refused, replacement supersedes, replays are idempotent, races serialise", async () => {
    const r = await ready();
    const key = `p2-${tag()}-${tag()}`;
    const first = await r.admin.post("/api/v1/results", { classGroupId: r.f.cls.id, semesterId: r.f.semester.id, policyVersionId: r.pv.id, idempotencyKey: key });
    expect(first.status).toBe(201);
    const replay = await r.admin.post("/api/v1/results", { classGroupId: r.f.cls.id, semesterId: r.f.semester.id, policyVersionId: r.pv.id, idempotencyKey: key });
    expect([replay.status, replay.body.runs[0].id, replay.body.replayed]).toEqual([200, runIdOf(first), true]);
    const dup = await compile(r);
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("ACTIVE_RUN_EXISTS");
    const second = await compile(r, { replaceRunId: runIdOf(first) });
    expect(second.status).toBe(201);
    expect(second.body.runs[0].version).toBe(2);
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: runIdOf(first) } })).state).toBe("SUPERSEDED");
    const t = await prisma.resultStateTransition.findFirstOrThrow({ where: { runId: runIdOf(first), toState: "SUPERSEDED" } });
    expect(t.reason).toMatch(/Replaced by a new compilation/);
    expect((await compile(r, { replaceRunId: "ghost" })).status).toBe(409);
    // a SUPERSEDED run is terminal
    expect((await r.admin.post(`/api/v1/results/${runIdOf(first)}/advance`, { to: "UNDER_REVIEW" })).status).toBe(409);
    // two simultaneous requests for a fresh scope: exactly one wins
    const r2 = await ready();
    const [x, y] = await Promise.all([compile(r2), compile(r2)]);
    expect([x.status, y.status].sort()).toEqual([201, 409]);
    expect(await prisma.resultCompilationRun.count({ where: { scopeKey: `${r2.f.cls.id}:${r2.f.semester.id}` } })).toBe(1);
  });

  it("only authorised roles compile or validate; reviewers see the queue", async () => {
    const r = await ready();
    for (const who of [r.instA, r.tech, r.exam, r.principal]) expect((await who.post("/api/v1/results", { classGroupId: r.f.cls.id, semesterId: r.f.semester.id, policyVersionId: r.pv.id, idempotencyKey: `p2-${tag()}-x` })).status).toBe(403);
    expect((await r.admin.get("/api/v1/results/status")).status).toBe(200);
    expect((await r.tech.get("/api/v1/results/status")).status).toBe(403);
    expect((await request(app).get("/api/v1/results/review")).status).toBe(401);
    await compile(r);
    expect((await r.principal.get("/api/v1/results/review")).body.items.length).toBeGreaterThanOrEqual(1);
    expect((await r.instA.get("/api/v1/results/review")).status).toBe(403);
  });

  it("interrupted jobs are marked FAILED visibly, never left running or reported as success", async () => {
    const r = await ready({ submit: false });
    const stuck = await prisma.resultCompilationRun.create({ data: { scopeLabel: "stuck", classGroupId: r.f.cls.id, semesterId: r.f.semester.id, scopeKey: `${r.f.cls.id}:${r.f.semester.id}`, state: "COMPILING", snapshotHash: "x", snapshot: {}, idempotencyKey: `stuck-${tag()}`, startedById: r.f.facultyA.userId, startedAt: new Date(Date.now() - 3_600_000) } });
    expect(await recoverInterruptedRuns(60_000)).toBeGreaterThanOrEqual(1);
    const after = await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: stuck.id } });
    expect(after.state).toBe("FAILED");
    expect(after.error).toMatch(/Interrupted/);
    expect(await prisma.resultStateTransition.count({ where: { runId: stuck.id, toState: "FAILED" } })).toBe(1);
    expect(await prisma.auditEvent.count({ where: { action: "results.compile_interrupted", entityId: stuck.id } })).toBe(1);
  });
});

describe("review, moderation-ready records and approval gates", () => {
  it("no state can be skipped; approval needs complete, current, confirmed results from a different person", async () => {
    const r = await ready();
    const id = runIdOf(await compile(r));
    const adv = (s: S, to: string, extra: object = {}) => s.post(`/api/v1/results/${id}/advance`, { to, ...extra });
    expect((await adv(r.principal, "APPROVED")).body.error.code).toBe("ILLEGAL_TRANSITION"); // COMPILED → APPROVED
    expect((await adv(r.admin, "PUBLISHED")).body.error.code).toBe("ILLEGAL_TRANSITION");
    expect((await adv(r.instA, "UNDER_REVIEW")).status).toBe(403);
    expect((await adv(r.admin, "MODERATION_PENDING")).status).toBe(400); // only via the moderation workflow
    expect((await adv(r.admin, "COMPILED")).status).toBe(400); // needs a note
    expect((await adv(r.admin, "UNDER_REVIEW")).status).toBe(200);
    // moderation-ready record
    const el = (await r.principal.get("/api/v1/moderation/eligible")).body.items.find((e: any) => e.runId === id);
    expect(el).toMatchObject({ allPoliciesConfirmed: true, blocking: 0 });
    expect(el.snapshotHash).toMatch(/^[0-9a-f]{64}$/);
    expect(el.policies[0].id).toBe(r.pv.id);
    // approve (principal ≠ compiler)
    expect((await adv(r.principal, "APPROVED")).status).toBe(200);
    const tr = (await r.principal.get(`/api/v1/results/${id}/transitions`)).body.items;
    expect(tr.map((t: any) => t.toState)).toEqual(["VALIDATING", "COMPILING", "COMPILED", "UNDER_REVIEW", "APPROVED"]);
    expect(tr[4]).toMatchObject({ actorId: expect.any(String), approvalRef: expect.any(String), resultVersion: 1 });
    expect((await r.admin.get(`/api/v1/results/${id}`)).body.transitions).toHaveLength(5);
  });

  it("unresolved blocking issues stop approval even under a confirmed policy", async () => {
    const r = await ready({ absentFirst: true });
    const id = runIdOf(await compile(r));
    await r.admin.post(`/api/v1/results/${id}/advance`, { to: "UNDER_REVIEW" });
    const res = await r.principal.post(`/api/v1/results/${id}/advance`, { to: "APPROVED" });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("BLOCKING_ISSUES");
    expect(res.body.error.details.blocking.map((b: any) => b.code)).toContain("ABSENCE_UNRESOLVED");
  });

  it("a change after compilation makes the run stale until it is recompiled", async () => {
    const r = await ready();
    const first = runIdOf(await compile(r));
    await r.admin.post(`/api/v1/results/${first}/advance`, { to: "UNDER_REVIEW" });
    const entry = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: r.f.assessment.id, cadetId: r.f.cadets[0]!.id } });
    expect((await r.admin.post("/api/v1/marks/corrections", { marksEntryId: entry.id, newMarks: 41, reason: "Re-check found a missed mark" })).status).toBe(201);
    const stale = await r.principal.post(`/api/v1/results/${first}/advance`, { to: "APPROVED" });
    expect(stale.body.error.code).toBe("STALE_RESULT_RUN");
    const second = runIdOf(await compile(r, { replaceRunId: first }));
    await r.admin.post(`/api/v1/results/${second}/advance`, { to: "UNDER_REVIEW" });
    expect((await r.principal.post(`/api/v1/results/${second}/advance`, { to: "APPROVED" })).status).toBe(200);
    expect(Number((await prisma.subjectResult.findFirstOrThrow({ where: { runId: second, cadetId: r.f.cadets[0]!.id } })).percent)).toBe(82); // 41/50
  });

  it("moderation can be made mandatory before approval (deployment setting)", async () => {
    const r = await ready();
    const id = runIdOf(await compile(r));
    await r.admin.post(`/api/v1/results/${id}/advance`, { to: "UNDER_REVIEW" });
    await prisma.systemSetting.update({ where: { key: "results.moderation_required" }, data: { value: true } });
    try {
      expect((await r.principal.post(`/api/v1/results/${id}/advance`, { to: "APPROVED" })).body.error.code).toBe("MODERATION_REQUIRED");
      const m = await r.admin.post("/api/v1/moderation/requests", { runId: id, rationale: "Required moderation before approval" });
      expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id } })).state).toBe("MODERATION_PENDING");
      expect((await r.principal.post(`/api/v1/results/${id}/advance`, { to: "APPROVED" })).body.error.code).toBe("ILLEGAL_TRANSITION");
      expect((await r.principal.post(`/api/v1/moderation/requests/${m.body.id}/decide`, { decision: "NO_CHANGE", detail: "No adjustment required" })).status).toBe(200);
      expect((await r.principal.post(`/api/v1/results/${id}/advance`, { to: "APPROVED" })).status).toBe(200);
    } finally { await prisma.systemSetting.update({ where: { key: "results.moderation_required" }, data: { value: false } }); }
  });

  it("refer-back returns the run to COMPILED for recompilation", async () => {
    const r = await ready();
    const id = runIdOf(await compile(r));
    await r.admin.post(`/api/v1/results/${id}/advance`, { to: "UNDER_REVIEW" });
    const m = await r.admin.post("/api/v1/moderation/requests", { runId: id, rationale: "Concern about one subject's spread" });
    await r.principal.post(`/api/v1/moderation/requests/${m.body.id}/decide`, { decision: "REFER_BACK", detail: "Recompile after re-check" });
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id } })).state).toBe("COMPILED");
  });
});

describe("publication keeps history", () => {
  it("a newer published version supersedes the old one without altering it; cadets see the current version", async () => {
    const r = await ready();
    const v1 = runIdOf(await compile(r));
    await r.admin.post(`/api/v1/results/${v1}/advance`, { to: "UNDER_REVIEW" });
    await r.principal.post(`/api/v1/results/${v1}/advance`, { to: "APPROVED" });
    expect((await r.admin.post(`/api/v1/results/${v1}/advance`, { to: "PUBLISHED" })).status).toBe(200);
    const before = (await prisma.subjectResult.findMany({ where: { runId: v1 }, orderBy: { cadetId: "asc" } })).map((x) => [x.cadetId, Number(x.percent), x.grade]);
    // published marks are protected; a recompile is a NEW version that coexists with the published one
    const entry = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: r.f.assessment.id, cadetId: r.f.cadets[0]!.id } });
    expect((await r.admin.post("/api/v1/marks/corrections", { marksEntryId: entry.id, newMarks: 41, reason: "Late correction request" })).body.error.code).toBe("PUBLISHED_DEPENDENCY");
    expect((await r.exam.post(`/api/v1/examinations/assessments/${r.f.assessment.id}/amendments`, { maxMarks: 60, reason: "Late change request" })).body.error.code).toBe("PUBLISHED_DEPENDENCY");
    const v2 = runIdOf(await compile(r));
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: v2 } })).version).toBe(2);
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: v1 } })).state).toBe("PUBLISHED"); // untouched while v2 is only compiled
    await r.admin.post(`/api/v1/results/${v2}/advance`, { to: "UNDER_REVIEW" });
    await r.principal.post(`/api/v1/results/${v2}/advance`, { to: "APPROVED" });
    expect((await r.admin.post(`/api/v1/results/${v2}/advance`, { to: "PUBLISHED" })).status).toBe(200);
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: v1 } })).state).toBe("SUPERSEDED");
    expect((await prisma.subjectResult.findMany({ where: { runId: v1 }, orderBy: { cadetId: "asc" } })).map((x) => [x.cadetId, Number(x.percent), x.grade])).toEqual(before); // history untouched
    const pubs = await prisma.resultPublication.findMany({ where: { run: { scopeKey: `${r.f.cls.id}:${r.f.semester.id}` } }, orderBy: { version: "asc" } });
    expect(pubs.map((p) => p.version)).toEqual([1, 2]);
    expect(pubs[1]!.supersedesId).toBe(pubs[0]!.id);
    expect(await prisma.resultPublicationVersion.count({ where: { publicationId: { in: pubs.map((p) => p.id) } } })).toBe(6); // both versions retained
    const trans = (await r.admin.get(`/api/v1/results/${v1}/transitions`)).body.items.map((t: any) => t.toState);
    expect(trans.slice(-2)).toEqual(["PUBLISHED", "SUPERSEDED"]);
    // cadet portal: marks the old publication as superseded
    const acct = await r.admin.post(`/api/v1/cadets/${r.f.cadets[0]!.id}/portal-account`, {});
    const cad = await login(acct.body.username, acct.body.temporaryPassword);
    await cad.post("/api/v1/auth/change-password", { currentPassword: acct.body.temporaryPassword, newPassword: "Cadet-Passw0rd!x9" });
    const mine = (await (await login(acct.body.username, "Cadet-Passw0rd!x9")).get("/api/v1/portal/results")).body.results;
    expect(mine.map((x: any) => [x.version, x.current, x.superseded])).toEqual([[2, true, false], [1, false, true]]);
  });
});


describe("RBAC upgrades", () => {
  it("a permission introduced by a new release is granted to default roles once; later admin removal is respected", async () => {
    const PERM = "marks.resolve_absentee";
    const role = await prisma.role.findUniqueOrThrow({ where: { code: "RESULT_ADMIN" } });
    const perm = await prisma.permission.findUniqueOrThrow({ where: { code: PERM } });
    const link = { roleId_permissionId: { roleId: role.id, permissionId: perm.id } };
    // simulate "this release just introduced the permission": not granted, not yet recorded as offered
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id, permissionId: perm.id } });
    const tracker = await prisma.systemSetting.findUniqueOrThrow({ where: { key: "rbac.offered_permissions" } });
    await prisma.systemSetting.update({ where: { key: "rbac.offered_permissions" }, data: { value: (tracker.value as string[]).filter((p) => p !== PERM) } });
    await syncRbac();
    expect(await prisma.rolePermission.findUnique({ where: link })).not.toBeNull();
    // an administrator deliberately removes it: the next startup must NOT put it back
    await prisma.rolePermission.delete({ where: link });
    await syncRbac();
    expect(await prisma.rolePermission.findUnique({ where: link })).toBeNull();
    // restore the default so other tests keep working
    await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: perm.id } });
  });
});
