import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeFixture, makeUser, tag, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let f: Fixture, admin: S, admin2: S, inst: S, t: string, deptCode: string, subjCode: string, clsCode: string;

beforeAll(async () => {
  await bootRbac();
  f = await makeFixture();
  t = f.t;
  admin = await login((await makeUser("RESULT_ADMIN", t, "impAdmin")).username);
  admin2 = await login((await makeUser("RESULT_ADMIN", t, "impAdmin2")).username);
  inst = await login(f.facultyA.username);
  deptCode = `ITD-${t}`;
  subjCode = (await prisma.subject.findUniqueOrThrow({ where: { id: f.subject.id } })).code;
  clsCode = (await prisma.classGroup.findUniqueOrThrow({ where: { id: f.cls.id } })).code;
  await prisma.department.create({ data: { code: deptCode, name: "itest dept", isDemo: true } });
});

const FAC = "/api/v1/faculty/import";
const SUB = "/api/v1/masters/subjects/import";
const SCH = "/api/v1/examination-schedules/import";

describe("faculty import", () => {
  const head = "employeeNo,fullName,rank,designation,email,phone,qualifications,specialization,departmentCodes";
  it("exposes spec + CSV template; instructors are refused", async () => {
    const spec = await admin.get(`${FAC}/spec`);
    expect(spec.status).toBe(200);
    expect(spec.body).toMatchObject({ format: "csv", maxRows: 500 });
    const tpl = await admin.get(`${FAC}/template`);
    expect(tpl.headers["content-type"]).toContain("text/csv");
    expect(tpl.text.trim()).toBe(head);
    expect((await inst.get(`${FAC}/template`)).status).toBe(403);
    expect((await inst.post(`${FAC}/preview`, { csv: head })).status).toBe(403);
  });

  it("reports row-level errors, blocks commit, and writes nothing", async () => {
    const existing = await prisma.faculty.create({ data: { employeeNo: `E-EX-${t}`, fullName: "ITEST existing", isDemo: true } });
    const csv = [head, `E-OK-${t},ITEST Ok,,,ok@example.test,,,,${deptCode}`, `${existing.employeeNo},Dup,,,,,,,`, `E-BAD-${t},,,,not-an-email,,,,NOPE`, `E-OK-${t},Twice,,,,,,,`].join("\n");
    const p = await admin.post(`${FAC}/preview`, { csv });
    expect(p.status).toBe(200);
    expect(p.body.canCommit).toBe(false);
    expect(p.body.errorCount).toBe(4); // row 1 is also flagged: its employeeNo repeats in row 4
    const errs = p.body.rows.map((r: any) => r.errors.join("|"));
    expect(errs[1]).toContain("already exists");
    expect(errs[2]).toContain("fullName is required");
    expect(errs[2]).toContain("email");
    expect(errs[2]).toContain("NOPE");
    expect(errs[3]).toContain("duplicate employeeNo within this file");
    const c = await admin.post(`${FAC}/commit`, { csv, previewToken: p.body.previewToken });
    expect(c.status).toBe(422);
    expect(c.body.error.code).toBe("IMPORT_INVALID");
    expect(await prisma.faculty.count({ where: { employeeNo: `E-OK-${t}` } })).toBe(0); // all-or-nothing
  });

  it("commits only with a valid preview token; creates no login accounts; repeat commit fails", async () => {
    const csv = [head, `E-A-${t},ITEST A1,Maj,Instr,a1@example.test,,,,${deptCode}`, `E-B-${t},ITEST B1,,,,,,,`].join("\n");
    const users = await prisma.user.count();
    expect((await admin.post(`${FAC}/commit`, { csv })).status).toBe(400); // token required
    const p = await admin.post(`${FAC}/preview`, { csv });
    expect(p.body.canCommit).toBe(true);
    expect((await admin2.post(`${FAC}/commit`, { csv, previewToken: p.body.previewToken })).body.error.code).toBe("STALE_IMPORT_PREVIEW"); // token is bound to the previewing user
    expect((await admin.post(`${FAC}/commit`, { csv: csv + "\n", previewToken: p.body.previewToken })).body.error?.code).toBe("STALE_IMPORT_PREVIEW"); // tampered CSV
    const c = await admin.post(`${FAC}/commit`, { csv, previewToken: p.body.previewToken });
    expect(c.status).toBe(201);
    expect(c.body).toMatchObject({ imported: 2, created: 2, userAccountsCreated: 0 });
    expect(await prisma.user.count()).toBe(users);
    const f1 = await prisma.faculty.findUniqueOrThrow({ where: { employeeNo: `E-A-${t}` }, include: { departments: true } });
    expect(f1.departments).toHaveLength(1);
    expect(f1.userId).toBeNull();
    const again = await admin.post(`${FAC}/commit`, { csv, previewToken: p.body.previewToken });
    expect([409, 422]).toContain(again.status); // never imports twice
    expect(await prisma.faculty.count({ where: { employeeNo: `E-A-${t}` } })).toBe(1);
    expect(await prisma.auditEvent.count({ where: { action: "faculty.bulk_imported" } })).toBeGreaterThan(0);
  });

  it("rejects an expired token and the formula-injection guard", async () => {
    const csv = [head, `E-X-${t},ITEST X,,,,,,,`].join("\n");
    const expired = await admin.post(`${FAC}/commit`, { csv, previewToken: `${Date.now() - 1000}.deadbeef` });
    expect(expired.body.error.code).toBe("IMPORT_PREVIEW_EXPIRED");
    const inj = await admin.post(`${FAC}/preview`, { csv: [head, `E-Y-${t},=cmd|' /C calc'!A0,,,,,,,`].join("\n") });
    expect(inj.body.canCommit).toBe(false);
    expect(inj.body.rows[0].errors.join()).toContain("formula injection");
  });

  it("rejects unknown/missing columns", async () => {
    expect((await admin.post(`${FAC}/preview`, { csv: "fullName\nX" })).body.error.code).toBe("IMPORT_COLUMNS");
    expect((await admin.post(`${FAC}/preview`, { csv: `${head},bogus\nA,B,,,,,,,,` })).body.error.code).toBe("IMPORT_COLUMNS");
  });
});

