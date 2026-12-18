import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeUser, tag } from "./helpers.js";

const t = tag();
let ia: Awaited<ReturnType<typeof login>>;
let yearId = "", sem1Id = "", sem2Id = "", streamId = "", courseId = "";
let cls1Id = "", cls2Id = "", subTheoryId = "", subLabId = "";
let fac1Id = "", fac2Id = "";
let labPhysicsId = "", labMultiId = "", classroomId = "";
let cadetSem1Id = "", cadetSem2Id = "";

const A = (r: { status: number; body: any }, s: number) => {
  if (r.status !== s) throw new Error(`expected ${s} got ${r.status}: ${JSON.stringify(r.body).slice(0, 600)}`);
  return r.body;
};

beforeAll(async () => {
  await bootRbac();
  const iau = await makeUser("SUPER_ADMIN", t, "sa");
  ia = await login(iau.username);

  const year = await prisma.academicYear.create({
    data: { label: `CL-${t}`, startDate: new Date("2032-01-01"), endDate: new Date("2032-12-31"), isDemo: true },
  });
  yearId = year.id;

  const sem1 = await prisma.semester.create({
    data: { academicYearId: year.id, number: 1, label: `CL S1 ${t}`, startDate: new Date("2032-01-05"), endDate: new Date("2032-05-30"), isDemo: true },
  });
  sem1Id = sem1.id;
  const sem2 = await prisma.semester.create({
    data: { academicYearId: year.id, number: 2, label: `CL S2 ${t}`, startDate: new Date("2032-07-01"), endDate: new Date("2032-11-30"), isDemo: true },
  });
  sem2Id = sem2.id;

  const stream = await prisma.academicStream.create({ data: { code: `CL-S-${t}`, name: "Closeout Stream", isDemo: true } });
  streamId = stream.id;
  const course = await prisma.academyCourse.create({ data: { code: `CL-C-${t}`, name: "Closeout Course", streamId: stream.id, isDemo: true } });
  courseId = course.id;

  const c1 = await prisma.classGroup.create({ data: { code: `CL-${t}-S1`, name: "Class S1", courseId: course.id, semesterId: sem1.id, isDemo: true } });
  cls1Id = c1.id;
  const c2 = await prisma.classGroup.create({ data: { code: `CL-${t}-S2`, name: "Class S2", courseId: course.id, semesterId: sem2.id, isDemo: true } });
  cls2Id = c2.id;

  const s1 = await prisma.subject.create({ data: { code: `CL${t}-T`, name: "Theory Sub", isDemo: true } });
  subTheoryId = s1.id;
  const s2 = await prisma.subject.create({ data: { code: `CL${t}-P`, name: "Lab Sub", isDemo: true } });
  subLabId = s2.id;

  const cur = await prisma.curriculumVersion.create({ data: { streamId: stream.id, version: 1, label: "cl", status: "CONFIRMED", confirmedAt: new Date() } });
  await prisma.curriculumSubject.create({ data: { curriculumId: cur.id, semesterId: sem2.id, subjectId: s1.id, credits: 3 } });
  await prisma.curriculumSubject.create({ data: { curriculumId: cur.id, semesterId: sem2.id, subjectId: s2.id, credits: 3 } });

  const f1 = await prisma.faculty.create({ data: { fullName: `CL Fac 1 ${t}`, isDemo: true } });
  fac1Id = f1.id;
  const f2 = await prisma.faculty.create({ data: { fullName: `CL Fac 2 ${t}`, isDemo: true } });
  fac2Id = f2.id;

  for (const fid of [fac1Id, fac2Id]) {
    A(await ia.put(`/api/v1/teaching/eligibility/${fid}`, {
      items: [
        { subjectId: subTheoryId, canTheory: true, canPractical: false, preference: fid === fac1Id ? 3 : 0, active: true },
        { subjectId: subLabId, canTheory: true, canPractical: true, preference: fid === fac1Id ? 3 : 0, active: true },
      ],
      mode: "replace",
    }), 200);
    A(await ia.put(`/api/v1/teaching/workload/${fid}`, { maxWeeklyPeriods: 30, maxClassGroups: 10 }), 200);
  }

  // Ensure working days & periods exist
  const cfg = A(await ia.get("/api/v1/timetable/config"), 200);
  if (!cfg.workingDays?.length) A(await ia.put("/api/v1/timetable/calendar/working-days", { days: [1, 2, 3, 4, 5] }), 200);
  if (!cfg.periods?.length) {
    A(await ia.put("/api/v1/timetable/calendar/periods", {
      periods: [
        { number: 1, label: "P1", startTime: "08:00", endTime: "08:50", isBreak: false },
        { number: 2, label: "P2", startTime: "08:55", endTime: "09:45", isBreak: false },
        { number: 3, label: "P3", startTime: "10:00", endTime: "10:50", isBreak: false },
        { number: 4, label: "P4", startTime: "10:55", endTime: "11:45", isBreak: false },
      ],
    }), 200);
  }

  const cr = A(await ia.post("/api/v1/timetable/rooms", { code: `CL-CR-${t}`, name: "CL Classroom", roomType: "CLASSROOM", capacity: 60 }), 201);
  classroomId = cr.id;
  const lp = A(await ia.post("/api/v1/timetable/rooms", { code: `CL-PHY-${t}`, name: "Physics Lab", roomType: "LABORATORY", capabilities: ["PHYSICS_LAB"], capacity: 60 }), 201);
  labPhysicsId = lp.id;
  const lm = A(await ia.post("/api/v1/timetable/rooms", { code: `CL-MULTI-${t}`, name: "Multi Lab", roomType: "LABORATORY", capabilities: ["PHYSICS_LAB", "COMPUTING_LAB"], capacity: 60 }), 201);
  labMultiId = lm.id;

  // Cadets for allotment test
  const cd1 = await prisma.cadet.create({ data: { academyNumber: `CL1-${t}`, fullName: "Sem1 Cadet", courseId: course.id, status: "ACTIVE", isDemo: true } });
  cadetSem1Id = cd1.id;
  const cd2 = await prisma.cadet.create({ data: { academyNumber: `CL2-${t}`, fullName: "Sem2 Cadet", courseId: course.id, status: "ACTIVE", isDemo: true } });
  cadetSem2Id = cd2.id;
  await prisma.cadetClassAllocation.create({
    data: { cadetId: cd1.id, classGroupId: c1.id, academicYearId: year.id, method: "MANUAL", reason: "Sem 1 placement", allocatedById: iau.id },
  });
}, 120_000);

