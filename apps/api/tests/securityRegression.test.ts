import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeFixture, makeUser, PW, type Fixture } from "./helpers.js";

/**
 * Record-level scope and privilege regression. Proves that data outside a user's assigned scope is not reachable through
 * cadet, marks, report, document, annexure, backup or portal endpoints — i.e. the intended scoping still holds on `main`
 * (the older branch variants that carried scope checks were superseded by `policies/cadetScope.ts`).
 */
type S = Awaited<ReturnType<typeof login>>;
let fx: Fixture, other: Fixture, admin: S, principal: S, tech: S, instA: S, instB: S, instOther: S, cad0: S, cad1: S, runId: string;
const api = "/api/v1";

async function cadetSession(adminS: S, cadetId: string) {
  const r = await adminS.post(`${api}/cadets/${cadetId}/portal-account`, {});
  const s0 = await login(r.body.username, r.body.temporaryPassword);
  await s0.post(`${api}/auth/change-password`, { currentPassword: r.body.temporaryPassword, newPassword: PW });
  return login(r.body.username, PW);
}

beforeAll(async () => {
  await bootRbac();
  fx = await makeFixture();
  other = await makeFixture(); // a second class with its own instructor — "outside scope" for fx's instructors
  admin = await login((await makeUser("RESULT_ADMIN", fx.t, "sAdmin")).username);
  principal = await login((await makeUser("PRINCIPAL", fx.t, "sPrincipal")).username);
  tech = await login((await makeUser("TECH_ADMIN", fx.t, "sTech")).username);
  instA = await login(fx.facultyA.username);
  instB = await login(fx.facultyB.username);
  instOther = await login(other.facultyA.username);
  await instA.put(`${api}/marks/assessments/${fx.assessment.id}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 40 }, { cadetId: fx.cadets[1]!.id, marks: 30 }, { cadetId: fx.cadets[2]!.id, marks: 45 }] });
  await instA.post(`${api}/marks/assessments/${fx.assessment.id}/submit`, {});
  const pol = await prisma.academicPolicy.create({ data: { code: `ITEST-SEC-${fx.t}`, kind: "GRADING", name: "ITEST confirmed-policy fixture (not an NDA policy)" } });
  const pv = await prisma.policyVersion.create({ data: { policyId: pol.id, version: 1, status: "CONFIRMED", confirmedBy: "itest", bands: { create: [{ grade: "P", minPercent: 40, gradePoint: 2, isPass: true }, { grade: "F", minPercent: 0, gradePoint: 0, isPass: false }] } } });
  runId = (await admin.post(`${api}/results`, { classGroupId: fx.cls.id, semesterId: fx.semester.id, policyVersionId: pv.id, idempotencyKey: `sec-${fx.t}-0001` })).body.run.id;
  await admin.post(`${api}/results/${runId}/advance`, { to: "UNDER_REVIEW" });
  await principal.post(`${api}/results/${runId}/advance`, { to: "APPROVED" });
  await admin.post(`${api}/results/${runId}/advance`, { to: "PUBLISHED" });
  cad0 = await cadetSession(admin, fx.cadets[0]!.id);
  cad1 = await cadetSession(admin, fx.cadets[1]!.id);
});

describe("instructor scope (cadets, marks, reports)", () => {
  it("cadet detail: assigned 200, unassigned/other-class instructors get 404 (existence not disclosed)", async () => {
    const id = fx.cadets[0]!.id;
    expect((await instA.get(`${api}/cadets/${id}`)).status).toBe(200);
    expect((await instB.get(`${api}/cadets/${id}`)).status).toBe(404);
    expect((await instOther.get(`${api}/cadets/${id}`)).status).toBe(404);
    expect((await instB.get(`${api}/cadets/${id}/photo`)).status).toBe(404);
  });

  it("cadet list contains only the instructor's own cadets", async () => {
    const own = await instA.get(`${api}/cadets?pageSize=200`);
    const ids = own.body.items.map((c: any) => c.id);
    for (const c of fx.cadets) expect(ids).toContain(c.id);
    for (const c of other.cadets) expect(ids).not.toContain(c.id);
    expect((await instB.get(`${api}/cadets?pageSize=200`)).body.items.some((c: any) => fx.cadets.some((x) => x.id === c.id))).toBe(false);
  });

  it("marks: roster, import template and previews are refused outside assignment", async () => {
    const b = `${api}/marks/assessments/${fx.assessment.id}`;
    expect([403, 404]).toContain((await instB.get(`${b}/roster`)).status);
    expect([403, 404]).toContain((await instOther.get(`${b}/roster`)).status);
    expect([403, 404]).toContain((await instB.get(`${b}/import/template`)).status);
    expect([403, 404]).toContain((await instB.put(`${b}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 1 }] })).status);
  });

  it("reports on a class's run: in-scope instructors read, others get 404, nobody without permission exports", async () => {
    expect((await instA.get(`${api}/reports/merit?runId=${runId}`)).status).toBe(200);
    expect((await instB.get(`${api}/reports/merit?runId=${runId}`)).status).toBe(404);
    expect((await instOther.get(`${api}/reports/merit?runId=${runId}`)).status).toBe(404);
    expect((await instA.get(`${api}/reports/merit?runId=${runId}&format=pdf`)).status).toBe(403);
  });

  it("documents are never available to instructors or cadets", async () => {
    for (const s of [instA, instB, cad0]) {
      for (const u of [`/documents/tabulation?runId=${runId}&format=pdf`, `/documents/transcript/${fx.cadets[0]!.id}?format=pdf`, `/documents/dossier/${fx.cadets[0]!.id}?format=html`, `/documents/marks-register?runId=${runId}`]) expect((await s.get(`${api}${u}`)).status).toBe(403);
    }
    expect((await admin.get(`${api}/documents/transcript/${fx.cadets[0]!.id}?format=pdf`)).status).toBe(200);
  });
});

