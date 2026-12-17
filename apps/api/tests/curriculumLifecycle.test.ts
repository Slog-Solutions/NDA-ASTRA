import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeFixture, makeUser, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let fx: Fixture, admin: S, inst: S, t: string;
let streamId: string, sem2: string;
const subj: string[] = [];
const C = "/api/v1/masters/curricula";

beforeAll(async () => {
  await bootRbac();
  fx = await makeFixture();
  t = fx.t;
  admin = await login((await makeUser("RESULT_ADMIN", t, "curAdmin")).username);
  inst = await login(fx.facultyA.username);
  const year = (await prisma.semester.findUniqueOrThrow({ where: { id: fx.semester.id } })).academicYearId;
  sem2 = (await prisma.semester.create({ data: { academicYearId: year, number: 2, label: `ITEST sem2 ${t}`, isDemo: true } })).id;
  streamId = (await prisma.academicStream.create({ data: { code: `CUR-${t}`, name: "ITEST curriculum stream", isDemo: true } })).id;
  for (let i = 0; i < 4; i++) subj.push((await prisma.subject.create({ data: { code: `CS${i}-${t}`, name: `ITEST subject ${i}`, isDemo: true } })).id);
});

/** DRAFT with 3 mappings (one elective, one with 2-decimal credits) → confirmed */
async function confirmedCurriculum(stream = streamId, label = "ITEST base") {
  const c = await admin.post(C, { streamId: stream, label });
  expect(c.status).toBe(201);
  for (const [i, [sem, cr, el]] of ([[fx.semester.id, 3.5, false], [fx.semester.id, 2.25, true], [sem2, 4, false]] as const).entries())
    expect((await admin.post(`${C}/${c.body.id}/subjects`, { semesterId: sem, subjectId: subj[i], credits: cr, isElective: el })).status).toBe(201);
  const ok = await admin.post(`${C}/${c.body.id}/confirm`, { reason: "Confirmed for the itest" });
  expect(ok.status).toBe(200);
  return c.body.id as string;
}
const rows = (id: string) => prisma.curriculumSubject.findMany({ where: { curriculumId: id }, orderBy: [{ semesterId: "asc" }, { subjectId: "asc" }] });

