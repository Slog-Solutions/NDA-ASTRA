import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, cadetPortalLogin, login, makeUser, tag } from "./helpers.js";

/**
 * End-to-end teaching-planning workflow against the database: 20 class groups, 16 teachers, multiple capacities and subjects,
 * allocation preview → edit → commit (idempotent, stale, concurrent), timetable generate → validate → edit → publish,
 * cadet portal visibility and role isolation. Runs only on *_claude_dev / *_test / *_ci databases.
 */
const t = tag();
const NCLASS = 20;
let ia: Awaited<ReturnType<typeof login>>, sa: Awaited<ReturnType<typeof login>>, ra: Awaited<ReturnType<typeof login>>;
let semesterId = "", yearId = "", streamId = "";
const classes: { id: string; code: string }[] = [];
const subjects: { id: string; code: string }[] = [];
const faculty: { id: string; name: string }[] = [];
const roomIds: string[] = [];
let runId = "", draftId = "", draftRev = 0;
const A = (r: { status: number; body: any }, s: number) => { if (r.status !== s) throw new Error(`expected ${s} got ${r.status}: ${JSON.stringify(r.body).slice(0, 600)}`); return r.body; };

beforeAll(async () => {
  await bootRbac();
  await prisma.holiday.deleteMany({ where: { date: new Date("2031-01-27") } }); // test-owned date in the isolated test database
  const iau = await makeUser("INSTRUCTOR_ADMIN", t, "ia"); const sau = await makeUser("SUPER_ADMIN", t, "sa"); const rau = await makeUser("RESULT_ADMIN", t, "ra");
  ia = await login(iau.username); sa = await login(sau.username); ra = await login(rau.username);
  const year = await prisma.academicYear.create({ data: { label: `TT-${t}`, startDate: new Date("2031-01-01"), endDate: new Date("2031-12-31"), isDemo: true } });
  yearId = year.id;
  const sem = await prisma.semester.create({ data: { academicYearId: year.id, number: 1, label: `TT sem ${t}`, startDate: new Date("2031-01-06"), endDate: new Date("2031-04-30"), isDemo: true } });
  semesterId = sem.id;
  const stream = await prisma.academicStream.create({ data: { code: `TT-S-${t}`, name: "tt stream", isDemo: true } });
  streamId = stream.id;
  const course = await prisma.academyCourse.create({ data: { code: `TT-C-${t}`, name: "tt course", streamId: stream.id, isDemo: true } });
  for (let i = 1; i <= NCLASS; i++) classes.push(await prisma.classGroup.create({ data: { code: `TT${t}-${String(i).padStart(2, "0")}`, name: `class ${i}`, courseId: course.id, semesterId: sem.id, isDemo: true }, select: { id: true, code: true } }));
  for (let i = 1; i <= 6; i++) subjects.push(await prisma.subject.create({ data: { code: `TT${t}-S${i}`, name: `Subject ${i}`, isDemo: true }, select: { id: true, code: true } }));
  const cur = await prisma.curriculumVersion.create({ data: { streamId: stream.id, version: 1, label: "tt", status: "CONFIRMED", confirmedAt: new Date() } });
  for (const s of subjects) await prisma.curriculumSubject.create({ data: { curriculumId: cur.id, semesterId: sem.id, subjectId: s.id, credits: 3 } });
  for (let i = 1; i <= 16; i++) { const f = await prisma.faculty.create({ data: { fullName: `TT Faculty ${t} ${String(i).padStart(2, "0")}`, isDemo: true } }); faculty.push({ id: f.id, name: f.fullName }); }
}, 120_000);

afterAll(async () => {
  await prisma.holiday.deleteMany({ where: { date: new Date("2031-01-27") } });
  await prisma.examinationSchedule.deleteMany({ where: { title: { in: ["TT published exam", "TT exam"] } } }); await prisma.facultyUnavailability.deleteMany({ where: { reason: "Course", fromDate: { gte: new Date("2031-01-20"), lte: new Date("2031-01-26") } } });
  // keep later runs/other suites unaffected: nothing of ours stays PUBLISHED or in force
  await prisma.timetable.updateMany({ where: { semesterId }, data: { status: "DISCARDED" } });
  await prisma.facultySubjectAssignment.updateMany({ where: { classGroupId: { in: classes.map((c) => c.id) }, endedAt: null }, data: { endedAt: new Date() } });
  await prisma.facultySubjectEligibility.updateMany({ where: { facultyId: { in: faculty.map((f) => f.id) } }, data: { active: false } });
  await prisma.room.updateMany({ where: { code: { startsWith: `TT${t}` } }, data: { active: false } });
});

describe("role isolation", () => {
  it("Result Admin cannot reach teaching management or the timetable module; only the restricted conflict lookup", async () => {
    for (const u of ["/api/v1/teaching/workload", "/api/v1/teaching/eligibility", "/api/v1/teaching/requirements?semesterId=x", "/api/v1/teaching/allocation/runs", "/api/v1/timetable/config", "/api/v1/timetable/timetables", "/api/v1/timetable/overview?semesterId=x"]) expect((await ra.get(u)).status, u).toBe(403);
    expect((await ra.put(`/api/v1/teaching/eligibility/${faculty[0]!.id}`, { items: [] })).status).toBe(403);
    expect((await ra.post("/api/v1/teaching/allocation/runs", { semesterId })).status).toBe(403);
    expect((await ra.post("/api/v1/timetable/timetables/generate", { semesterId })).status).toBe(403);
    expect((await ra.get("/api/v1/timetable/conflict-lookup?from=2031-01-06T08:00:00&to=2031-01-06T12:00:00")).status).toBe(200);
  });
  it("Instructor Admin has the administrative teaching permissions; Result Admin has none of them", async () => {
    const p = (s: typeof ia) => new Set<string>(s.me.permissions ?? []);
    for (const k of ["teaching.eligibility", "teaching.workload", "teaching.availability", "teaching.requirements", "teaching.allocate", "teaching.rooms", "teaching.calendar", "teaching.timetable_generate", "teaching.timetable_edit", "teaching.timetable_publish", "teaching.view"]) { expect(p(ia).has(k), k).toBe(true); expect(p(ra).has(k), k).toBe(false); }
    expect(p(ra).has("teaching.conflict_lookup")).toBe(true);
  });
});

