import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import pg from "pg";
import { prisma } from "../src/db.js";
import { restoreLogical } from "../src/services/backup.js";
import { bootRbac, login, makeFixture, makeUser, PW, tag, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let fx: Fixture;
let admin: S, principal: S, instA: S;
let runId: string;


const entries = `/api/v1/marks/assessments`;

beforeAll(async () => {
  await bootRbac();
  fx = await makeFixture();
  admin = await login((await makeUser("RESULT_ADMIN", fx.t, "admin")).username);
  principal = await login((await makeUser("PRINCIPAL", fx.t, "principal")).username);
  instA = await login(fx.facultyA.username);
});

describe("end-to-end: marks → compile → review → moderation → approval → publication", () => {
  it("instructor enters and submits marks", async () => {
    const r = await instA.put(`${entries}/${fx.assessment.id}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 40 }, { cadetId: fx.cadets[1]!.id, marks: 30 }, { cadetId: fx.cadets[2]!.id, marks: 45 }] });
    expect(r.status).toBe(200);
    expect((await instA.post(`${entries}/${fx.assessment.id}/submit`, {})).status).toBe(200);
  });

  it("compiles under a CONFIRMED policy (test fixture) and is finalizable", async () => {
    const pol = await prisma.academicPolicy.create({ data: { code: `ITEST-CONF-${fx.t}`, kind: "GRADING", name: "ITEST confirmed-policy fixture" } });

    const pv = await prisma.policyVersion.create({ data: { policyId: pol.id, version: 1, status: "CONFIRMED", confirmedBy: "itest", bands: { create: [{ grade: "P", minPercent: 40, gradePoint: 2, isPass: true }, { grade: "F", minPercent: 0, gradePoint: 0, isPass: false }] } } });
    const r = await admin.post("/api/v1/results", { classGroupId: fx.cls.id, semesterId: fx.semester.id, policyVersionId: pv.id, idempotencyKey: `wf-${fx.t}-0001` });
    expect(r.status).toBe(201);
    expect(r.body.run.isFinalizable).toBe(true);
    runId = r.body.run.id;
    const detail = await admin.get(`/api/v1/results/${runId}`);
    expect(detail.body.subjectResults).toHaveLength(3);
    expect(detail.body.semesterResults.every((s: any) => s.sgpa !== null)).toBe(true);
  });

  it("reports on an unpublished run are refused to roles without results.read_unpublished", async () => {
    expect((await instA.get(`/api/v1/reports/merit?runId=${runId}`)).status).toBe(403);
    expect((await admin.get(`/api/v1/reports/merit?runId=${runId}`)).status).toBe(200);
  });

  it("review → moderation (requester cannot decide own request) → withhold", async () => {
    expect((await admin.post(`/api/v1/results/${runId}/advance`, { to: "UNDER_REVIEW" })).status).toBe(200);
    const m = await admin.post("/api/v1/moderation/requests", { runId, rationale: "Routine moderation review before approval" });
    expect(m.status).toBe(201);
    expect((await principal.post(`/api/v1/moderation/certificate-key/verify`, {})).status).toBe(501);
    const dec = await principal.post(`/api/v1/moderation/requests/${m.body.id}/decide`, { decision: "NO_CHANGE", detail: "No moderation adjustment required" });
    expect(dec.status).toBe(200);
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: runId } })).state).toBe("UNDER_REVIEW");
    const tr = (await prisma.resultStateTransition.findMany({ where: { runId }, orderBy: { at: "asc" } })).map((t) => `${t.fromState}>${t.toState}`);
    expect(tr).toEqual(["PENDING>VALIDATING", "VALIDATING>COMPILING", "COMPILING>COMPILED", "COMPILED>UNDER_REVIEW", "UNDER_REVIEW>MODERATION_PENDING", "MODERATION_PENDING>UNDER_REVIEW"]);
    const w = await admin.post(`/api/v1/results/${runId}/withhold`, { cadetId: fx.cadets[2]!.id, reason: "Pending disciplinary clearance" });
    expect(w.status).toBe(201);
  });

  it("compiler cannot approve own run; principal can; publish excludes withheld cadets", async () => {
    // admin lacks results.approve by default; grant it to prove the separation-of-duties check itself fires
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: "RESULT_ADMIN" } });
    const perm = await prisma.permission.findUniqueOrThrow({ where: { code: "results.approve" } });
    await prisma.rolePermission.create({ data: { roleId: adminRole.id, permissionId: perm.id } });
    try {
      const a2 = await login((await prisma.user.findFirstOrThrow({ where: { username: { contains: `admin.${fx.t}` } } })).username);
      const own = await a2.post(`/api/v1/results/${runId}/advance`, { to: "APPROVED" });
      expect(own.status).toBe(403);
    } finally {
      await prisma.rolePermission.delete({ where: { roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id } } });
    }
    expect((await principal.post(`/api/v1/results/${runId}/advance`, { to: "APPROVED" })).status).toBe(200);
    expect((await admin.post(`/api/v1/results/${runId}/advance`, { to: "PUBLISHED" })).status).toBe(200);
    const pubs = await prisma.resultPublicationVersion.findMany({ where: { publication: { runId } } });
    expect(pubs.map((p) => p.cadetId).sort()).toEqual([fx.cadets[0]!.id, fx.cadets[1]!.id].sort());
  });

  it("published marks can no longer be corrected directly", async () => {
    const e = await prisma.marksEntry.findFirstOrThrow({ where: { assessmentId: fx.assessment.id, cadetId: fx.cadets[0]!.id } });
    const r = await admin.post("/api/v1/marks/corrections", { marksEntryId: e.id, newMarks: 50, reason: "Attempt after publication" });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("PUBLISHED_DEPENDENCY");
  });

  it("merit report excludes the withheld cadet; instructor may read published but not export", async () => {
    const m = await admin.get(`/api/v1/reports/merit?runId=${runId}`);
    expect(m.body.rows).toHaveLength(2);
    expect(m.body.rows[0].rank).toBe(1);
    expect((await instA.get(`/api/v1/reports/merit?runId=${runId}`)).status).toBe(200);
    expect((await instA.get(`/api/v1/reports/merit?runId=${runId}&format=csv`)).status).toBe(403);
    expect((await admin.get(`/api/v1/reports/low-cgpa?runId=${runId}`)).status).toBe(400); // no assumed threshold
    expect((await admin.get(`/api/v1/reports/best-5`)).status).toBe(501);
    expect((await admin.get(`/api/v1/reports/torch-list`)).status).toBe(501);
  });

  it("exports in every format with correct content types", async () => {
    const get = (f: string) => admin.agent.get(`/api/v1/reports/end-of-term?runId=${runId}&format=${f}`).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on("data", (d: Buffer) => c.push(d)); res.on("end", () => cb(null, Buffer.concat(c))); });
    expect((await get("pdf")).body.subarray(0, 5).toString()).toBe("%PDF-");
    expect((await get("xlsx")).body.subarray(0, 2).toString()).toBe("PK");
    expect((await get("docx")).body.subarray(0, 2).toString()).toBe("PK");
    expect((await get("html")).body.toString()).toContain("<table>");
    expect((await get("csv")).headers["content-disposition"]).toContain("end-of-term.csv");
  });

  it("documents: tabulation + transcript from published data; versions increment; unpublished refused", async () => {
    const t1 = await admin.agent.get(`/api/v1/documents/tabulation?runId=${runId}&format=pdf`);
    expect(t1.status).toBe(200);
    expect(t1.headers["x-document-version"]).toBe("1");
    const t2 = await admin.agent.get(`/api/v1/documents/tabulation?runId=${runId}&format=pdf`);
    expect(t2.headers["x-document-version"]).toBe("2");
    expect((await admin.agent.get(`/api/v1/documents/transcript/${fx.cadets[0]!.id}?format=pdf`)).status).toBe(200);
    expect((await admin.agent.get(`/api/v1/documents/transcript/${fx.cadets[2]!.id}?format=pdf`)).status).toBe(409); // withheld → nothing published
    expect((await admin.agent.get(`/api/v1/documents/dossier/${fx.cadets[0]!.id}?format=html`)).status).toBe(200);
  });
});

describe("cadet result portal isolation", () => {
  it("a cadet sees only their own published result and nothing administrative", async () => {
    const mk = async (i: number) => {
      const r = await admin.post(`/api/v1/cadets/${fx.cadets[i]!.id}/portal-account`, {});
      expect(r.status).toBe(201);
      const s = await login(r.body.username, r.body.temporaryPassword);
      expect((await s.get("/api/v1/portal/results")).status).toBe(403); // forced password change first
      expect((await s.post("/api/v1/auth/change-password", { currentPassword: r.body.temporaryPassword, newPassword: PW })).status).toBe(200);
      return login(r.body.username, PW);
    };
    const c0 = await mk(0);
    const c2 = await mk(2);
    const own = await c0.get("/api/v1/portal/results");
    expect(own.status).toBe(200);
    expect(own.body.cadet.id).toBe(fx.cadets[0]!.id);
    expect(own.body.results[0].subjects).toHaveLength(1);
    expect((await c2.get("/api/v1/portal/results")).body.results).toHaveLength(0); // withheld → nothing

    // ── Term SGPA regression: the portal must show the cadet's real term SGPA, never blank it, never substitute CGPA ──
    const sem = await prisma.semesterResult.findUniqueOrThrow({ where: { runId_cadetId: { runId, cadetId: fx.cadets[0]!.id } } });
    const cum = await prisma.cumulativeResult.findUniqueOrThrow({ where: { runId_cadetId: { runId, cadetId: fx.cadets[0]!.id } } });
    expect(sem.sgpa).not.toBeNull();
    expect(own.body.results[0].sgpa).toBe(Number(sem.sgpa)); // new publications snapshot the SGPA
    expect(own.body.results[0].cgpa).toBe(Number(cum.cgpa));
    expect(own.body.cgpa).toBe(Number(cum.cgpa));
    expect(typeof own.body.results[0].incomplete).toBe("boolean");

    // legacy payload (published before SGPA was snapshotted) → falls back to the stored SemesterResult of the same run
    const pv = await prisma.resultPublicationVersion.findFirstOrThrow({ where: { cadetId: fx.cadets[0]!.id } });
    const { sgpa: _s, cgpa: _c, incomplete: _i, ...legacy } = pv.payload as Record<string, unknown>;
    await prisma.resultPublicationVersion.update({ where: { id: pv.id }, data: { payload: legacy as never } });
    const old = await c0.get("/api/v1/portal/results");
    expect(old.body.results[0].sgpa).toBe(Number(sem.sgpa));

    // a genuinely missing SGPA stays null: never 0 and never the CGPA
    await prisma.semesterResult.update({ where: { id: sem.id }, data: { sgpa: null } });
    const none = await c0.get("/api/v1/portal/results");
    expect(none.body.results[0].sgpa).toBeNull();
    expect(none.body.results[0].sgpa).not.toBe(none.body.results[0].cgpa);
    await prisma.semesterResult.update({ where: { id: sem.id }, data: { sgpa: sem.sgpa } });
    await prisma.resultPublicationVersion.update({ where: { id: pv.id }, data: { payload: pv.payload as never } });
    for (const url of ["/api/v1/cadets", "/api/v1/reports", "/api/v1/admin/users", `/api/v1/results/${runId}`]) expect((await c0.get(url)).status).toBe(403);
    expect((await instA.get("/api/v1/portal/results")).status).toBe(403); // staff are not portal users
  });
});

describe("bulk import", () => {
  const sq = async () => (await prisma.squadron.findFirst())?.code ?? "";
  it("preview flags errors; commit refuses the whole file if any row is bad", async () => {
    const t = tag();
    const csv = `academyNumber,fullName,fullNameHindi,dateOfBirth,squadronCode\nIMP-${t}-1,Good One,डेमो एक,2008-01-02,\nIMP-${t}-2,,,not-a-date,NOSUCH\nIMP-${t}-1,Dup,,,\n${fx.cadets[0] ? "" : ""}`;
    const p = await admin.post("/api/v1/cadets/import/preview", { csv });
    expect(p.status).toBe(200);
    expect(p.body.canCommit).toBe(false);
    expect(p.body.rows[0].errors).toHaveLength(0);
    expect(p.body.rows[1].errors.length).toBeGreaterThanOrEqual(2);
    expect(p.body.rows[2].errors.join()).toContain("duplicate");
    const c = await admin.post("/api/v1/cadets/import/commit", { csv });
    expect(c.status).toBe(422);
    expect(await prisma.cadet.count({ where: { academyNumber: { startsWith: `IMP-${t}` } } })).toBe(0); // all-or-nothing
  });
  it("commits a clean file transactionally with Hindi preserved, never overwriting existing cadets", async () => {
    const t = tag();
    const good = `academyNumber,fullName,fullNameHindi,state,hindiStudied,schoolName\n"IMP-${t}-A","Name, With Comma",डेमो कैडेट,Maharashtra,yes,Demo School\nIMP-${t}-B,Second,,,no,\n`;
    expect((await admin.post("/api/v1/cadets/import/commit", { csv: good })).status).toBe(201);
    const a = await prisma.cadet.findUniqueOrThrow({ where: { academyNumber: `IMP-${t}-A` }, include: { personal: true, schools: true } });
    expect(a.fullName).toBe("Name, With Comma");
    expect(a.fullNameHindi).toBe("डेमो कैडेट");
    expect(a.personal?.hindiStudied).toBe(true);
    const again = await admin.post("/api/v1/cadets/import/commit", { csv: good });
    expect(again.status).toBe(422); // existing records are never overwritten
    void sq;
  });
  it("instructors cannot import", async () => {
    expect((await instA.post("/api/v1/cadets/import/preview", { csv: "academyNumber,fullName\nX,Y" })).status).toBe(403);
  });
});

describe("photo upload", () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
  const up = (s: S, id: string, body: Buffer, type = "image/png") => s.agent.post(`/api/v1/cadets/${id}/photo`).set("X-CSRF-Token", s.csrf).set("Content-Type", type).send(body);
  it("accepts a real image, rejects spoofed content, round-trips bytes, keeps history", async () => {
    expect((await up(admin, fx.cadets[0]!.id, Buffer.from("<html>not an image</html>"))).status).toBe(400); // declared png, content is not
    expect((await up(admin, fx.cadets[0]!.id, png)).status).toBe(201);
    expect((await up(admin, fx.cadets[0]!.id, Buffer.concat([png, Buffer.from([2])]))).status).toBe(201);
    const g = await admin.agent.get(`/api/v1/cadets/${fx.cadets[0]!.id}/photo`).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on("data", (d: Buffer) => c.push(d)); res.on("end", () => cb(null, Buffer.concat(c))); });
    expect(g.status).toBe(200);
    expect((g.body as Buffer).length).toBe(png.length + 1);
    expect(await prisma.cadetPhoto.count({ where: { cadetId: fx.cadets[0]!.id } })).toBe(2);
    expect(await prisma.cadetPhoto.count({ where: { cadetId: fx.cadets[0]!.id, isCurrent: true } })).toBe(1);
  });
  it("instructors cannot upload", async () => {
    expect((await up(instA, fx.cadets[0]!.id, png)).status).toBe(403);
  });
});

describe("backup, tamper detection and tested restore", () => {
  it("creates an encrypted verified backup; tampering is detected; restore reproduces the data in a scratch DB", async () => {
    const b = await admin.post("/api/v1/admin/backups", {});
    expect(b.status).toBe(201);
    expect(b.body.state).toBe("SUCCEEDED");
    expect(b.body.verifiedAt).toBeTruthy();
    const rec = await prisma.backupRecord.findUniqueOrThrow({ where: { id: b.body.id } });
    const raw = fs.readFileSync(rec.filePath!);
    expect(raw.toString("latin1")).not.toContain("ITEST"); // ciphertext only, no plaintext leakage

    // tamper with a copy's recorded file
    const bad = rec.filePath! + ".bad";
    const copy = Buffer.from(raw); copy[copy.length - 40] = copy[copy.length - 40]! ^ 0xff; fs.writeFileSync(bad, copy);
    const badRec = await prisma.backupRecord.create({ data: { state: "SUCCEEDED", filePath: bad, sha256: rec.sha256 } });
    expect((await admin.post(`/api/v1/admin/backups/${badRec.id}/verify`, {})).status).toBe(422);
    fs.rmSync(bad);

    // restore rehearsal into a scratch database
    const base = new URL(process.env.DATABASE_URL!);
    const scratchName = `nda_restore_${tag()}`;
    const admDb = new pg.Client({ connectionString: base.toString().replace(/\/[^/?]+\?/, "/postgres?") });
    await admDb.connect();
    await admDb.query(`CREATE DATABASE ${scratchName} ENCODING 'UTF8' TEMPLATE template0`);
    const scratchUrl = base.toString().replace(/\/[^/?]+\?/, `/${scratchName}?`);
    try {
      execSync("pnpm exec prisma migrate deploy --schema ../../prisma/schema.prisma", { cwd: path.resolve(import.meta.dirname, ".."), env: { ...process.env, DATABASE_URL: scratchUrl }, stdio: "pipe" });
      const r = await restoreLogical(rec.filePath!, scratchUrl);
      expect(r.rows).toBeGreaterThan(100);
      const s = new pg.Client({ connectionString: scratchUrl }); await s.connect();
      const q = async (sql: string) => Number((await s.query(sql)).rows[0].n);
      expect(await q(`SELECT count(*) n FROM "Cadet"`)).toBe(await prisma.cadet.count());
      expect(await q(`SELECT count(*) n FROM "AuditEvent"`)).toBeGreaterThan(0);
      const hindi = (await s.query(`SELECT "fullNameHindi" h FROM "Cadet" WHERE "fullNameHindi" LIKE 'डेमो%' LIMIT 1`)).rows[0];
      expect(hindi?.h).toMatch(/^डेमो/);
      await s.end();
    } finally {
      await admDb.query(`DROP DATABASE IF EXISTS ${scratchName} WITH (FORCE)`);
      await admDb.end();
    }
  }, 240_000);

  it("only holders of backups.execute may run backups", async () => {
    expect((await instA.post("/api/v1/admin/backups", {})).status).toBe(403);
  });
});

describe("integrations are mock-only and explicit", () => {
  it("lists mock adapters flagged non-production; sync is logged", async () => {
    const tech = await login((await makeUser("TECH_ADMIN", fx.t, "tech2")).username);
    const l = await tech.get("/api/v1/admin/integrations");
    expect(l.body.adapters.every((a: any) => a.production === false)).toBe(true);
    const s = await tech.post("/api/v1/admin/integrations/e-dossier/sync", {});
    expect(s.body.status).toBe("SUCCEEDED");
    expect(s.body.payload.mock).toBe(true);
    expect((await tech.post("/api/v1/admin/integrations/nope/sync", {})).status).toBe(404);
  });
});

describe("dashboard summary is permission-shaped", () => {
  it("instructor sees only own work; admin sees operational counts", async () => {
    const i = (await instA.get("/api/v1/dashboard/summary")).body;
    expect(i.myWork.assignments).toBeGreaterThan(0);
    expect(i.activeSessions).toBeUndefined();
    expect(i.lastBackup).toBeUndefined();
    const a = (await admin.get("/api/v1/dashboard/summary")).body;
    expect(a.cadets).toBeTruthy();
    expect(a.resultRuns).toBeTruthy();
  });
});

