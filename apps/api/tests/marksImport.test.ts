import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeFixture, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let f: Fixture, instA: S, instB: S, A: string, nos: string[];

beforeAll(async () => {
  await bootRbac();
  f = await makeFixture();
  instA = await login(f.facultyA.username);
  instB = await login(f.facultyB.username);
  A = `/api/v1/marks/assessments/${f.assessment.id}`;
  nos = (await prisma.cadet.findMany({ where: { id: { in: f.cadets.map((c) => c.id) } }, orderBy: { academyNumber: "asc" } })).map((c) => c.academyNumber);
});

const csv = (rows: string[]) => ["academyNumber,marks,status", ...rows].join("\n");

describe("bulk marks import", () => {
  it("template lists exactly the roster of the assessment", async () => {
    const r = await instA.get(`${A}/import/template`);
    expect(r.status).toBe(200);
    expect(r.headers["content-type"]).toContain("text/csv");
    for (const n of nos) expect(r.text).toContain(n);
  });

  it("previews valid rows with existing vs proposed values and writes nothing", async () => {
    const r = await instA.post(`${A}/import/preview`, { csv: csv([`${nos[0]},0,`, `${nos[1]},42.5,`, `${nos[2]},,ABSENT`]) });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ total: 3, validCount: 3, errorCount: 0, canCommit: true, maxMarks: 50 });
    expect(r.body.rows[0].proposed.marks).toBe(0); // a legitimate zero is preserved
    expect(r.body.rows[2].proposed).toMatchObject({ marks: null, isAbsent: true });
    expect(await prisma.marksEntry.count({ where: { assessmentId: f.assessment.id } })).toBe(0);
  });

  it("reports row-level errors and refuses to commit invalid files (no partial write)", async () => {
    const bad = csv([`${nos[0]},51,`, `=cmd|' /C calc'!A0,10,`, `NOPE-1,5,`, `${nos[1]},abc,`, `${nos[2]},10,`, `${nos[2]},11,`]);
    const p = await instA.post(`${A}/import/preview`, { csv: bad });
    expect(p.body.canCommit).toBe(false);
    const codes = p.body.rows.flatMap((x: any) => x.errors.map((e: any) => e.code));
    expect(codes).toEqual(expect.arrayContaining(["UNSAFE_CELL", "NOT_IN_CLASS", "BAD_MARKS", "DUPLICATE_ROW"]));
    expect(p.body.rows[0].errors.length).toBeGreaterThan(0); // 51 > max 50
    const c = await instA.post(`${A}/import/commit`, { csv: bad, stateToken: p.body.stateToken });
    expect(c.status).toBe(409);
    expect(await prisma.marksEntry.count({ where: { assessmentId: f.assessment.id } })).toBe(0);
  });

  it("commit requires the preview token and rejects a stale preview", async () => {
    const file = csv([`${nos[0]},10,`]);
    expect((await instA.post(`${A}/import/commit`, { csv: file })).status).toBe(400);
    const p = await instA.post(`${A}/import/preview`, { csv: file });
    const save = await instA.put(`${A}/entries`, { entries: [{ cadetId: f.cadets.find((c) => true)!.id, marks: 1 }] });
    expect(save.status).toBe(200); // state changes after the preview
    const c = await instA.post(`${A}/import/commit`, { csv: file, stateToken: p.body.stateToken });
    expect(c.status).toBe(409);
    expect(c.body.error.code).toBe("STALE_IMPORT_PREVIEW");
  });

  it("commits atomically through the normal write path, then submission works", async () => {
    const file = csv([`${nos[0]},30,`, `${nos[1]},0,`, `${nos[2]},,ATC`]);
    const p = await instA.post(`${A}/import/preview`, { csv: file });
    expect(p.body.canCommit).toBe(true);
    const c = await instA.post(`${A}/import/commit`, { csv: file, stateToken: p.body.stateToken });
    expect(c.status).toBe(200);
    expect(c.body.imported).toBe(3);
    const rows = await prisma.marksEntry.findMany({ where: { assessmentId: f.assessment.id, attempt: 1 }, include: { cadet: true } });
    const by = Object.fromEntries(rows.map((r) => [r.cadet.academyNumber, r]));
    expect(Number(by[nos[0]!]!.marks)).toBe(30);
    expect(Number(by[nos[1]!]!.marks)).toBe(0);
    expect(by[nos[2]!]!.isAtc).toBe(true);
    expect(await prisma.auditEvent.count({ where: { action: "marks.bulk_imported", entityId: f.assessment.id } })).toBe(1);
    // replaying the same (now stale) preview must not write again
    expect((await instA.post(`${A}/import/commit`, { csv: file, stateToken: p.body.stateToken })).status).toBe(409);
    expect((await instA.post(`${A}/submit`, {})).status).toBe(200);
  });

  it("an instructor not assigned to the class cannot preview, commit or download the template", async () => {
    for (const r of [await instB.get(`${A}/import/template`), await instB.post(`${A}/import/preview`, { csv: csv([`${nos[0]},1,`]) }), await instB.post(`${A}/import/commit`, { csv: csv([`${nos[0]},1,`]), stateToken: "x" })])
      expect([403, 404]).toContain(r.status);
  });

  it("refuses imports once marks are submitted (use the correction workflow)", async () => {
    const p = await instA.post(`${A}/import/preview`, { csv: csv([`${nos[0]},31,`]) });
    expect(p.body.canCommit).toBe(false);
    expect(p.body.rows[0].errors.map((e: any) => e.code)).toContain("NOT_EDITABLE");
  });
});