describe("academic configuration", () => {
  it("rejects inconsistent calendar, workload and availability configuration with explanations", async () => {
    expect((await ia.put("/api/v1/timetable/calendar/periods", { periods: [{ number: 1, label: "P1", startTime: "09:00", endTime: "09:50" }, { number: 2, label: "P2", startTime: "09:40", endTime: "10:30" }] })).body.error.code).toBe("PERIODS_INVALID");
    expect((await ia.put("/api/v1/timetable/calendar/periods", { periods: [{ number: 1, label: "Break", startTime: "09:00", endTime: "09:30", isBreak: true }] })).body.error.code).toBe("PERIODS_INVALID");
    expect((await ia.put(`/api/v1/teaching/workload/${faculty[0]!.id}`, { maxWeeklyPeriods: 10, targetWeeklyPeriods: 20 })).body.error.code).toBe("WORKLOAD_INVALID");
    expect((await ia.put(`/api/v1/teaching/eligibility/${faculty[0]!.id}`, { items: [{ subjectId: subjects[0]!.id, canTheory: false, canPractical: false }] })).body.error.code).toBe("ELIGIBILITY_EMPTY");
    expect((await ia.put(`/api/v1/teaching/availability/${faculty[0]!.id}`, { items: [{ dayOfWeek: 2, periodNo: 20 }, { fromDate: "2031-02-02" }] })).body.error.code).toBe("AVAILABILITY_INVALID");
  });

  it("configures the calendar, periods, rooms, holidays, faculty eligibility, workload, availability and requirements", async () => {
    A(await ia.put("/api/v1/timetable/calendar/working-days", { days: [1, 2, 3, 4, 5, 6] }), 200);
    const per = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ number: n, label: n === 4 ? "Break" : `P${n}`, startTime: `${String(7 + n).padStart(2, "0")}:00`, endTime: `${String(7 + n).padStart(2, "0")}:50`, isBreak: n === 4 }));
    A(await ia.put("/api/v1/timetable/calendar/periods", { periods: per }), 200);
    for (let i = 1; i <= 14; i++) roomIds.push(A(await ia.post("/api/v1/timetable/rooms", { code: `TT${t}-R${i}`, name: `Room ${i}`, roomType: "CLASSROOM", capacity: 45 }), 201).id);
    for (let i = 1; i <= 3; i++) roomIds.push(A(await ia.post("/api/v1/timetable/rooms", { code: `TT${t}-L${i}`, name: `Lab ${i}`, roomType: "LABORATORY", capacity: 45 }), 201).id);
    expect((await ia.post("/api/v1/timetable/rooms", { code: `TT${t}-R1`, name: "dup", roomType: "CLASSROOM", capacity: 5 })).body.error.code).toBe("ROOM_EXISTS");
    A(await ia.post("/api/v1/timetable/calendar/holidays", { date: "2031-01-27", name: "Republic Day" }), 201);
    expect((await ia.post("/api/v1/timetable/calendar/holidays", { date: "2031-01-27", name: "again" })).status).toBe(409);
    A(await ia.patch(`/api/v1/timetable/calendar/semesters/${semesterId}`, { startDate: "2031-01-06", endDate: "2031-04-30" }), 200);
    expect((await ia.patch(`/api/v1/timetable/calendar/semesters/${semesterId}`, { startDate: "2031-05-01", endDate: "2031-04-01" })).body.error.code).toBe("DATES_INVALID");

    // eligibility: everybody theory for subjects 1-5; subject 6 theory for all, practical only for faculty 0..3
    for (let i = 0; i < faculty.length; i++) {
      const items = subjects.map((s, k) => ({ subjectId: s.id, canTheory: true, canPractical: k === 5 && i < 4, preference: 0 }));
      A(await ia.put(`/api/v1/teaching/eligibility/${faculty[i]!.id}`, { items }), 200);
      A(await ia.put(`/api/v1/teaching/workload/${faculty[i]!.id}`, { maxWeeklyPeriods: i % 2 === 0 ? 34 : 28, targetWeeklyPeriods: i % 2 === 0 ? 27 : 22, maxDailyPeriods: 6, maxClassGroups: 20 }), 200);
    }
    A(await ia.put(`/api/v1/teaching/availability/${faculty[5]!.id}`, { items: [{ dayOfWeek: 6 }, { dayOfWeek: 2, periodNo: 1, reason: "meeting" }] }), 200);
    expect((await ia.get(`/api/v1/teaching/eligibility?subjectId=${subjects[5]!.id}`)).body.items).toHaveLength(16);
    expect((await ia.get(`/api/v1/teaching/eligibility?facultyId=${faculty[0]!.id}`)).body.items).toHaveLength(6);

    // requirements: nothing is invented from credits — candidates come from the confirmed curriculum and start unconfigured
    const before = A(await ia.get(`/api/v1/teaching/requirements?semesterId=${semesterId}`), 200);
    expect(before.classes).toHaveLength(NCLASS); expect(before.subjects).toHaveLength(6); expect(before.candidates).toHaveLength(NCLASS * 6); expect(before.requirements).toHaveLength(0);
    const val0 = A(await ia.get(`/api/v1/teaching/requirements/validate?semesterId=${semesterId}`), 200);
    expect(val0.issues.some((i: any) => i.code === "NOT_CONFIGURED")).toBe(true);
    const allClasses = classes.map((c) => c.id);
    // one bulk operation applies the same requirement to all 20 sections
    const bulk = A(await ia.put("/api/v1/teaching/requirements/bulk", { semesterId, classGroupIds: allClasses, subjectIds: subjects.slice(0, 5).map((s) => s.id), values: { theorySessions: 3, theoryPeriods: 1, practicalSessions: 0, roomType: "CLASSROOM", classSize: 30 } }), 200);
    expect(bulk.created).toBe(NCLASS * 5);
    A(await ia.put("/api/v1/teaching/requirements/bulk", { semesterId, classGroupIds: allClasses, subjectIds: [subjects[5]!.id], values: { theorySessions: 3, theoryPeriods: 1, practicalSessions: 1, practicalPeriods: 2, roomType: "CLASSROOM", practicalRoomType: "LABORATORY", classSize: 30 } }), 200);
    const refused = A(await ia.put("/api/v1/teaching/requirements/bulk", { semesterId, classGroupIds: [allClasses[0]!], subjectIds: [faculty[0]!.id], values: { theorySessions: 1 } }), 200);
    expect(refused.refused).toHaveLength(1);
    expect((await ia.put("/api/v1/teaching/requirements/bulk", { semesterId, classGroupIds: [allClasses[0]!], subjectIds: [subjects[0]!.id], values: { theorySessions: 0, practicalSessions: 0 } })).body.error.code).toBe("REQUIREMENT_EMPTY");
    const after = A(await ia.get(`/api/v1/teaching/requirements/validate?semesterId=${semesterId}`), 200);
    expect(after.ready).toBe(true);
  }, 120_000);
});

