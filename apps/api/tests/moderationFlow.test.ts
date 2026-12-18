import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { env } from "../src/config/env.js";
import { bootRbac, login, makeFixture, makeUser, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let fx: Fixture, admin: S, admin2: S, principal: S, dcci: S, instA: S, runId: string, reqId: string;
let adjA: string, adjB: string, pubId: string;
const M = "/api/v1/moderation";
const PDF = Buffer.from("%PDF-1.4\n% itest annexure\n%%EOF\n");

async function upload(s: S, qs: string, body: Buffer, type = "application/pdf") {
  return s.agent.post(`/api/v1/annexures?${qs}`).set("X-CSRF-Token", s.csrf).set("Content-Type", type).send(body);
}

beforeAll(async () => {
  await bootRbac();
  await prisma.systemSetting.update({ where: { key: "moderation.policy_authority" }, data: { value: null as never } });
  fx = await makeFixture();
  admin = await login((await makeUser("SUPER_ADMIN", fx.t, "mAdmin")).username);
  admin2 = await login((await makeUser("SUPER_ADMIN", fx.t, "mAdmin2")).username);
  principal = await login((await makeUser("PRINCIPAL", fx.t, "mPrincipal")).username);
  dcci = await login((await makeUser("DCCI", fx.t, "mDcci")).username);
  instA = await login(fx.facultyA.username);
  await instA.put(`/api/v1/marks/assessments/${fx.assessment.id}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 40 }, { cadetId: fx.cadets[1]!.id, marks: 30 }, { cadetId: fx.cadets[2]!.id, marks: 45 }] });
  await instA.post(`/api/v1/marks/assessments/${fx.assessment.id}/submit`, {});
  const pol = await prisma.academicPolicy.create({ data: { code: `ITEST-MOD-${fx.t}`, kind: "GRADING", name: "ITEST confirmed-policy fixture (not an NDA policy)" } });
  const pv = await prisma.policyVersion.create({ data: { policyId: pol.id, version: 1, status: "CONFIRMED", confirmedBy: "itest", bands: { create: [{ grade: "P", minPercent: 40, gradePoint: 2, isPass: true }, { grade: "F", minPercent: 0, gradePoint: 0, isPass: false }] } } });
  const r = await admin.post("/api/v1/results", { classGroupId: fx.cls.id, semesterId: fx.semester.id, policyVersionId: pv.id, idempotencyKey: `mod-${fx.t}-0001` });
  runId = r.body.run.id;
  await admin.post(`/api/v1/results/${runId}/advance`, { to: "UNDER_REVIEW" });
  reqId = (await admin.post(`${M}/requests`, { runId, rationale: "Moderation review of itest results" })).body.id;
});

describe("moderation policy gate", () => {
  it("reports the policy as unconfigured and blocks only application", async () => {
    const p = await admin.get(`${M}/policy`);
    expect(p.body).toMatchObject({ configured: false, adjustmentApplication: "POLICY_BLOCKED", certificateKey: "POLICY_BLOCKED" });
    expect((await instA.get(`${M}/policy`)).status).toBe(403);
    expect((await principal.put(`${M}/policy`, { authority: null, reason: "x".repeat(6) })).status).toBe(200); // principal may configure
  });
});

describe("adjustment proposal and review", () => {
  it("serves a readable request workspace (names, not ids) and lists runs with the starter's name", async () => {
    const d = await admin.get(`${M}/requests/${reqId}`);
    expect(d.status).toBe(200);
    expect(d.body.requestedByName).toMatch(/ITEST/); expect(d.body.run.scopeLabel).toBeTruthy();
    expect(d.body.results.length).toBeGreaterThanOrEqual(3);
    expect(d.body.results[0]).toMatchObject({ academyNumber: expect.stringContaining("ITEST"), subjectCode: expect.any(String) });
    expect((await instA.get(`${M}/requests/${reqId}`)).status).toBe(403);
    const runs = await admin.get("/api/v1/results?pageSize=50");
    expect(runs.body.items.find((r: { id: string }) => r.id === runId).startedByName).toMatch(/ITEST/);
  });
  it("captures original values, rejects duplicates and no-ops, links annexures", async () => {
    const ann = await upload(admin, "title=Evidence&category=MODERATION_EVIDENCE", PDF);
    expect(ann.status).toBe(201);
    const a = await admin.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[1]!.id, subjectId: fx.subject.id, proposedPercent: 35, reason: "Paper was unusually harsh (itest)", annexureIds: [ann.body.id] });
    expect(a.status).toBe(201);
    expect(a.body.original.percent).toBe(60);
    expect(a.body.status).toBe("PROPOSED");
    expect(a.body.policyRef).toBe("UNCONFIGURED");
    adjA = a.body.id;
    expect((await admin.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[1]!.id, subjectId: fx.subject.id, proposedPercent: 36, reason: "duplicate attempt here" })).body.error.code).toBe("DUPLICATE");
    expect((await admin.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[0]!.id, subjectId: fx.subject.id, proposedPercent: 80, reason: "same as current value" })).status).toBe(400);
    expect((await admin.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[0]!.id, subjectId: fx.subject.id, proposedPercent: 101, reason: "out of range value" })).status).toBe(400);
    expect((await admin.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[0]!.id, subjectId: fx.subject.id, proposedPercent: 50, reason: "bad annexure ref", annexureIds: ["nope"] })).status).toBe(400);
    expect((await instA.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[0]!.id, subjectId: fx.subject.id, proposedPercent: 50, reason: "instructor not allowed" })).status).toBe(403);
    const b = await principal.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[0]!.id, subjectId: fx.subject.id, proposedPercent: 50, reason: "second adjustment by principal" });
    expect(b.status).toBe(201);
    adjB = b.body.id;
    const list = await admin.get(`${M}/adjustments?requestId=${reqId}`);
    expect(list.body.total).toBe(2);
  });

  it("proposer cannot review own adjustment; a different moderator can", async () => {
    expect((await principal.post(`${M}/adjustments/${adjB}/decide`, { approve: true, note: "self approval attempt" })).status).toBe(403);
    expect((await admin.post(`${M}/adjustments/${adjA}/decide`, { approve: true, note: "admin lacks results.moderate" })).status).toBe(403);
    const d = await dcci.post(`${M}/adjustments/${adjA}/decide`, { approve: true, note: "Approved after review of evidence" });
    expect(d.status).toBe(200);
    expect(d.body.status).toBe("APPROVED");
    expect((await dcci.post(`${M}/adjustments/${adjA}/decide`, { approve: false, note: "second decision attempt" })).body.error.code).toBe("ALREADY_DECIDED");
    expect((await dcci.post(`${M}/adjustments/${adjB}/decide`, { approve: false, note: "Rejected: not justified" })).body.status).toBe("REJECTED");
  });
});

describe("application", () => {
  it("is blocked without a policy authority — nothing changes", async () => {
    const r = await principal.post(`${M}/adjustments/${adjA}/apply`, {});
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("POLICY_BLOCKED");
    const sr = await prisma.subjectResult.findFirstOrThrow({ where: { runId, cadetId: fx.cadets[1]!.id } });
    expect(Number(sr.percent)).toBe(60);
  });

  it("applies through the engine once configured: grade, SGPA recomputed, audited, never twice", async () => {
    expect((await admin.put(`${M}/policy`, { authority: "ITEST order ref 1/2030 (not an NDA order)", reason: "test configuration" })).status).toBe(200);
    expect((await admin.post(`${M}/adjustments/${adjA}/apply`, {})).status).toBe(403); // admin has no moderation.apply
    const r = await principal.post(`${M}/adjustments/${adjA}/apply`, {});
    expect(r.status).toBe(200);
    expect(r.body.adjustment).toMatchObject({ status: "APPLIED", applied: { grade: "F", gradePoint: 0 } });
    expect(r.body.recalculated.sgpa).toBe(0);
    const sr = await prisma.subjectResult.findFirstOrThrow({ where: { runId, cadetId: fx.cadets[1]!.id } });
    expect(Number(sr.percent)).toBe(35);
    expect(sr.grade).toBe("F");
    expect(sr.isPass).toBe(false);
    expect((sr.explanation as any).moderation.originalPercent).toBe(60);
    const sem = await prisma.semesterResult.findFirstOrThrow({ where: { runId, cadetId: fx.cadets[1]!.id } });
    expect(Number(sem.sgpa)).toBe(0);
    // untouched cadet unchanged
    expect(Number((await prisma.subjectResult.findFirstOrThrow({ where: { runId, cadetId: fx.cadets[0]!.id } })).percent)).toBe(80);
    expect(await prisma.auditEvent.count({ where: { action: "moderation.adjustment_applied", entityId: adjA } })).toBe(1);
    expect((await principal.post(`${M}/adjustments/${adjA}/apply`, {})).body.error.code).toBe("ALREADY_APPLIED");
    expect((await principal.post(`${M}/adjustments/${adjB}/apply`, {})).body.error.code).toBe("NOT_APPROVED"); // rejected earlier
    const detail = await admin.get(`${M}/adjustments/${adjA}`);
    expect(detail.body.history.map((h: any) => h.action)).toEqual(["moderation.adjustment_proposed", "moderation.adjustment_approved", "moderation.adjustment_applied"]);
  });

  it("two concurrent applications: exactly one wins", async () => {
    const c = await admin.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[2]!.id, subjectId: fx.subject.id, proposedPercent: 70, reason: "concurrency check adjustment" });
    await dcci.post(`${M}/adjustments/${c.body.id}/decide`, { approve: true, note: "Approved for concurrency test" });
    const res = await Promise.all([principal.post(`${M}/adjustments/${c.body.id}/apply`, {}), principal.post(`${M}/adjustments/${c.body.id}/apply`, {})]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.auditEvent.count({ where: { action: "moderation.adjustment_applied", entityId: c.body.id } })).toBe(1);
  });

  it("request outcome: NO_CHANGE refused after adjustments; ADJUSTED accepted; approval + publication proceed", async () => {
    expect((await dcci.post(`${M}/requests/${reqId}/decide`, { decision: "NO_CHANGE", detail: "no change claimed" })).body.error.code).toBe("ADJUSTMENTS_APPLIED");
    expect((await dcci.post(`${M}/requests/${reqId}/decide`, { decision: "REFER_BACK", detail: "refer back attempt" })).body.error.code).toBe("ADJUSTMENTS_APPLIED");
    const d = await dcci.post(`${M}/requests/${reqId}/decide`, { decision: "ADJUSTED", detail: "Adjustments applied under recorded authority" });
    expect(d.status).toBe(200);
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: runId } })).state).toBe("UNDER_REVIEW");
    expect((await principal.post(`/api/v1/results/${runId}/advance`, { to: "APPROVED" })).status).toBe(200);
    expect((await admin.post(`/api/v1/results/${runId}/advance`, { to: "PUBLISHED" })).status).toBe(200);
    pubId = (await prisma.resultPublication.findFirstOrThrow({ where: { runId } })).id;
    const v = await prisma.resultPublicationVersion.findFirstOrThrow({ where: { publicationId: pubId, cadetId: fx.cadets[1]!.id } });
    expect((v.payload as any).sgpa).toBe(0); // the published snapshot carries the moderated outcome
    expect((v.payload as any).subjects[0].grade).toBe("F");
  });

  it("adjustments can no longer be proposed or applied once the request is closed / result published", async () => {
    expect((await admin.post(`${M}/requests/${reqId}/adjustments`, { cadetId: fx.cadets[0]!.id, subjectId: fx.subject.id, proposedPercent: 55, reason: "too late to adjust" })).status).toBe(409);
  });
});

let cid: string;
describe("amendment of a published result", () => {
  it("is requested with original values, deduplicated, reviewed by someone else; apply needs a NEWER publication", async () => {
    const r = await admin.post("/api/v1/results/corrections", { publicationId: pubId, cadetId: fx.cadets[0]!.id, reason: "Marks transcription error suspected (itest)", proposedChange: { subject: "x", percent: 85 } });
    expect(r.status).toBe(201);
    cid = r.body.id;
    expect(r.body.originalValues.subjects).toHaveLength(1);
    expect((await admin.post("/api/v1/results/corrections", { publicationId: pubId, cadetId: fx.cadets[0]!.id, reason: "duplicate amendment attempt" })).body.error.code).toBe("DUPLICATE");
    expect((await admin.post("/api/v1/results/corrections", { publicationId: pubId, cadetId: fx.cadets[2]!.id, reason: "x" })).status).toBe(400);
    expect((await admin.post(`/api/v1/results/corrections/${cid}/apply`, { newPublicationId: pubId })).body.error.code).toBe("NOT_APPROVED");
    expect((await admin.post(`/api/v1/results/corrections/${cid}/decide`, { approve: true, note: "own request" })).status).toBe(403);
    const d = await principal.post(`/api/v1/results/corrections/${cid}/decide`, { approve: true, note: "Approved for reprocessing" });
    expect(d.body).toMatchObject({ status: "APPROVED_PENDING_APPLICATION", decidedById: expect.any(String) });
    expect((await principal.post(`/api/v1/results/corrections/${cid}/decide`, { approve: false, note: "second decision" })).body.error.code).toBe("ALREADY_DECIDED");
    expect((await admin.post(`/api/v1/results/corrections/${cid}/apply`, { newPublicationId: pubId })).body.error.code).toBe("FORBIDDEN"); // requester cannot apply own request
    expect((await principal.post(`/api/v1/results/corrections/${cid}/apply`, { newPublicationId: pubId })).status).toBe(403); // principal lacks results.amend
    const ok = await admin2.post(`/api/v1/results/corrections/${cid}/apply`, { newPublicationId: pubId });
    expect(ok.body.error.code).toBe("NOT_A_NEWER_VERSION"); // the published result is never overwritten in place
    const list = await admin.get(`/api/v1/results/corrections?status=APPROVED_PENDING_APPLICATION`);
    expect(list.body.items.some((x: any) => x.id === cid)).toBe(true);
  });
});

describe("amendment application — positive path", () => {
  it("applies against a genuinely newer published version; history preserved; no double application; concurrent safe", async () => {
    const mk = async (cadetIdx: number, why: string) => {
      const r = await admin.post("/api/v1/results/corrections", { publicationId: pubId, cadetId: fx.cadets[cadetIdx]!.id, reason: why });
      expect(r.status).toBe(201);
      const d = await principal.post(`/api/v1/results/corrections/${r.body.id}/decide`, { approve: true, note: "Approved for reprocessing (itest)" });
      expect(d.status).toBe(200);
      return r.body.id as string;
    };
    // cadet[0] already has an approved request (cid above); add one for cadet[1] and one more concurrent candidate
    const c1 = await mk(1, "Amendment for cadet one (itest)");
    const before = await prisma.resultPublicationVersion.findFirstOrThrow({ where: { publicationId: pubId, cadetId: fx.cadets[1]!.id } });

    // v2: a fresh compilation of the same scope, approved and published by different people
    const pv = (await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: runId } })).policyVersionId;
    const r2 = await admin.post("/api/v1/results", { classGroupId: fx.cls.id, semesterId: fx.semester.id, policyVersionId: pv, idempotencyKey: `mod-${fx.t}-0002` });
    expect(r2.status).toBeLessThan(300);
    const run2 = r2.body.run.id as string;
    expect((await admin.post(`/api/v1/results/${run2}/advance`, { to: "UNDER_REVIEW" })).status).toBe(200);
    const req2 = await admin.post(`${M}/requests`, { runId: run2, rationale: "Moderation review of second compilation" });
    if (req2.status === 201) await dcci.post(`${M}/requests/${req2.body.id}/decide`, { decision: "NO_CHANGE", detail: "No change required (itest)" });
    expect((await principal.post(`/api/v1/results/${run2}/advance`, { to: "APPROVED" })).status).toBe(200);
    expect((await admin.post(`/api/v1/results/${run2}/advance`, { to: "PUBLISHED" })).status).toBe(200);
    const pub2 = await prisma.resultPublication.findFirstOrThrow({ where: { runId: run2 } });
    expect(pub2.version).toBeGreaterThan(1);

    // positive apply
    const ok = await admin2.post(`/api/v1/results/corrections/${cid}/apply`, { newPublicationId: pub2.id });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ status: "APPLIED", appliedPublicationId: pub2.id });
    expect(ok.body.appliedById).toBeTruthy();
    // second application refused
    expect((await admin2.post(`/api/v1/results/corrections/${cid}/apply`, { newPublicationId: pub2.id })).body.error.code).toBe("ALREADY_APPLIED");
    // history preserved: v1 snapshot byte-identical, still present
    const after = await prisma.resultPublicationVersion.findFirstOrThrow({ where: { publicationId: pubId, cadetId: fx.cadets[1]!.id } });
    expect(JSON.stringify(after.payload)).toBe(JSON.stringify(before.payload));
    expect(await prisma.resultPublication.count({ where: { id: { in: [pubId, pub2.id] } } })).toBe(2);
    // audit trail
    expect(await prisma.auditEvent.count({ where: { action: "results.amendment_applied", entityId: cid } })).toBe(1);
    // concurrent application of one request: exactly one wins
    const [x, y] = await Promise.all([1, 2].map(() => admin2.post(`/api/v1/results/corrections/${c1}/apply`, { newPublicationId: pub2.id })));
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    expect(await prisma.auditEvent.count({ where: { action: "results.amendment_applied", entityId: c1 } })).toBe(1);
    // a requester for a superseded publication is rejected as not current / amendments cannot target a stale copy
    const stale = await admin.post("/api/v1/results/corrections", { publicationId: pubId, cadetId: fx.cadets[0]!.id, reason: "against superseded publication" });
    expect([400, 409]).toContain(stale.status);
  });
});

describe("annexure storage", () => {
  const dir = () => path.resolve(env.STORAGE_DIR, "annexures");
  it("validates type, magic bytes and size; hides server paths; versions; downloads with integrity", async () => {
    expect((await upload(admin, "title=T&category=C", PDF, "text/html")).status).toBe(415);
    expect((await upload(admin, "title=T&category=C", Buffer.from("not a pdf at all"))).body.error.code).toBe("FILE_CONTENT_MISMATCH");
    expect((await upload(admin, "category=C", PDF)).status).toBe(400);
    expect((await upload(admin, "title=T&category=C", Buffer.concat([Buffer.from("%PDF-"), Buffer.alloc(11 * 1024 * 1024)]))).status).toBe(413);
    const before = fs.existsSync(dir()) ? fs.readdirSync(dir()).length : 0;
    const ghost = await upload(admin, "title=T&category=C&replaces=does-not-exist", PDF);
    expect(ghost.status).toBe(404);
    expect(fs.existsSync(dir()) ? fs.readdirSync(dir()).length : 0).toBe(before); // failed transaction leaves no orphan file

    const v1 = await upload(admin, `title=Order&category=ORDER&runId=${runId}&filename=${encodeURIComponent("../../etc/passwd.pdf")}`, PDF);
    expect(v1.status).toBe(201);
    expect(JSON.stringify(v1.body)).not.toMatch(/storage|storedName|[A-Z]:\\/);
    expect(v1.body.fileName).not.toContain("/");
    expect(v1.body.version).toBe(1);
    const v2 = await upload(admin, `title=Order&category=ORDER&runId=${runId}&replaces=${v1.body.id}`, Buffer.concat([PDF, Buffer.from("v2")]));
    expect(v2.body).toMatchObject({ version: 2, groupKey: v1.body.groupKey });
    expect((await upload(admin, `title=Order&category=ORDER&replaces=${v1.body.id}`, PDF)).body.error.code).toBe("SCOPE_MISMATCH");
    const detail = await principal.get(`/api/v1/annexures/${v1.body.id}`);
    expect(detail.body.versions.map((v: any) => v.version)).toEqual([2, 1]);
    const latest = await principal.get(`/api/v1/annexures?runId=${runId}`);
    expect(latest.body.items.filter((i: any) => i.groupKey === v1.body.groupKey)).toHaveLength(1);

    const dl = await principal.agent.get(`/api/v1/annexures/${v1.body.id}/download`).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on("data", (d: Buffer) => c.push(d)); res.on("end", () => cb(null, Buffer.concat(c))); });
    expect(dl.status).toBe(200);
    expect(dl.headers["content-type"]).toBe("application/pdf");
    expect(dl.headers["x-content-type-options"]).toBe("nosniff");
    expect((dl.body as Buffer).equals(PDF)).toBe(true);
    expect(await prisma.auditEvent.count({ where: { action: "annexure.downloaded", entityId: v1.body.id } })).toBe(1);

    // tampering on disk is detected, not served
    const row = await prisma.annexureFile.findUniqueOrThrow({ where: { id: v1.body.id } });
    fs.appendFileSync(path.join(dir(), row.storedName), "tamper");
    const bad = await principal.get(`/api/v1/annexures/${v1.body.id}/download`);
    expect(bad.status).toBe(500);
    expect(bad.body.error.code).toBe("INTEGRITY_FAILURE");
  });

  it("is permission- and scope-protected", async () => {
    const cadetAnn = await upload(admin, `title=Cadet doc&category=MEDICAL&cadetId=${fx.cadets[0]!.id}`, PDF);
    expect(cadetAnn.status).toBe(201);
    expect((await instA.get(`/api/v1/annexures/${cadetAnn.body.id}`)).status).toBe(403); // no documents.download
    expect((await upload(instA, "title=T&category=C", PDF)).status).toBe(403);
    expect((await instA.get(`/api/v1/annexures/${cadetAnn.body.id}/download`)).status).toBe(403);
    expect((await principal.get(`/api/v1/annexures/${cadetAnn.body.id}`)).status).toBe(200);
    expect((await admin.get("/api/v1/annexures/unknown-id")).status).toBe(404);
  });
});