describe("subject import", () => {
  const head = "code,name,departmentCode,streamCode,curriculumVersion,semesterLabel,credits,isElective";
  it("creates subjects, optional DRAFT curriculum mapping, never overwrites or touches non-DRAFT curricula", async () => {
    const stream = await prisma.academicStream.create({ data: { code: `ITS-${t}`, name: "s", isDemo: true } });
    const draft = await prisma.curriculumVersion.create({ data: { streamId: stream.id, version: 1, label: "d", status: "DRAFT" } });
    await prisma.curriculumVersion.create({ data: { streamId: stream.id, version: 2, label: "c", status: "CONFIRMED" } });
    const year = await prisma.academicYear.create({ data: { label: `ITY-${t}`, startDate: new Date("2031-01-01"), endDate: new Date("2031-12-31"), isDemo: true } });
    const semLabel = `ITSEM-${t}`;
    await prisma.semester.create({ data: { academicYearId: year.id, number: 1, label: semLabel, isDemo: true } });
    const csv = [
      head,
      `ITSUB-${t}-1,Alpha,${deptCode},${stream.code},1,${semLabel},3.5,no`,
      `ITSUB-${t}-2,Beta,,,,,,`,
      `${subjCode},Whatever,,,,,,`, // exists, no mapping → refused
      `ITSUB-${t}-3,Gamma,,${stream.code},2,${semLabel},3,no`, // CONFIRMED curriculum → refused
      `ITSUB-${t}-4,Delta,,${stream.code},1,${semLabel},,`, // partial mapping
      `ITSUB-${t}-5,Eps,NODEPT,,,,,`,
    ].join("\n");
    const p = await admin.post(`${SUB}/preview`, { csv });
    expect(p.status).toBe(200);
    const e = p.body.rows.map((r: any) => r.errors.join("|"));
    expect(e[0]).toBe("");
    expect(e[1]).toBe("");
    expect(e[2]).toContain("never overwritten");
    expect(e[3]).toContain("CONFIRMED");
    expect(e[4]).toContain("together");
    expect(e[5]).toContain("NODEPT");
    // only the clean rows
    const clean = [head, `ITSUB-${t}-1,Alpha,${deptCode},${stream.code},1,${semLabel},3.5,no`, `ITSUB-${t}-2,Beta,,,,,,`].join("\n");
    const p2 = await admin.post(`${SUB}/preview`, { csv: clean });
    expect(p2.body.canCommit).toBe(true);
    const c = await admin.post(`${SUB}/commit`, { csv: clean, previewToken: p2.body.previewToken });
    expect(c.status).toBe(201);
    expect(c.body).toMatchObject({ imported: 2, subjectsCreated: 2, curriculumMappingsCreated: 1 });
    const s1 = await prisma.subject.findUniqueOrThrow({ where: { code: `ITSUB-${t}-1` }, include: { curricula: true } });
    expect(s1.curricula).toHaveLength(1);
    expect(s1.curricula[0]!.curriculumId).toBe(draft.id);
    expect(Number(s1.curricula[0]!.credits)).toBe(3.5);
    // an existing subject can be mapped (not renamed) once; mapping it again is refused
    const map = [head, `ITSUB-${t}-2,Beta,,${stream.code},1,${semLabel},2,yes`].join("\n");
    const mp = await admin.post(`${SUB}/preview`, { csv: map });
    expect(mp.body.canCommit).toBe(true);
    expect((await admin.post(`${SUB}/commit`, { csv: map, previewToken: mp.body.previewToken })).status).toBe(201);
    expect((await admin.post(`${SUB}/preview`, { csv: map })).body.rows[0].errors.join()).toContain("already mapped");
    expect((await admin.post(`${SUB}/preview`, { csv: [head, `ITSUB-${t}-2,Renamed,,${stream.code},1,${semLabel},2,`].join("\n") })).body.rows[0].errors.join()).toContain("never renames");
  });

  it("is refused for roles without subject.manage", async () => {
    expect((await inst.post(`${SUB}/preview`, { csv: head })).status).toBe(403);
  });

  it("goes stale when the database changes between preview and commit", async () => {
    const code = `ITSTALE-${tag()}`;
    const csv = [head, `${code},Stale,,,,,,`].join("\n");
    const p = await admin.post(`${SUB}/preview`, { csv });
    await prisma.subject.create({ data: { code, name: "raced", isDemo: true } }); // someone else creates it first
    const c = await admin.post(`${SUB}/commit`, { csv, previewToken: p.body.previewToken });
    expect(c.status).toBe(409);
    expect(c.body.error.code).toBe("STALE_IMPORT_PREVIEW");
  });
});