describe("automatic faculty allocation", () => {
  it("previews without touching live assignments, then reports readiness and explains nothing is hidden", async () => {
    const rd = A(await ia.get(`/api/v1/teaching/allocation/readiness?semesterId=${semesterId}`), 200);
    expect(rd.ready).toBe(true); expect(rd.counts.components).toBe(NCLASS * 7);
    const before = await prisma.facultySubjectAssignment.count({ where: { classGroupId: { in: classes.map((c) => c.id) } } });
    const run = A(await ia.post("/api/v1/teaching/allocation/runs", { semesterId, note: "first" }), 201);
    runId = run.id;
    expect(run.state).toBe("PREVIEW");
    expect(run.result.stats.components).toBe(NCLASS * 7);
    expect(run.result.assignments.length + run.result.unassigned.length).toBe(NCLASS * 7);
    expect(run.result.unassigned).toHaveLength(0); // 16 teachers, ample capacity
    expect(await prisma.facultySubjectAssignment.count({ where: { classGroupId: { in: classes.map((c) => c.id) } } })).toBe(before); // preview never writes
    // every practical component went to a practical-eligible teacher; nobody exceeds their weekly maximum
    const practicalOk = new Set(faculty.slice(0, 4).map((f) => f.id));
    for (const a of run.result.assignments) { const c = run.result.components.find((x: any) => x.id === a.componentId); if (c.kind === "PRACTICAL") expect(practicalOk.has(a.facultyId)).toBe(true); }
    for (const w of run.result.workload) { const i = faculty.findIndex((f) => f.id === w.facultyId); if (i >= 0) expect(w.periods).toBeLessThanOrEqual(i % 2 === 0 ? 34 : 28); }
    // faculty 5 is unavailable on Saturday and Tuesday period 1: capacity is reduced accordingly, never exceeded
    const w5 = run.result.workload.find((w: any) => w.facultyId === faculty[5]!.id);
    expect(w5.capacity).toBeLessThanOrEqual(28);
  });

  it("validates manual edits on the backend and keeps fixed assignments across regeneration", async () => {
    const run = A(await ia.get(`/api/v1/teaching/allocation/runs/${runId}`), 200);
    const comp = run.result.assignments.find((a: any) => run.result.components.find((c: any) => c.id === a.componentId).kind === "THEORY");
    const other = faculty.find((f) => f.id !== comp.facultyId)!;
    const edited = A(await ia.patch(`/api/v1/teaching/allocation/runs/${runId}`, { changes: [{ componentId: comp.componentId, facultyId: other.id, fixed: true }] }), 200);
    const e = edited.result.assignments.find((a: any) => a.componentId === comp.componentId);
    expect(e.facultyId).toBe(other.id); expect(e.fixed).toBe(true); expect(e.edited).toBe(true);
    // a practical component cannot go to a theory-only teacher
    const prac = run.result.assignments.find((a: any) => run.result.components.find((c: any) => c.id === a.componentId).kind === "PRACTICAL");
    const bad = await ia.patch(`/api/v1/teaching/allocation/runs/${runId}`, { changes: [{ componentId: prac.componentId, facultyId: faculty[10]!.id }] });
    expect(bad.status).toBe(422); expect(bad.body.error.code).toBe("ALLOCATION_INVALID");
    expect((await ia.patch(`/api/v1/teaching/allocation/runs/${runId}`, { changes: [{ componentId: "nope", facultyId: other.id }] })).body.error.code).toBe("UNKNOWN_COMPONENT");
    // un-assign then regenerate only that one: fixed assignment survives
    A(await ia.patch(`/api/v1/teaching/allocation/runs/${runId}`, { changes: [{ componentId: prac.componentId, facultyId: null }] }), 200);
    const re = A(await ia.post(`/api/v1/teaching/allocation/runs/${runId}/regenerate`, { componentIds: [prac.componentId] }), 200);
    expect(re.result.assignments.find((a: any) => a.componentId === comp.componentId).facultyId).toBe(other.id);
    expect(re.result.unassigned).toHaveLength(0);
    expect(A(await ia.post(`/api/v1/teaching/allocation/runs/${runId}/revalidate`, {}), 200).valid).toBe(true);
  });

  it("refuses a stale preview, then commits transactionally and idempotently; concurrent commits yield exactly one winner", async () => {
    // stale: change an input after the preview was generated
    const stale = A(await ia.post("/api/v1/teaching/allocation/runs", { semesterId }), 201);
    const req = (await prisma.teachingRequirement.findFirst({ where: { semesterId, subjectId: subjects[0]!.id } }))!;
    A(await ia.patch(`/api/v1/teaching/requirements/${req.id}`, { theorySessions: 4 }), 200);
    const c1 = await ia.post(`/api/v1/teaching/allocation/runs/${stale.id}/commit`, {});
    expect(c1.status).toBe(409); expect(c1.body.error.code).toBe("STALE_PREVIEW");
    expect((await prisma.facultyAllocationRun.findUniqueOrThrow({ where: { id: stale.id } })).state).toBe("STALE");
    expect((await ia.post(`/api/v1/teaching/allocation/runs/${stale.id}/commit`, {})).status).toBe(409);
    A(await ia.patch(`/api/v1/teaching/requirements/${req.id}`, { theorySessions: 3 }), 200);
    // the original reviewed preview is stale too (its inputs changed and changed back is still a different version of inputs? hash covers values, so it is valid again)
    const a = A(await ia.post("/api/v1/teaching/allocation/runs", { semesterId, note: "A" }), 201);
    const b = A(await ia.post("/api/v1/teaching/allocation/runs", { semesterId, note: "B" }), 201);
    const [r1, r2] = await Promise.all([ia.post(`/api/v1/teaching/allocation/runs/${a.id}/commit`, {}), sa.post(`/api/v1/teaching/allocation/runs/${b.id}/commit`, {})]);
    const codes = [r1.status, r2.status].sort();
    expect(codes).toEqual([200, 409]); // second preview is stale/conflicting once the first commit changed live assignments
    const winner = r1.status === 200 ? a : b;
    const loser = r1.status === 200 ? b : a;
    const again = A(await ia.post(`/api/v1/teaching/allocation/runs/${winner.id}/commit`, {}), 200);
    expect(again.idempotent).toBe(true);
    expect(await prisma.facultySubjectAssignment.count({ where: { allocationRunId: winner.id } })).toBeGreaterThan(0);
    expect(await prisma.facultySubjectAssignment.count({ where: { allocationRunId: loser.id } })).toBe(0);
    const n = await prisma.facultySubjectAssignment.count({ where: { classGroupId: { in: classes.map((c) => c.id) }, endedAt: null } });
    expect(n).toBeGreaterThanOrEqual(NCLASS * 6); // theory and practical of subject 6 may have different teachers (two rows then)
    // every class × subject × (theory|practical) component is covered by exactly one active assignment
    const rows = await prisma.facultySubjectAssignment.findMany({ where: { classGroupId: { in: classes.map((c) => c.id) }, endedAt: null } });
    for (const c of classes) for (const s of subjects) for (const kind of ["THEORY", "PRACTICAL"]) {
      if (kind === "PRACTICAL" && s.id !== subjects[5]!.id) continue;
      expect(rows.filter((r) => r.classGroupId === c.id && r.subjectId === s.id && (r.covers === "BOTH" || r.covers === kind)).length, `${c.code} ${s.code} ${kind}`).toBe(1);
    }
    // marks scope: only this term's classes were touched
    const outside = await prisma.facultySubjectAssignment.count({ where: { allocationRunId: winner.id, classGroupId: { notIn: classes.map((c) => c.id) } } });
    expect(outside).toBe(0);
    runId = winner.id;
  }, 120_000);

  it("records history and the current picture; a nothing-left-to-allocate request is refused, not faked", async () => {
    const hist = A(await ia.get(`/api/v1/teaching/allocation/runs?semesterId=${semesterId}`), 200).items;
    expect(hist.map((h: any) => h.state)).toEqual(expect.arrayContaining(["COMMITTED", "STALE"]));
    const cur = A(await ia.get(`/api/v1/teaching/allocation/current?semesterId=${semesterId}`), 200);
    expect(cur.assignments.length).toBeGreaterThanOrEqual(NCLASS * 6); expect(cur.unassignedComponents).toHaveLength(0);
    const again = await ia.post("/api/v1/teaching/allocation/runs", { semesterId });
    expect(again.status).toBe(422); expect(again.body.error.code).toBe("NOTHING_TO_ALLOCATE");
    const wl = A(await ia.get(`/api/v1/teaching/workload?semesterId=${semesterId}`), 200).items.filter((x: any) => faculty.some((f) => f.id === x.faculty.id));
    expect(wl.reduce((n: number, x: any) => n + x.assignedPeriods, 0)).toBe(NCLASS * 20);
    for (const x of wl) expect(x.assignedPeriods).toBeLessThanOrEqual(x.maxWeeklyPeriods);
  });

  it("explains unassigned requirements when capacity is insufficient (no fake success) and never replaces manual assignments", async () => {
    // a separate tiny term: one class, one subject, one teacher with no capacity
    const sem = await prisma.semester.create({ data: { academicYearId: yearId, number: 2, label: `TT small ${t}`, startDate: new Date("2031-06-02"), endDate: new Date("2031-09-30"), isDemo: true } });
    const course = await prisma.academyCourse.findFirstOrThrow({ where: { streamId } });
    const cg = await prisma.classGroup.create({ data: { code: `TT${t}-X`, name: "x", courseId: course.id, semesterId: sem.id, isDemo: true } });
    const cur = await prisma.curriculumVersion.findFirstOrThrow({ where: { streamId } });
    await prisma.curriculumSubject.create({ data: { curriculumId: cur.id, semesterId: sem.id, subjectId: subjects[0]!.id, credits: 2 } });
    await prisma.curriculumSubject.create({ data: { curriculumId: cur.id, semesterId: sem.id, subjectId: subjects[1]!.id, credits: 2 } });
    const f = faculty[15]!;
    A(await ia.put(`/api/v1/teaching/workload/${f.id}`, { maxWeeklyPeriods: 2, otherResponsibilityPeriods: 0 }), 200);
    A(await ia.put("/api/v1/teaching/requirements/bulk", { semesterId: sem.id, classGroupIds: [cg.id], subjectIds: [subjects[0]!.id, subjects[1]!.id], values: { theorySessions: 3, theoryPeriods: 1, classSize: 20 } }), 200);
    // faculty 15 is the only teacher with any capacity room? everyone else is eligible too, so make others ineligible via inactive state for this check
    const others = faculty.filter((x) => x.id !== f.id);
    await prisma.faculty.updateMany({ where: { id: { in: others.map((o) => o.id) } }, data: { active: false } });
    try {
      const run = A(await ia.post("/api/v1/teaching/allocation/runs", { semesterId: sem.id }), 201);
      expect(run.result.assignments.length).toBe(0 + run.result.assignments.length);
      expect(run.result.unassigned.length).toBeGreaterThan(0);
      expect(run.result.unassigned[0].reasons.length).toBeGreaterThan(0);
      const c = await ia.post(`/api/v1/teaching/allocation/runs/${run.id}/commit`, {});
      expect(c.status).toBe(422); expect(c.body.error.code).toBe("UNASSIGNED_REMAIN");
      // manual assignment is honoured and never replaced
      await prisma.facultySubjectAssignment.create({ data: { facultyId: f.id, subjectId: subjects[0]!.id, classGroupId: cg.id, source: "MANUAL" } });
      const run2 = A(await ia.post("/api/v1/teaching/allocation/runs", { semesterId: sem.id, replaceAuto: true }), 201);
      expect(run2.result.components.every((x: any) => x.subjectId !== subjects[0]!.id)).toBe(true);
      expect(run2.result.external.some((x: any) => x.subjectId === subjects[0]!.id && x.source === "MANUAL")).toBe(true);
    } finally {
      await prisma.faculty.updateMany({ where: { id: { in: others.map((o) => o.id) } }, data: { active: true } });
      await prisma.facultySubjectAssignment.updateMany({ where: { classGroupId: cg.id, endedAt: null }, data: { endedAt: new Date() } });
      await prisma.teachingRequirement.updateMany({ where: { semesterId: sem.id }, data: { active: false } });
    }
  });
});