afterAll(async () => {
  await prisma.timetable.updateMany({ where: { semesterId: sem2Id }, data: { status: "DISCARDED" } });
  await prisma.facultySubjectAssignment.updateMany({ where: { classGroupId: { in: [cls1Id, cls2Id] }, endedAt: null }, data: { endedAt: new Date() } });
  await prisma.cadetClassAllocation.updateMany({ where: { cadetId: { in: [cadetSem1Id, cadetSem2Id] }, toDate: null }, data: { toDate: new Date() } });
  await prisma.room.updateMany({ where: { id: { in: [classroomId, labPhysicsId, labMultiId].filter(Boolean) } }, data: { active: false } });
});

describe("Closeout: Reallocation, Timetable Integrity, Lab Compatibility, Cadet Semester Eligibility", () => {
  it("supports distinct readiness states, manual preservation, and automatic reallocation", async () => {
    // Configure requirements (1 theory + 1 lab with COMPUTING_LAB capability)
    A(await ia.put("/api/v1/teaching/requirements/bulk", {
      semesterId: sem2Id,
      classGroupIds: [cls2Id],
      subjectIds: [subTheoryId],
      values: { theorySessions: 1, practicalSessions: 0, theoryPeriods: 1, practicalPeriods: 2, roomType: "CLASSROOM" },
    }), 200);
    A(await ia.put("/api/v1/teaching/requirements/bulk", {
      semesterId: sem2Id,
      classGroupIds: [cls2Id],
      subjectIds: [subLabId],
      values: { theorySessions: 0, practicalSessions: 1, theoryPeriods: 1, practicalPeriods: 2, roomType: "CLASSROOM", practicalRoomType: "LABORATORY", practicalCapabilities: ["COMPUTING_LAB"] },
    }), 200);

    // Create MANUAL assignment for subTheoryId -> fac2Id (must remain protected on reallocate)
    await prisma.facultySubjectAssignment.create({
      data: { facultyId: fac2Id, classGroupId: cls2Id, subjectId: subTheoryId, covers: "THEORY", source: "MANUAL" },
    });

    // Initial allocation covers subLabId automatically
    const r1 = A(await ia.post("/api/v1/teaching/allocation/runs", { semesterId: sem2Id, replaceAuto: false }), 201);
    A(await ia.post(`/api/v1/teaching/allocation/runs/${r1.id}/commit`, {}), 200);

    // Readiness with replaceAuto=false -> ALL_ASSIGNED (not a blocker defect!)
    const rdFalse = A(await ia.get(`/api/v1/teaching/allocation/readiness?semesterId=${sem2Id}&replaceAuto=false`), 200);
    expect(rdFalse.status).toBe("ALL_ASSIGNED");
    expect(rdFalse.canReallocate).toBe(true);
    expect(rdFalse.blockers).toHaveLength(0);

    // Readiness with replaceAuto=true -> READY_REALLOCATE
    const rdTrue = A(await ia.get(`/api/v1/teaching/allocation/readiness?semesterId=${sem2Id}&replaceAuto=true`), 200);
    expect(rdTrue.status).toBe("READY_REALLOCATE");
    expect(rdTrue.ready).toBe(true);
    expect(rdTrue.counts.replaceableAuto).toBe(1);
    expect(rdTrue.counts.existingAssignmentsHonoured).toBe(1);

    // Reallocate preview without mutating DB, replacing subLabId with fac2Id
    const r2 = A(await ia.post("/api/v1/teaching/allocation/runs", { semesterId: sem2Id, replaceAuto: true }), 201);
    expect(r2.result.preservedManual.length).toBe(1);
    expect(r2.result.previousAuto.length).toBe(1);

    const labCompId = r2.result.components[0].id;
    A(await ia.patch(`/api/v1/teaching/allocation/runs/${r2.id}`, {
      changes: [{ componentId: labCompId, facultyId: fac2Id, fixed: true }],
    }), 200);
    const committed = A(await ia.post(`/api/v1/teaching/allocation/runs/${r2.id}/commit`, {}), 200);
    expect(committed.ended).toBe(1);
    expect(committed.created).toBe(1);

    // Manual assignment for subTheoryId is still active and untouched
    const liveManual = await prisma.facultySubjectAssignment.findFirst({ where: { classGroupId: cls2Id, subjectId: subTheoryId, endedAt: null } });
    expect(liveManual?.source).toBe("MANUAL");
    expect(liveManual?.facultyId).toBe(fac2Id);
  });

  it("enforces specialized lab compatibility and timetable staleness on faculty change", async () => {
    // Generate timetable: subLabId requires COMPUTING_LAB, so it MUST pick labMultiId (not labPhysicsId)
    const gen = A(await ia.post("/api/v1/timetable/timetables/generate", { semesterId: sem2Id, name: "Lab Compat Draft" }), 201);
    const labSess = gen.sessions.find((s: any) => s.subjectId === subLabId);
    expect(labSess.roomId).toBe(labMultiId);

    // Manual move to incompatible Physics Lab must fail with ROOM_CAPABILITY
    const badRoom = A(await ia.patch(`/api/v1/timetable/timetables/${gen.id}/sessions/${labSess.id}`, {
      rev: gen.rev,
      roomId: labPhysicsId,
    }), 422);
    expect(badRoom.error.details.some((d: any) => d.code === "ROOM_CAPABILITY")).toBe(true);

    // Now change active faculty assignment for subTheoryId -> fac1Id (making draft stale)
    await prisma.facultySubjectAssignment.updateMany({ where: { classGroupId: cls2Id, subjectId: subTheoryId, endedAt: null }, data: { endedAt: new Date() } });
    await prisma.facultySubjectAssignment.create({ data: { facultyId: fac1Id, classGroupId: cls2Id, subjectId: subTheoryId, covers: "THEORY", source: "MANUAL" } });

    const val = A(await ia.post(`/api/v1/timetable/timetables/${gen.id}/validate`), 200);
    expect(val.staleFacultyCount).toBeGreaterThan(0);
    expect(val.warnings.some((w: any) => w.code === "TIMETABLE_STALE_FACULTY")).toBe(true);

    // Publish must refuse stale faculty assignments
    const pub = A(await ia.post(`/api/v1/timetable/timetables/${gen.id}/publish`, { rev: gen.rev }), 422);
    expect(pub.error.details.some((d: any) => d.code === "NOT_THE_APPROVED_ASSIGNMENT")).toBe(true);
  });

  it("excludes Semester 1 cadets from Semester 2 allotment unless progression enrolment exists", async () => {
    A(await ia.post("/api/v1/allotment/rules", {
      name: `Rule S2 ${t}`, academicYearId: yearId, courseId, semesterId: sem2Id, targetClassId: cls2Id, priority: 100, maxCapacity: 10,
    }), 201);

    const prev1 = A(await ia.post("/api/v1/allotment/preview", { academicYearId: yearId, courseId, semesterId: sem2Id }), 201);
    expect(prev1.eligible).toBe(1);
    expect(prev1.summary.toAllocate).toBe(1);
    expect(prev1.summary.excluded).toBe(1);
    expect(prev1.resolved.excluded[0].academyNumber).toBe(`CL1-${t}`);
    expect(prev1.resolved.excluded[0].reason).toBe("SEMESTER_MISMATCH");

    // Add legitimate Semester 2 progression enrolment for cadetSem1Id -> now eligible = 2
    await prisma.cadetAcademicEnrollment.create({
      data: { cadetId: cadetSem1Id, streamId, semesterNo: 2, state: "ACTIVE" },
    });
    const prev2 = A(await ia.post("/api/v1/allotment/preview", { academicYearId: yearId, courseId, semesterId: sem2Id }), 201);
    expect(prev2.eligible).toBe(2);
    expect(prev2.summary.excluded).toBe(0);
  });
});