describe("examination schedule import", () => {
  const head = "examTypeCode,title,startsAt,endsAt,venue,notes,subjectCode,classCode,semesterLabel,assessmentTitle";
  it("validates references, clashes and window; commits unpublished schedules atomically", async () => {
    const et = await prisma.examinationType.findFirstOrThrow({ where: { assessments: { some: { id: f.assessment.id } } } });
    const cls = { id: f.cls.id };
    const csv = [
      head,
      `${et.code},Paper-${t},2031-03-01T09:00,2031-03-01T12:00,Hall,,${subjCode},${clsCode},,ITEST`,
      `${et.code},Overlap,2031-03-01T11:00,2031-03-01T13:00,,,,${clsCode},,`, // overlaps row 1 in file
      `NOPE,Bad type,2031-03-02T09:00,2031-03-02T10:00,,,,,,`,
      `${et.code},Backwards,2031-03-03T10:00,2031-03-03T09:00,,,,,,`,
      `${et.code},Bad assessment,2031-03-04T09:00,2031-03-04T10:00,,,${subjCode},${clsCode},,NoSuchAssessment`,
    ].join("\n");
    const p = await admin.post(`${SCH}/preview`, { csv });
    expect(p.status).toBe(200);
    const e = p.body.rows.map((r: any) => r.errors.join("|"));
    expect(e[0]).toBe("");
    expect(e[1]).toContain("overlaps");
    expect(e[2]).toContain("examTypeCode");
    expect(e[3]).toContain("after startsAt");
    expect(e[4]).toContain("no assessment");
    expect(p.body.canCommit).toBe(false);
    expect((await admin.post(`${SCH}/commit`, { csv, previewToken: p.body.previewToken })).status).toBe(422);
    expect(await prisma.examinationSchedule.count({ where: { title: `Paper-${t}` } })).toBe(0);

    const ok = [head, `${et.code},Paper-${t},2031-03-01T09:00,2031-03-01T12:00,Hall,,${subjCode},${clsCode},,ITEST`].join("\n");
    const p2 = await admin.post(`${SCH}/preview`, { csv: ok });
    expect(p2.body.canCommit).toBe(true);
    const c = await admin.post(`${SCH}/commit`, { csv: ok, previewToken: p2.body.previewToken });
    expect(c.status).toBe(201);
    expect(c.body).toMatchObject({ imported: 1, published: 0 });
    const row = await prisma.examinationSchedule.findFirstOrThrow({ where: { title: `Paper-${t}`, classGroupId: cls.id } });
    expect(row.published).toBe(false);
    expect(row.assessmentId).toBe(f.assessment.id);
    expect(row.startsAt.toISOString()).toBe("2031-03-01T03:30:00.000Z"); // 09:00 IST
    // same class, overlapping period, already in the database
    const clash = await admin.post(`${SCH}/preview`, { csv: [head, `${et.code},Clash,2031-03-01T10:00,2031-03-01T11:00,,,,${clsCode},,`].join("\n") });
    expect(clash.body.rows[0].errors.join()).toContain("already has");
    expect((await inst.post(`${SCH}/preview`, { csv: head })).status).toBe(403);
  });
});