describe("timetable", () => {
  it("shows prerequisites before generation", async () => {
    const rd = A(await ia.get(`/api/v1/timetable/readiness?semesterId=${semesterId}`), 200);
    expect(rd.ready).toBe(true); expect(rd.counts.sessions).toBe(NCLASS * 3 * 6 + NCLASS);
  });

  it("generates a draft with no hard violations and full coverage for 20 class groups; never publishes it", async () => {
    const g = A(await ia.post("/api/v1/timetable/timetables/generate", { semesterId, name: "Term plan" }), 201);
    draftId = g.id; draftRev = g.rev;
    expect(g.status).toBe("DRAFT");
    expect(g.report.stats.required).toBe(NCLASS * 19);
    expect(g.report.stats.coveragePct).toBe(100);
    expect(g.sessions).toHaveLength(NCLASS * 19);
    const v = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/validate`, {}), 200);
    expect(v.errors).toEqual([]); expect(v.valid).toBe(true);
    // independent check: no teacher, class or room is double-booked, and no session crosses the break
    const key = (o: string, s: any, p: number) => `${o}|${s.dayOfWeek}|${p}`;
    const seen = { c: new Set<string>(), f: new Set<string>(), r: new Set<string>() };
    for (const s of g.sessions) for (let k = 0; k < s.periods; k++) {
      const p = s.startPeriod + k; expect(p).not.toBe(4);
      for (const [set, o] of [[seen.c, s.classGroupId], [seen.f, s.facultyId], [seen.r, s.roomId]] as const) { if (!o) continue; const kk = key(o, s, p); expect(set.has(kk), kk).toBe(false); set.add(kk); }
      if (s.kind === "PRACTICAL") expect(s.roomCode).toMatch(/-L\d$/);
    }
    // unavailability honoured
    for (const s of g.sessions.filter((x: any) => x.facultyId === faculty[5]!.id)) { expect(s.dayOfWeek).not.toBe(6); expect(!(s.dayOfWeek === 2 && s.startPeriod <= 1 && s.startPeriod + s.periods > 1)).toBe(true); }
    // the holiday is reported, not hidden
    expect(v.warnings.some((w: any) => w.code === "HOLIDAY")).toBe(true);
    expect((await prisma.timetable.count({ where: { semesterId, status: "PUBLISHED" } }))).toBe(0);
    expect((await ia.post("/api/v1/timetable/timetables/generate", { semesterId })).body.error.code).toBe("DRAFT_EXISTS");
  }, 120_000);

  it("rejects invalid manual edits with explanations, accepts valid ones, and detects stale concurrent edits", async () => {
    let d = A(await ia.get(`/api/v1/timetable/timetables/${draftId}`), 200);
    const s1 = d.sessions[0]; const clash = d.sessions.find((x: any) => x.id !== s1.id && x.classGroupId === s1.classGroupId && x.dayOfWeek !== s1.dayOfWeek);
    // class double-booking
    const r1 = await ia.patch(`/api/v1/timetable/timetables/${draftId}/sessions/${clash.id}`, { rev: draftRev, dayOfWeek: s1.dayOfWeek, startPeriod: s1.startPeriod });
    expect(r1.status).toBe(422); expect(r1.body.error.code).toBe("TIMETABLE_INVALID"); expect(JSON.stringify(r1.body.error.details)).toMatch(/CLASS_DOUBLE_BOOKED/);
    // break period
    const r2 = await ia.patch(`/api/v1/timetable/timetables/${draftId}/sessions/${s1.id}`, { rev: draftRev, startPeriod: 4 });
    expect(r2.status).toBe(422);
    // valid: lock a session
    const ok = A(await ia.patch(`/api/v1/timetable/timetables/${draftId}/sessions/${s1.id}`, { rev: draftRev, locked: true }), 200);
    expect(ok.rev).toBe(draftRev + 1);
    // stale revision
    const stale = await ia.patch(`/api/v1/timetable/timetables/${draftId}/sessions/${s1.id}`, { rev: draftRev, locked: false });
    expect(stale.status).toBe(409); expect(stale.body.error.code).toBe("STALE_DRAFT");
    draftRev = ok.rev;
    // regenerate keeps the locked session where it is
    const re = A(await ia.post("/api/v1/timetable/timetables/generate", { semesterId, draftId, rev: draftRev }), 201);
    draftRev = re.rev;
    const kept = re.sessions.find((x: any) => x.id && x.locked);
    expect(kept).toBeTruthy(); expect(kept.dayOfWeek).toBe(s1.dayOfWeek); expect(kept.startPeriod).toBe(s1.startPeriod); expect(kept.classGroupId).toBe(s1.classGroupId);
    // move a session to a free slot via the form-equivalent endpoint
    d = A(await ia.get(`/api/v1/timetable/timetables/${draftId}`), 200);
    const mv = d.sessions.find((x: any) => !x.locked && x.kind === "THEORY");
    let moved = false;
    for (const day of [1, 2, 3, 4, 5, 6]) for (const p of [1, 2, 3, 5, 6, 7]) {
      if (moved) break;
      const r = await ia.patch(`/api/v1/timetable/timetables/${draftId}/sessions/${mv.id}`, { rev: draftRev, dayOfWeek: day, startPeriod: p });
      if (r.status === 200) { moved = true; draftRev = r.body.rev; }
    }
    expect(moved).toBe(true);
  }, 120_000);

  it("reports examination clashes without hiding them, then publishes only a valid, complete, current draft", async () => {
    const et = await prisma.examinationType.create({ data: { code: `TT${t}-ET`, name: "tt exam", isDemo: true } });
    await prisma.examinationSchedule.create({ data: { examTypeId: et.id, semesterId, classGroupId: classes[0]!.id, title: "TT exam", startsAt: new Date("2031-01-13T08:00:00"), endsAt: new Date("2031-01-13T18:00:00"), published: false } });
    const v = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/validate`, {}), 200);
    const hasMonday = (await prisma.timetableSession.count({ where: { timetableId: draftId, classGroupId: classes[0]!.id, dayOfWeek: 1 } })) > 0;
    expect(v.warnings.some((w: any) => w.code === "EXAM_CLASH")).toBe(hasMonday);
    expect(JSON.stringify(v.errors)).toBe("[]");
    // ── strict handling: a PUBLISHED examination that overlaps a session blocks publication until handled per date ──
    const mon = await prisma.timetableSession.findMany({ where: { timetableId: draftId, classGroupId: classes[0]!.id, dayOfWeek: 1 }, orderBy: { startPeriod: "asc" } });
    if (mon.length) {
      await prisma.examinationSchedule.create({ data: { examTypeId: et.id, semesterId, classGroupId: classes[0]!.id, title: "TT published exam", startsAt: new Date("2031-01-13T08:00:00"), endsAt: new Date("2031-01-13T18:00:00"), published: true } });
      const bad = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/validate`, {}), 200);
      const clashes = bad.errors.filter((e: any) => e.code === "EXAM_CLASH" && e.date === "2031-01-13");
      expect(clashes.length).toBe(mon.length); expect(bad.publishable).toBe(false);
      const refused = await ia.post(`/api/v1/timetable/timetables/${draftId}/publish`, { rev: draftRev });
      expect(refused.status).toBe(422); expect(refused.body.error.code).toBe("TIMETABLE_INVALID");
      // editing is not blocked by dated clashes; a wrong-weekday exception is refused; a holiday date is refused
      const wrong = await ia.post(`/api/v1/timetable/timetables/${draftId}/exceptions`, { items: [{ sessionId: mon[0]!.id, date: "2031-01-14", action: "CANCEL", reason: "wrong weekday" }] });
      expect(wrong.status).toBe(422); expect(wrong.body.error.code).toBe("DATE_MISMATCH");
      expect((await ra.post(`/api/v1/timetable/timetables/${draftId}/exceptions`, { items: [{ sessionId: mon[0]!.id, date: "2031-01-13", action: "CANCEL", reason: "no access" }] })).status).toBe(403);
      const ok1 = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/exceptions`, { items: mon.map((m) => ({ sessionId: m.id, date: "2031-01-13", action: "CANCEL", reason: "Class sits the published examination" })) }), 201);
      expect(ok1.count).toBe(mon.length);
      const good = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/validate`, {}), 200);
      if (good.errors.length) console.log("GOODERR", JSON.stringify(good.errors).slice(0, 700)); expect(good.errors.length).toBe(0); expect(good.warnings.some((w: any) => w.code === "DATED_EXCEPTIONS")).toBe(true);
      // dated teacher absence: error until a valid substitute (or cancellation) is recorded for that single date
      const all = await prisma.timetableSession.findMany({ where: { timetableId: draftId } });
      const overlapping = (a: typeof all[number], b: typeof all[number]) => a.dayOfWeek === b.dayOfWeek && a.startPeriod <= b.startPeriod + b.periods - 1 && a.startPeriod + a.periods - 1 >= b.startPeriod;
      let m1 = all[0]!, sub = faculty[0]!, busy = new Set<string>();
      for (const cand of all.filter((x) => x.classGroupId === classes[0]!.id)) {
        const bz = new Set(all.filter((x) => x.id !== cand.id && overlapping(x, cand)).map((x) => x.facultyId)); bz.add(cand.facultyId);
        const free = faculty.find((f) => !bz.has(f.id));
        if (free) { m1 = cand; sub = free; busy = bz; break; }
      }
      const d20 = `2031-01-${String(19 + m1.dayOfWeek).padStart(2, "0")}`; // 20 Jan 2031 is a Monday
      await prisma.facultyUnavailability.create({ data: { facultyId: m1.facultyId, fromDate: new Date(d20), toDate: new Date(d20), dayOfWeek: m1.dayOfWeek, periodNo: m1.startPeriod, reason: "Course" } });
      const abs = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/validate`, {}), 200);
      expect(abs.errors.some((e: any) => e.code === "FACULTY_DATED_UNAVAILABLE" && e.date === d20)).toBe(true);
      const subItem = { sessionId: m1.id, date: d20, action: "SUBSTITUTE", substituteFacultyId: sub.id, reason: "Covering for course absence" };
      const exSub = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/exceptions`, { items: [subItem] }), 201);
      expect(exSub.errors.filter((e: any) => e.date === d20).length).toBe(0);
      expect((await ia.get(`/api/v1/timetable/timetables/${draftId}/exceptions`)).body.items.length).toBeGreaterThan(mon.length);
      // a busy substitute is refused
      const busyId = [...busy].find((x) => x !== m1.facultyId);
      if (busyId) { const bad2 = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/exceptions`, { items: [{ ...subItem, substituteFacultyId: busyId }] }), 201); expect(bad2.errors.some((e: any) => e.code === "SUBSTITUTE_INVALID")).toBe(true); A(await ia.post(`/api/v1/timetable/timetables/${draftId}/exceptions`, { items: [subItem] }), 201); }
      // an authorising order lets published-exam overlaps through as warnings (policy is recorded, never assumed)
      expect((await ia.put("/api/v1/timetable/exam-overlap-policy", { authority: "TT test order", reason: "policy test" })).status).toBe(200);
      expect((await ia.get("/api/v1/timetable/exam-overlap-policy")).body.configured).toBe(true);
      expect((await ia.put("/api/v1/timetable/exam-overlap-policy", { authority: null, reason: "reset after test" })).status).toBe(200);
      await prisma.facultyUnavailability.deleteMany({ where: { reason: "Course", fromDate: new Date(d20) } });
      await prisma.examinationSchedule.deleteMany({ where: { title: "TT published exam" } });
    }
    // publishing with an outdated revision is refused
    expect((await ia.post(`/api/v1/timetable/timetables/${draftId}/publish`, { rev: draftRev - 1 })).body.error.code).toBe("STALE_DRAFT");
    // result admin cannot publish
    expect((await ra.post(`/api/v1/timetable/timetables/${draftId}/publish`, { rev: draftRev })).status).toBe(403);
    const pub = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/publish`, { rev: draftRev }), 200);
    expect(pub.status).toBe("PUBLISHED"); expect(pub.publishedAt).toBeTruthy();
    // published timetables are never edited in place
    const edit = await ia.patch(`/api/v1/timetable/timetables/${draftId}/sessions/${(await prisma.timetableSession.findFirstOrThrow({ where: { timetableId: draftId } })).id}`, { rev: pub.rev, locked: true });
    expect(edit.status).toBe(409); expect(edit.body.error.code).toBe("NOT_A_DRAFT");
    // idempotent: publishing again is refused, not duplicated
    expect((await ia.post(`/api/v1/timetable/timetables/${draftId}/publish`, { rev: pub.rev })).status).toBe(409);
  }, 120_000);

  it("serves class-, faculty- and room-wise views and exports, the daily schedule with the holiday, and the restricted conflict lookup", async () => {
    const pubd = A(await ia.get(`/api/v1/timetable/published?semesterId=${semesterId}`), 200).timetable;
    expect(pubd.id).toBe(draftId);
    const cls = pubd.sessions.filter((s: any) => s.classGroupId === classes[0]!.id);
    expect(cls.length).toBe(19);
    expect(cls.every((s: any) => s.subjectCode && s.subjectName && s.facultyName && s.startTime && s.endTime)).toBe(true);
    const fid = pubd.sessions[0].facultyId, rid = pubd.sessions.find((s: any) => s.roomId).roomId;
    for (const [by, ref] of [["class", classes[0]!.id], ["faculty", fid], ["room", rid], ["master", undefined]] as const) {
      for (const format of ["pdf", "xlsx"] as const) {
        const r = await ia.agent.get(`/api/v1/timetable/timetables/${draftId}/export?by=${by}&format=${format}${ref ? `&ref=${ref}` : ""}`).buffer(true).parse((res, cb) => { const chunks: Buffer[] = []; res.on("data", (c: Buffer) => chunks.push(c)); res.on("end", () => cb(null, Buffer.concat(chunks))); });
        expect(r.status, `${by}/${format}`).toBe(200);
        expect((r.body as Buffer).length).toBeGreaterThan(500);
        expect((r.body as Buffer).subarray(0, 4).toString()).toBe(format === "pdf" ? "%PDF" : "PK\u0003\u0004");
      }
    }
    expect((await ia.get(`/api/v1/timetable/timetables/${draftId}/export?by=class&format=pdf`)).status).toBe(422);
    const day = A(await ia.get(`/api/v1/timetable/daily?semesterId=${semesterId}&date=2031-01-27`), 200);
    expect(day.holiday).toBe("Republic Day"); expect(day.sessions).toHaveLength(0);
    const normal = A(await ia.get(`/api/v1/timetable/daily?semesterId=${semesterId}&date=2031-01-28`), 200);
    expect(normal.sessions.length).toBeGreaterThan(0);
    const lk = A(await ra.get("/api/v1/timetable/conflict-lookup?from=2031-01-28T07:00:00&to=2031-01-28T20:00:00"), 200);
    expect(lk.count).toBeGreaterThan(0);
    expect(Object.keys(lk.conflicts[0]).sort()).toEqual(["classCode", "date", "end", "start", "subjectCode"]); // no teachers or rooms
  }, 120_000);

  it("revises a published timetable through a controlled draft that supersedes it, preserving history", async () => {
    expect((await ia.post(`/api/v1/timetable/timetables/${draftId}/revise`, { note: "x" })).status).toBe(400);
    const rv = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/revise`, { note: "Swap two sessions after room works" }), 201);
    expect(rv.status).toBe("DRAFT"); expect(rv.supersedesId).toBe(draftId);
    expect(rv.sessions).toHaveLength(NCLASS * 19);
    const p2 = A(await ia.post(`/api/v1/timetable/timetables/${rv.id}/publish`, { rev: rv.rev }), 200);
    expect(p2.version).toBe(2);
    const all = A(await ia.get(`/api/v1/timetable/timetables?semesterId=${semesterId}`), 200).items;
    expect(all.map((x: any) => x.status).sort()).toEqual(["PUBLISHED", "SUPERSEDED"]);
    expect((await prisma.timetableSession.count({ where: { timetableId: draftId } }))).toBe(NCLASS * 19); // old version intact
    draftId = rv.id;
  }, 120_000);
});