describe("revision of a confirmed curriculum", () => {
  let v1: string, v2: string;
  it("clones every mapping into the next DRAFT with lineage, reason and actor; the source is untouched", async () => {
    v1 = await confirmedCurriculum();
    const conf = await prisma.curriculumVersion.findUniqueOrThrow({ where: { id: v1 } });
    expect(conf).toMatchObject({ status: "CONFIRMED", confirmReason: "Confirmed for the itest" });
    expect(conf.confirmedById).toBeTruthy();
    expect(conf.confirmedAt).toBeTruthy();
    const before = JSON.stringify(await rows(v1));

    const r = await admin.post(`${C}/${v1}/revise`, { reason: "Credit review for next intake (itest)" });
    expect(r.status).toBe(201);
    v2 = r.body.draft.id;
    expect(r.body.draft).toMatchObject({ version: 2, status: "DRAFT", revisedFromId: v1, revisionReason: "Credit review for next intake (itest)" });
    expect(r.body.draft.createdById).toBeTruthy();
    expect(r.body.summary).toMatchObject({ copiedSubjects: 3, electives: 1, totalCredits: 9.75, creditsBySemester: { "1": 5.75, "2": 4 }, inactiveSubjects: [] });
    // every mapping preserved exactly (subject, semester, credits, elective flag)
    const a = await rows(v1), b = await rows(v2);
    expect(b.map((x) => [x.subjectId, x.semesterId, Number(x.credits), x.isElective])).toEqual(a.map((x) => [x.subjectId, x.semesterId, Number(x.credits), x.isElective]));
    // source unchanged
    expect(JSON.stringify(await rows(v1))).toBe(before);
    expect((await prisma.curriculumVersion.findUniqueOrThrow({ where: { id: v1 } })).status).toBe("CONFIRMED");
    expect(await prisma.auditEvent.count({ where: { action: "curriculum.revised", entityId: v2 } })).toBe(1);
  });

  it("only a confirmed version can be revised; one open draft per stream; permission required", async () => {
    expect((await admin.post(`${C}/${v2}/revise`, { reason: "revising a draft" })).body.error.code).toBe("NOT_CONFIRMED");
    const dup = await admin.post(`${C}/${v1}/revise`, { reason: "second revision attempt" });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("DRAFT_EXISTS");
    expect(dup.body.error.details.draftId).toBe(v2);
    expect((await inst.post(`${C}/${v1}/revise`, { reason: "instructor attempt" })).status).toBe(403);
    expect((await admin.post(`${C}/${v1}/revise`, { reason: "x" })).status).toBe(400);
    expect((await admin.post(`${C}/${v1}/revise`, { reason: "unknown field", surprise: 1 })).status).toBe(400);
  });

  it("concurrent revision requests: exactly one draft is created", async () => {
    const stream2 = (await prisma.academicStream.create({ data: { code: `CURB-${t}`, name: "ITEST stream B", isDemo: true } })).id;
    const id = await confirmedCurriculum(stream2, "ITEST concurrent");
    const res = await Promise.all([1, 2, 3].map(() => admin.post(`${C}/${id}/revise`, { reason: "concurrent revision itest" })));
    expect(res.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await prisma.curriculumVersion.count({ where: { streamId: stream2, status: "DRAFT" } })).toBe(1);
    expect(await prisma.curriculumVersion.count({ where: { streamId: stream2 } })).toBe(2);
  });

  it("clone is atomic: a failure while copying leaves no partial curriculum", async () => {
    const stream3 = (await prisma.academicStream.create({ data: { code: `CURC-${t}`, name: "ITEST stream C", isDemo: true } })).id;
    const c = await admin.post(C, { streamId: stream3, label: "ITEST atomic" });
    await admin.post(`${C}/${c.body.id}/subjects`, { semesterId: fx.semester.id, subjectId: subj[0], credits: 29.99 });
    await admin.post(`${C}/${c.body.id}/confirm`, { reason: "Confirmed for atomic itest" });
    // a temporary trigger makes the copy of this mapping fail half-way through the clone transaction
    await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION itest_fail_clone() RETURNS trigger AS $$ BEGIN
      IF NEW.credits = 29.99 AND EXISTS (SELECT 1 FROM "CurriculumVersion" v WHERE v.id = NEW."curriculumId" AND v."revisedFromId" IS NOT NULL) THEN RAISE EXCEPTION 'itest forced clone failure'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER itest_fail_clone_trg BEFORE INSERT ON "CurriculumSubject" FOR EACH ROW EXECUTE FUNCTION itest_fail_clone()`);
    try {
      const r = await admin.post(`${C}/${c.body.id}/revise`, { reason: "atomicity itest revision" });
      expect(r.status).toBeGreaterThanOrEqual(500);
      expect(await prisma.curriculumVersion.count({ where: { streamId: stream3 } })).toBe(1); // no half-created draft
      expect(await prisma.auditEvent.count({ where: { action: "curriculum.revised", reason: "atomicity itest revision" } })).toBe(0);
    } finally {
      await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS itest_fail_clone_trg ON "CurriculumSubject"`);
      await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS itest_fail_clone()`);
    }
    // and after the fault is gone the same revision succeeds
    expect((await admin.post(`${C}/${c.body.id}/revise`, { reason: "atomicity retry itest" })).status).toBe(201);
  });

  describe("draft management", () => {
    it("edits metadata and mappings; rejects invalid values and duplicates", async () => {
      expect((await admin.patch(`${C}/${v2}`, { label: "ITEST revised label", effectiveFrom: "2031-01-01" })).body.label).toBe("ITEST revised label");
      expect((await admin.patch(`${C}/${v2}`, {})).status).toBe(400);
      const d = await admin.get(`${C}/${v2}`);
      expect(d.body.revisedFrom.id).toBe(v1);
      const [m1, m2, m3] = d.body.subjects as { id: string; subjectId: string; semesterId: string }[];
      const sorted = [...d.body.subjects].sort((a: any, b: any) => a.subject.code.localeCompare(b.subject.code));
      const row = (code: string) => sorted.find((x: any) => x.subject.code === code);
      const rA = row(`CS0-${t}`), rB = row(`CS1-${t}`), rC = row(`CS2-${t}`);
      expect([m1, m2, m3].length).toBe(3);
      // credits / elective
      const ed = await admin.patch(`${C}/${v2}/subjects/${rA.id}`, { credits: 3.75, isElective: true });
      expect(ed.status).toBe(200);
      expect(ed.body).toMatchObject({ credits: 3.75, isElective: true });
      for (const bad of [0, -1, 31, 2.555]) expect((await admin.patch(`${C}/${v2}/subjects/${rA.id}`, { credits: bad })).status).toBe(400);
      expect((await admin.patch(`${C}/${v2}/subjects/${rA.id}`, {})).status).toBe(400);
      // change association: subject 3 is free, semester 2 for rA is free
      expect((await admin.patch(`${C}/${v2}/subjects/${rA.id}`, { subjectId: subj[3] })).body.subjectId).toBe(subj[3]);
      expect((await admin.patch(`${C}/${v2}/subjects/${rA.id}`, { semesterId: sem2 })).body.semesterId).toBe(sem2);
      // duplicate mapping (subject1 already in semester 1) → 409
      expect((await admin.patch(`${C}/${v2}/subjects/${rA.id}`, { subjectId: subj[1], semesterId: fx.semester.id })).status).toBe(409);
      // invalid references
      expect((await admin.patch(`${C}/${v2}/subjects/${rB.id}`, { subjectId: "nope" })).status).toBe(404);
      expect((await admin.patch(`${C}/${v2}/subjects/${rB.id}`, { semesterId: "nope" })).status).toBe(404);
      expect((await admin.post(`${C}/${v2}/subjects`, { semesterId: fx.semester.id, subjectId: subj[1], credits: 1 })).status).toBe(409);
      // remove a mapping
      expect((await admin.delete(`${C}/${v2}/subjects/${rC.id}`)).status).toBe(200);
      expect(await prisma.curriculumSubject.count({ where: { curriculumId: v2 } })).toBe(2);
      // the confirmed source is still intact
      expect(await prisma.curriculumSubject.count({ where: { curriculumId: v1 } })).toBe(3);
    });

    it("confirmed versions are immutable through every endpoint", async () => {
      const [m] = await rows(v1);
      expect((await admin.patch(`${C}/${v1}`, { label: "tamper" })).body.error.code).toBe("CURRICULUM_FROZEN");
      expect((await admin.patch(`${C}/${v1}/subjects/${m!.id}`, { credits: 9 })).body.error.code).toBe("CURRICULUM_FROZEN");
      expect((await admin.delete(`${C}/${v1}/subjects/${m!.id}`)).body.error.code).toBe("CURRICULUM_FROZEN");
      expect((await admin.post(`${C}/${v1}/subjects`, { semesterId: sem2, subjectId: subj[3], credits: 1 })).body.error.code).toBe("CURRICULUM_FROZEN");
      expect((await admin.delete(`${C}/${v1}`, { reason: "attempt to discard history" })).body.error.code).toBe("CURRICULUM_FROZEN");
      expect(Number((await rows(v1)).find((x) => x.id === m!.id)!.credits)).not.toBe(9);
    });

    it("history, lineage and diff; confirming the revision makes it the effective version without touching v1", async () => {
      const diff = await admin.get(`${C}/${v1}/diff?against=${v2}`);
      expect(diff.status).toBe(200);
      expect(diff.body.removed.length + diff.body.added.length + diff.body.changed.length).toBeGreaterThan(0);
      expect((await admin.get(`${C}/${v1}/diff?against=nope`)).status).toBe(404);

      const h = await admin.get(`${C}/${v2}/history`);
      expect(h.body.lineage.map((x: any) => x.version)).toEqual([1, 2]);
      expect(h.body.versions.map((x: any) => x.version)).toEqual([1, 2]);
      expect(h.body.effectiveVersionId).toBe(v1); // a draft is never effective while a confirmed version exists

      const ok = await admin.post(`${C}/${v2}/confirm`, { reason: "Revision approved for next intake (itest)" });
      expect(ok.status).toBe(200);
      const h2 = await admin.get(`${C}/${v2}/history`);
      expect(h2.body.effectiveVersionId).toBe(v2);
      expect(h2.body.versions.find((x: any) => x.id === v2)).toMatchObject({ confirmReason: "Revision approved for next intake (itest)", effective: true });
      expect((await prisma.curriculumVersion.findUniqueOrThrow({ where: { id: v1 } })).status).toBe("CONFIRMED");
      expect(await prisma.auditEvent.count({ where: { action: "curriculum.confirmed", entityId: v2 } })).toBe(1);
      // confirmed → can be revised again (v3), lineage grows
      const r3 = await admin.post(`${C}/${v2}/revise`, { reason: "third revision itest" });
      expect(r3.body.draft.version).toBe(3);
      expect((await admin.get(`${C}/${r3.body.draft.id}/history`)).body.lineage.map((x: any) => x.version)).toEqual([1, 2, 3]);
    });

    it("an unused draft can be discarded (audited); instructors cannot", async () => {
      const c = await admin.post(C, { streamId: (await prisma.academicStream.create({ data: { code: `CURD-${t}`, name: "ITEST stream D", isDemo: true } })).id, label: "ITEST disposable" });
      await admin.post(`${C}/${c.body.id}/subjects`, { semesterId: fx.semester.id, subjectId: subj[0], credits: 2 });
      expect((await inst.delete(`${C}/${c.body.id}`, { reason: "instructor attempt" })).status).toBe(403);
      expect((await admin.delete(`${C}/${c.body.id}`, {})).status).toBe(400); // reason is mandatory
      expect((await admin.delete(`${C}/${c.body.id}`, { reason: "Created by mistake (itest)" })).status).toBe(200);
      expect(await prisma.curriculumVersion.count({ where: { id: c.body.id } })).toBe(0);
      expect(await prisma.curriculumSubject.count({ where: { curriculumId: c.body.id } })).toBe(0);
      const ev = await prisma.auditEvent.findFirstOrThrow({ where: { action: "curriculum.discarded", entityId: c.body.id } });
      expect(JSON.stringify(ev.before)).toContain("mappings");
    });
  });
});
