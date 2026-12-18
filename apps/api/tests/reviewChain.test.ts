import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeFixture, makeUser, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let fx: Fixture;
let admin: S, verifier: S, principal: S, principal2: S, dcci: S, resultAdmin: S, instAdmin: S;
const api = "/api/v1/results";
const stage = (s: S, id: string, st: string, decision = "APPROVE", remarks = "ITEST recorded decision") => s.post(`${api}/${id}/stages`, { stage: st, decision, remarks });

async function newRun(key: string) {
  // one active run per scope: retire earlier fixture runs (isolated test DB) so each case starts clean
  await prisma.resultCompilationRun.updateMany({ where: { classGroupId: fx.cls.id, state: { notIn: ["SUPERSEDED", "PUBLISHED"] } }, data: { state: "SUPERSEDED" } });
  const r = await resultAdmin.post(api, { classGroupId: fx.cls.id, semesterId: fx.semester.id, policyVersionId: pvId, idempotencyKey: `chain-${fx.t}-${key}` });
  expect(r.status).toBe(201);
  const id = r.body.run.id as string;
  expect((await resultAdmin.post(`${api}/${id}/advance`, { to: "UNDER_REVIEW" })).status).toBe(200);
  return id;
}
let pvId: string;

beforeAll(async () => {
  await bootRbac();
  fx = await makeFixture();
  admin = await login((await makeUser("SUPER_ADMIN", fx.t, "admin")).username);
  resultAdmin = await login((await makeUser("RESULT_ADMIN", fx.t, "resultadmin")).username);
  verifier = await login((await makeUser("RESULT_ADMIN", fx.t, "verifier")).username);
  principal = await login((await makeUser("PRINCIPAL", fx.t, "principal")).username);
  principal2 = await login((await makeUser("PRINCIPAL", fx.t, "principal2")).username);
  dcci = await login((await makeUser("DCCI", fx.t, "dcci")).username);
  instAdmin = await login((await makeUser("INSTRUCTOR_ADMIN", fx.t, "instadmin")).username);
  const instA = await login(fx.facultyA.username);
  await instA.put(`/api/v1/marks/assessments/${fx.assessment.id}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 40 }, { cadetId: fx.cadets[1]!.id, marks: 30 }, { cadetId: fx.cadets[2]!.id, marks: 45 }] });
  await instA.post(`/api/v1/marks/assessments/${fx.assessment.id}/submit`, {});
  const pol = await prisma.academicPolicy.create({ data: { code: `ITEST-CHAIN-${fx.t}`, kind: "GRADING", name: "ITEST confirmed-policy fixture (not an NDA policy)" } });
  pvId = (await prisma.policyVersion.create({ data: { policyId: pol.id, version: 1, status: "CONFIRMED", confirmedBy: "itest", bands: { create: [{ grade: "P", minPercent: 40, gradePoint: 2, isPass: true }, { grade: "F", minPercent: 0, gradePoint: 0, isPass: false }] } } })).id;
});

describe("review chain enforcement", () => {
  it("direct approval is refused; publication without a chain is refused", async () => {
    const id = await newRun("direct");
    expect((await principal.post(`${api}/${id}/advance`, { to: "APPROVED" })).body.error.code).toBe("USE_REVIEW_STAGES");
    expect((await admin.post(`${api}/${id}/advance`, { to: "PUBLISHED" })).status).toBe(409); // illegal transition UNDER_REVIEW → PUBLISHED
  });

  it("stages are sequential; Principal/DCCI stages need those roles; compiler and repeat actors are refused", async () => {
    const id = await newRun("seq");
    expect((await stage(principal, id, "PRINCIPAL_REVIEW")).body.error.code).toBe("PRIOR_STAGE_REQUIRED");
    expect((await stage(admin, id, "PRINCIPAL_REVIEW")).status).toBe(403); // Super Admin does not hold the PRINCIPAL role
    expect((await stage(resultAdmin, id, "VERIFICATION")).status).toBe(403); // compiler
    expect((await stage(instAdmin, id, "VERIFICATION")).status).toBe(403); // no results.review
    expect((await stage(verifier, id, "VERIFICATION", "APPROVE", "no")).status).toBe(400); // remarks too short
    expect((await stage(verifier, id, "VERIFICATION")).status).toBe(201);
    expect((await stage(verifier, id, "VERIFICATION")).body.error.code).toBe("ALREADY_RECORDED");
    expect((await stage(verifier, id, "PRINCIPAL_REVIEW")).status).toBe(403); // wrong role
    expect((await stage(dcci, id, "DCCI_REVIEW")).body.error.code).toBe("PRIOR_STAGE_REQUIRED");
    expect((await stage(principal, id, "PRINCIPAL_REVIEW")).status).toBe(201);
    expect((await stage(principal2, id, "DCCI_REVIEW")).status).toBe(403); // Principal cannot act as DCCI
    expect((await stage(dcci, id, "DCCI_REVIEW")).status).toBe(201);
    const run = await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id } });
    expect(run.state).toBe("APPROVED");
    const chain = await resultAdmin.get(`${api}/${id}/chain`);
    expect(chain.body.complete).toBe(true);
    expect(chain.body.stages.map((s: any) => s.actor?.name !== null)).toEqual([true, true, true]);
    expect(chain.body.stages[1].roles).toContain("PRINCIPAL");
  });

  it("publication needs the complete chain and a publisher outside it; withheld stays excluded; timeline lists real actors", async () => {
    const id = await newRun("pub");
    await stage(verifier, id, "VERIFICATION"); await stage(principal, id, "PRINCIPAL_REVIEW"); await stage(dcci, id, "DCCI_REVIEW");
    expect((await principal.post(`${api}/${id}/advance`, { to: "PUBLISHED" })).status).toBe(403); // chain member lacks results.publish
    expect((await resultAdmin.post(`${api}/${id}/advance`, { to: "PUBLISHED" })).status).toBe(200);
    const tl = await resultAdmin.get(`${api}/${id}/timeline`);
    const titles = tl.body.events.map((e: any) => e.title);
    expect(titles).toEqual(expect.arrayContaining(["Calculated and validated", "Sent for review", "Result verification — approved", "Principal moderation review — approved", "DCCI review and approval — approved", "Published (publication version 1)"]));
    expect(tl.body.events.every((e: any) => e.at && e.atIst)).toBe(true);
    // a published run is read-only: no further stage decisions
    expect((await stage(verifier, id, "VERIFICATION")).body.error.code).toBe("ILLEGAL_TRANSITION");
  });

  it("legacy approved-without-chain run cannot be published (no chain is invented)", async () => {
    const id = await newRun("legacy");
    const u = await prisma.user.findFirstOrThrow({ where: { username: { contains: `admin.${fx.t}` } } });
    await prisma.resultCompilationRun.update({ where: { id }, data: { state: "APPROVED" } });
    await prisma.resultApproval.create({ data: { runId: id, approverId: u.id, decision: "APPROVED" } });
    const r = await resultAdmin.post(`${api}/${id}/advance`, { to: "PUBLISHED" });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("REVIEW_CHAIN_INCOMPLETE");
  });

  it("referral back returns to COMPILED and voids earlier stage decisions", async () => {
    const id = await newRun("refer");
    await stage(verifier, id, "VERIFICATION");
    expect((await stage(principal, id, "PRINCIPAL_REVIEW", "REFER_BACK", "Marks sheet needs correction")).status).toBe(201);
    expect((await prisma.resultCompilationRun.findUniqueOrThrow({ where: { id } })).state).toBe("COMPILED");
    expect((await resultAdmin.post(`${api}/${id}/advance`, { to: "UNDER_REVIEW" })).status).toBe(200);
    const chain = await resultAdmin.get(`${api}/${id}/chain`);
    expect(chain.body.position).toBe("AWAITING_VERIFICATION");
    expect(chain.body.history.length).toBe(2); // history is never erased
    expect((await stage(dcci, id, "DCCI_REVIEW")).body.error.code).toBe("PRIOR_STAGE_REQUIRED");
  });

  it("read views: summary, cadets, subjects, grade sheet come from stored rows", async () => {
    const id = await newRun("views");
    const s = await resultAdmin.get(`${api}/summary`);
    expect(s.status).toBe(200);
    expect(s.body.totalRuns).toBeGreaterThan(0);
    const c = await resultAdmin.get(`${api}/${id}/cadets`);
    expect(c.body.items).toHaveLength(3);
    const sub = await resultAdmin.get(`${api}/${id}/subjects`);
    expect(sub.body.items.length).toBeGreaterThan(0);
    const gs = await resultAdmin.get(`${api}/${id}/grade-sheet?cadetId=${fx.cadets[0]!.id}`);
    expect(gs.status).toBe(200);
    expect(gs.body.subjects[0].percent).not.toBeNull();
    expect((await instAdmin.get(`${api}/${id}/cadets`)).status).toBe(403);
  });
});

describe("scope consistency", () => {
  it("rejects mismatching combinations with SCOPE_MISMATCH", async () => {
    const other = await prisma.academicStream.create({ data: { code: `ITEST-OS-${fx.t}`, name: "ITEST other stream", isDemo: true } });
    const r = await resultAdmin.post(api, { classGroupId: fx.cls.id, streamId: other.id, semesterId: fx.semester.id, idempotencyKey: `scope-${fx.t}-0001` });
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe("SCOPE_MISMATCH");
  });
});