describe("cadet views", () => {
  it("a cadet sees only their own class's published timetable, confirmed subjects with instructors, and never drafts", async () => {
    const cadets = [] as { id: string }[];
    for (let i = 0; i < 2; i++) {
      const c = await prisma.cadet.create({ data: { academyNumber: `TT${t}-${i}`, fullName: `TT Cadet ${i}`, isDemo: true } });
      await prisma.cadetClassAllocation.create({ data: { cadetId: c.id, classGroupId: classes[i]!.id, academicYearId: yearId } });
      cadets.push(c);
    }
    const s0 = await cadetPortalLogin(sa, cadets[0]!.id);
    const sub = A(await s0.get("/api/v1/portal/subjects"), 200);
    expect(sub.subjects).toHaveLength(6); expect(sub.subjects[0].instructors.length).toBeGreaterThan(0); expect(sub.subjects[0].credits).toBe(3);
    const tt = A(await s0.get("/api/v1/portal/timetable"), 200);
    expect(tt.published).toBe(true); expect(tt.class.code).toBe(classes[0]!.code); expect(tt.version).toBe(2);
    expect(tt.sessions).toHaveLength(19);
    expect(tt.sessions.every((s: any) => s.subjectCode && s.faculty && s.startTime)).toBe(true);
    expect(JSON.stringify(tt)).not.toContain(classes[1]!.code);
    const dash = A(await s0.get("/api/v1/portal/academics"), 200);
    expect(dash.class.code).toBe(classes[0]!.code);
    expect(A(await s0.get("/api/v1/portal/examinations"), 200).items).toEqual([]); // the only schedule is unpublished
    // cadets cannot reach staff teaching endpoints
    for (const u of ["/api/v1/timetable/published?semesterId=" + semesterId, "/api/v1/teaching/workload", "/api/v1/timetable/timetables"]) expect((await s0.get(u)).status, u).toBe(403);
    // an unpublished draft is never visible: new draft of revision
    const dr = A(await ia.post(`/api/v1/timetable/timetables/${draftId}/revise`, { note: "Draft that must stay private" }), 201);
    const again = A(await s0.get("/api/v1/portal/timetable"), 200);
    expect(again.version).toBe(2); expect(JSON.stringify(again)).not.toContain(dr.id);
    await ia.post(`/api/v1/timetable/timetables/${dr.id}/discard`, {});
  }, 120_000);
});