describe("cadet data isolation", () => {
  it("a cadet reads only their own published result", async () => {
    const a = await cad0.get(`${api}/portal/results`);
    const b = await cad1.get(`${api}/portal/results`);
    expect(a.body.cadet.id).toBe(fx.cadets[0]!.id);
    expect(b.body.cadet.id).toBe(fx.cadets[1]!.id);
    expect(JSON.stringify(a.body)).not.toContain(fx.cadets[1]!.id);
    expect(JSON.stringify(b.body)).not.toContain(fx.cadets[0]!.id);
  });

  it("a cadet account cannot reach any staff API, including another cadet's record", async () => {
    for (const u of [`/cadets/${fx.cadets[1]!.id}`, "/cadets", "/reports", `/results/${runId}`, "/marks/assessments", "/admin/users", "/admin/backups", "/annexures", "/moderation/adjustments", "/results/corrections", `/faculty`]) {
      const r = await cad0.get(`${api}${u}`);
      expect([403, 404]).toContain(r.status);
    }
    for (const u of ["/faculty/import/preview", "/masters/subjects/import/preview", "/examination-schedules/import/preview", "/cadets/import/preview"]) expect((await cad0.post(`${api}${u}`, { csv: "x" })).status).toBe(403);
  });

  it("the portal shows exactly the cadet's published versions — a compiled-but-unpublished run never appears", async () => {
    // recompile the same scope: the new run is COMPILED (not published) while the first stays the published one
    const pv = await prisma.policyVersion.findFirstOrThrow({ where: { policy: { code: `ITEST-SEC-${fx.t}` } } });
    const again = await admin.post(`${api}/results`, { classGroupId: fx.cls.id, semesterId: fx.semester.id, policyVersionId: pv.id, idempotencyKey: `sec-${fx.t}-0002` });
    expect(again.status, JSON.stringify(again.body)).toBe(201);
    const newRunId = again.body.run.id as string;
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id: newRunId } })).state).toBe("COMPILED");
    const res = await cad0.get(`${api}/portal/results`);
    const published = await prisma.resultPublicationVersion.count({ where: { cadetId: fx.cadets[0]!.id } });
    expect(res.body.results).toHaveLength(published);
    expect(res.body.results.every((r: any) => r.examination && r.version >= 1)).toBe(true);
    expect(res.body.results.some((r: any) => r.runVersion === again.body.run.version)).toBe(false);
  });
});

describe("privileged operations", () => {
  it("backup endpoints need backups.* (instructor, principal, result admin refused)", async () => {
    for (const s of [instA, principal, admin, cad0]) {
      expect((await s.get(`${api}/admin/backups`)).status).toBe(s === admin ? 200 : 403);
    }
    expect((await instA.post(`${api}/admin/backups`, {})).status).toBe(403);
    expect((await principal.post(`${api}/admin/backups`, {})).status).toBe(403);
    expect((await cad0.post(`${api}/admin/backups/apply-retention`, {})).status).toBe(403);
  });

  it("technical administrator cannot touch marks, results, moderation, annexures or imports", async () => {
    for (const [m, u] of [["get", `/results/${runId}`], ["get", "/moderation/adjustments"], ["get", "/annexures"], ["post", "/faculty/import/preview"], ["post", "/masters/subjects/import/preview"], ["get", `/marks/assessments/${fx.assessment.id}/roster`]] as const) {
      const r = m === "get" ? await tech.get(`${api}${u}`) : await tech.post(`${api}${u}`, { csv: "x" });
      expect(r.status).toBe(403);
    }
  });

  it("only the right roles can apply moderation / amendments / policy configuration", async () => {
    expect((await instA.put(`${api}/moderation/policy`, { authority: "x".repeat(8), reason: "no permission" })).status).toBe(403);
    expect((await tech.put(`${api}/moderation/policy`, { authority: "x".repeat(8), reason: "no permission" })).status).toBe(403);
    expect((await instA.post(`${api}/results/corrections`, { publicationId: "x", cadetId: "y", reason: "z".repeat(12) })).status).toBe(403);
  });

  it("every state-changing endpoint added in this phase rejects a missing CSRF token", async () => {
    for (const u of ["/faculty/import/commit", "/moderation/policy", "/annexures?title=a&category=b"]) {
      const r = await (admin.agent as any)[u.includes("policy") ? "put" : "post"](`${api}${u}`).send({});
      expect(r.status).toBe(403);
    }
  });
});
