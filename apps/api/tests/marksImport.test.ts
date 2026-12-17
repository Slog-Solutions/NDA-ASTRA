import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeFixture, makeUser, type Fixture } from "./helpers.js";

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

// ───────────────────────── hardening ─────────────────────────
describe("bulk marks import — hardening", () => {
  let g: Fixture, a: S, other: S, base: string, gnos: string[];
  const hc = (rows: string[]) => ["academyNumber,marks,status", ...rows].join("\n");
  beforeAll(async () => {
    g = await makeFixture();
    a = await login(g.facultyA.username);
    other = await login(g.facultyB.username);
    base = `/api/v1/marks/assessments/${g.assessment.id}`;
    gnos = (await prisma.cadet.findMany({ where: { id: { in: g.cadets.map((c) => c.id) } }, orderBy: { academyNumber: "asc" } })).map((c) => c.academyNumber);
  });
  const entriesCount = () => prisma.marksEntry.count({ where: { assessmentId: g.assessment.id } });

  it("decimal precision: more than 2 decimals is refused in preview, commit and manual entry (never silently rounded)", async () => {
    const p = await a.post(`${base}/import/preview`, { csv: hc([`${gnos[0]},41.456,`, `${gnos[1]},41.45,`]) });
    expect(p.status).toBe(200);
    expect(p.body.rows[0].errors.map((e: any) => e.code)).toContain("PRECISION");
    expect(p.body.rows[1].errors).toHaveLength(0);
    expect(p.body.canCommit).toBe(false);
    expect((await a.post(`${base}/import/commit`, { csv: hc([`${gnos[0]},41.456,`]), stateToken: p.body.stateToken })).status).toBeGreaterThanOrEqual(400);
    const manual = await a.put(`${base}/entries`, { entries: [{ cadetId: g.cadets[0]!.id, marks: 41.456 }] });
    expect(manual.status).toBeGreaterThanOrEqual(400);
    expect(await prisma.marksEntry.count({ where: { assessmentId: g.assessment.id, cadetId: g.cadets[0]!.id } })).toBe(0);
  });

  it("classifies every kind of bad row", async () => {
    const outsider = await prisma.cadet.create({ data: { academyNumber: `ITEST-OUT-${g.t}`, fullName: "ITEST outsider", isDemo: true } }); // exists, but not in this class
    const p = await a.post(`${base}/import/preview`, { csv: hc([`NOPE-1,10,`, `${gnos[0]},10,`, `${gnos[0]},11,`, `${gnos[1]},-3,`, `${gnos[1]},abc,`, `${gnos[2]},51,`, `${gnos[2]},,PRESENT`, `${gnos[2]},5,ABSENT`, `${outsider.academyNumber},9,`, `=1+1,5,`]) });
    expect(p.status).toBe(200);
    const codes = p.body.rows.map((r: any) => r.errors.map((e: any) => e.code).join(","));
    expect(codes[0]).toContain("NOT_IN_CLASS"); // invalid academy number
    expect(codes[1]).toBe(""); // first occurrence fine
    expect(codes[2]).toContain("DUPLICATE_ROW");
    expect(codes[3]).toContain("BAD_MARKS"); // negative
    expect(codes[4]).toContain("BAD_MARKS");
    expect(codes[5]).not.toBe(""); // exceeds maximum (write-path check)
    expect(codes[6]).toContain("BAD_STATUS");
    expect(codes[7]).toContain("MARKS_WITH_ABSENCE");
    expect(codes[8]).toContain("NOT_IN_CLASS"); // cadet outside the roster
    expect(codes[9]).toContain("UNSAFE_CELL");
    expect(p.body.canCommit).toBe(false);
    expect(await entriesCount()).toBe(0);
  });

  it("an invalid assessment reference is refused", async () => {
    expect((await a.post(`/api/v1/marks/assessments/00000000-0000-0000-0000-000000000000/import/preview`, { csv: hc([`${gnos[0]},1,`]) })).status).toBe(404);
  });

  it("preview tokens expire, are bound to the user, and cannot be replayed", async () => {
    const csv = hc([`${gnos[0]},12,`]);
    const p = await a.post(`${base}/import/preview`, { csv });
    expect(p.body.stateToken).toMatch(/^\d+\.[0-9a-f]{64}$/);
    expect((await a.post(`${base}/import/commit`, { csv, stateToken: `${Date.now() - 1000}.${"0".repeat(64)}` })).body.error.code).toBe("IMPORT_PREVIEW_EXPIRED");
    expect((await a.post(`${base}/import/commit`, { csv, stateToken: "garbage" })).status).toBe(400);
    const admin = await login((await makeUser("RESULT_ADMIN", g.t, "mkAdmin")).username);
    expect((await admin.post(`${base}/import/commit`, { csv, stateToken: p.body.stateToken })).body.error.code).toBe("STALE_IMPORT_PREVIEW"); // another user cannot use it
    expect(await entriesCount()).toBe(0);
    const ok = await a.post(`${base}/import/commit`, { csv, stateToken: p.body.stateToken });
    expect(ok.status).toBe(200);
    const again = await a.post(`${base}/import/commit`, { csv, stateToken: p.body.stateToken });
    expect(again.status).toBe(409); // repeated commit refused: stored state moved on
    expect(again.body.error.code).toBe("STALE_IMPORT_PREVIEW");
    expect(await entriesCount()).toBe(1);
  });

  it("concurrent commits of the same preview: exactly one succeeds", async () => {
    const csv = hc([`${gnos[1]},20,`, `${gnos[2]},25,`]);
    const p = await a.post(`${base}/import/preview`, { csv });
    const res = await Promise.all([a.post(`${base}/import/commit`, { csv, stateToken: p.body.stateToken }), a.post(`${base}/import/commit`, { csv, stateToken: p.body.stateToken })]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await entriesCount()).toBe(3);
    expect(Number((await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: g.assessment.id, cadet: { academyNumber: gnos[1]! } } })).version)).toBe(1); // written once, not twice
  });

  it("audit trail matches what was imported", async () => {
    const trail = await prisma.marksAuditLog.count({ where: { assessmentId: g.assessment.id } });
    expect(trail).toBeGreaterThanOrEqual(3);
    expect(await prisma.auditEvent.count({ where: { action: "marks.bulk_imported", entityId: g.assessment.id } })).toBe(2);
  });

  it("commit revalidates: assessment state change after preview blocks the write", async () => {
    const h = await makeFixture();
    const s = await login(h.facultyA.username);
    const b = `/api/v1/marks/assessments/${h.assessment.id}`;
    const no = (await prisma.cadet.findUniqueOrThrow({ where: { id: h.cadets[0]!.id } })).academyNumber;
    const csv = hc([`${no},10,`]);
    const p = await s.post(`${b}/import/preview`, { csv });
    expect(p.body.canCommit).toBe(true);
    await prisma.assessment.update({ where: { id: h.assessment.id }, data: { status: "CLOSED" } });
    const c = await s.post(`${b}/import/commit`, { csv, stateToken: p.body.stateToken });
    expect([403, 409, 422, 423]).toContain(c.status);
    expect(await prisma.marksEntry.count({ where: { assessmentId: h.assessment.id } })).toBe(0);
  });

  it("commit revalidates: a lock created after preview blocks the write", async () => {
    const h = await makeFixture();
    const s = await login(h.facultyA.username);
    const b = `/api/v1/marks/assessments/${h.assessment.id}`;
    const no = (await prisma.cadet.findUniqueOrThrow({ where: { id: h.cadets[0]!.id } })).academyNumber;
    const csv = hc([`${no},10,`]);
    const p = await s.post(`${b}/import/preview`, { csv });
    const lock = await prisma.marksLock.create({ data: { scope: "ASSESSMENT", assessmentId: h.assessment.id, reason: "itest lock", lockedById: (await prisma.user.findFirstOrThrow({ where: { username: h.facultyA.username } })).id } as never });
    expect(lock.id).toBeTruthy();
    const c = await s.post(`${b}/import/commit`, { csv, stateToken: p.body.stateToken });
    expect([409, 422, 423]).toContain(c.status);
    expect(await prisma.marksEntry.count({ where: { assessmentId: h.assessment.id } })).toBe(0);
  });

  it("commit revalidates: losing the class assignment after preview blocks the write", async () => {
    const h = await makeFixture();
    const s = await login(h.facultyA.username);
    const b = `/api/v1/marks/assessments/${h.assessment.id}`;
    const no = (await prisma.cadet.findUniqueOrThrow({ where: { id: h.cadets[0]!.id } })).academyNumber;
    const csv = hc([`${no},10,`]);
    const p = await s.post(`${b}/import/preview`, { csv });
    await prisma.facultySubjectAssignment.updateMany({ where: { facultyId: h.facultyA.id }, data: { endedAt: new Date() } });
    const c = await s.post(`${b}/import/commit`, { csv, stateToken: p.body.stateToken });
    expect([403, 404]).toContain(c.status);
    expect(await prisma.marksEntry.count({ where: { assessmentId: h.assessment.id } })).toBe(0);
  });

  it("an unassigned instructor is refused at every step", async () => {
    const csv = hc([`${gnos[0]},1,`]);
    expect([403, 404]).toContain((await other.post(`${base}/import/preview`, { csv })).status);
    expect([403, 404]).toContain((await other.post(`${base}/import/commit`, { csv, stateToken: `${Date.now() + 1000}.${"0".repeat(64)}` })).status);
  });
});
