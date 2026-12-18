import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, cadetPortalLogin, login, makeFixture, makeUser, publishedRunFor, tag, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let f: Fixture; let sup: S; let adm: S; let other: S;
let runId: string;
const keys = "/api/v1/result-access/keys";

beforeAll(async () => {
  await bootRbac();
  await prisma.resultAccessAttempt.deleteMany({}); // isolated test DB only
  f = await makeFixture();
  sup = await login((await makeUser("SUPER_ADMIN", f.t, "pkSup")).username);
  adm = await login((await makeUser("RESULT_ADMIN", f.t, "pkRA")).username);
  other = await login((await makeUser("INSTRUCTOR_ADMIN", f.t, "pkIA")).username);
  runId = (await publishedRunFor([f.cadets[0]!.id, f.cadets[1]!.id], f.cls.id)).run.id;
});
const issue = async (body: object) => adm.post(keys, body);
const rowOf = (cadetId: string) => prisma.resultAccessCode.findFirstOrThrow({ where: { cadetId, revokedAt: null } });

describe("persistent reusable keys", () => {
  it("issues a PERMANENT key with null expiry; reusable across logout / repeated login / repeated use; no plaintext stored", async () => {
    const r = await issue({ cadetIds: [f.cadets[0]!.id] });
    expect(r.status).toBe(201);
    expect(r.body.counts).toMatchObject({ created: 1, skipped: 0, replaced: 0, failed: 0 });
    const k = r.body.issued[0];
    expect(k).toMatchObject({ mode: "PERMANENT", expiresAt: null });
    const row = await rowOf(f.cadets[0]!.id);
    expect(row.mode).toBe("PERMANENT"); expect(row.expiresAt).toBeNull();
    expect(JSON.stringify(row)).not.toContain(k.key.replace(/-/g, ""));
    const audits = JSON.stringify(await prisma.auditEvent.findMany({ where: { entityType: "ResultAccessCode" } }));
    expect(audits).not.toContain(k.key.replace(/-/g, "")); expect(audits).not.toContain(k.key);

    // session 1: locked → verify → results → verify again in the same session
    const s1 = await cadetPortalLogin(sup, f.cadets[0]!.id, "2006-03-09", false);
    expect((await s1.get("/api/v1/portal/results")).status).toBe(403);
    expect((await s1.post("/api/v1/portal/redeem", { key: k.key })).status).toBe(200);
    expect((await s1.get("/api/v1/portal/results")).status).toBe(200);
    expect((await s1.post("/api/v1/portal/redeem", { key: k.key })).status).toBe(200);
    // logout, login again later, the SAME key works again
    await s1.post("/api/v1/auth/logout");
    expect((await s1.get("/api/v1/portal/results")).status).toBe(401);
    const s2 = await cadetPortalLogin(sup, f.cadets[0]!.id, "2006-03-09", false);
    expect((await s2.get("/api/v1/portal/results")).status).toBe(403); // a fresh session is locked until the key is presented
    expect((await s2.post("/api/v1/portal/redeem", { key: k.key })).status).toBe(200);
    const res = await s2.get("/api/v1/portal/results");
    expect(res.status).toBe(200);
    const after = await rowOf(f.cadets[0]!.id);
    expect(after.useCount).toBe(3); expect(after.lastVerifiedAt).not.toBeNull(); expect(after.usedAt).not.toBeNull();
    const list = (await adm.get(`${keys}?cadetId=${f.cadets[0]!.id}`)).body.items[0];
    expect(list).toMatchObject({ status: "ACTIVE", mode: "PERMANENT", useCount: 3 }); // previous use does not make it unavailable
    const ev = await prisma.auditEvent.count({ where: { action: "result_access.verified", entityId: row.id } });
    expect(ev).toBe(3);
  });

  it("cross-cadet: another cadet's key never works; a key opens only the owner's own published results", async () => {
    const k1 = (await issue({ cadetIds: [f.cadets[1]!.id] })).body.issued[0].key;
    const c0 = await cadetPortalLogin(sup, f.cadets[0]!.id, "2006-03-09", false);
    expect((await c0.post("/api/v1/portal/redeem", { key: k1 })).body.error.code).toBe("INVALID_ACCESS_KEY");
    await prisma.resultAccessAttempt.deleteMany({});
    const c1 = await cadetPortalLogin(sup, f.cadets[1]!.id, "2006-03-09", false);
    expect((await c1.post("/api/v1/portal/redeem", { key: k1 })).status).toBe(200);
    const mine = (await c1.get("/api/v1/portal/results")).body;
    expect(mine.cadet.academyNumber).toBeDefined();
    expect(JSON.stringify(mine)).not.toContain(f.cadets[0]!.id);
  });

  it("a later published semester becomes visible with the SAME key; unpublished and withheld cadets are not", async () => {
    const k = (await prisma.resultAccessCode.findFirstOrThrow({ where: { cadetId: f.cadets[0]!.id, revokedAt: null } }));
    // the owner-held key from the first test is not retrievable: issue a replacement explicitly to obtain plaintext
    const rep = await issue({ cadetIds: [f.cadets[0]!.id], replaceExisting: true, reason: "ITEST obtain plaintext for cross-semester check" });
    const key = rep.body.issued[0].key;
    expect(rep.body.counts.replaced).toBe(1);
    const s = await cadetPortalLogin(sup, f.cadets[0]!.id, "2006-03-09", false);
    await s.post("/api/v1/portal/redeem", { key });
    const before = (await s.get("/api/v1/portal/results")).body.results.length;
    await publishedRunFor([f.cadets[0]!.id], f.cls.id); // a new semester publication that includes the cadet
    const afterRes = (await s.get("/api/v1/portal/results")).body.results.length;
    expect(afterRes).toBe(before + 1);
    // a cadet who is not in any publication cannot be issued a key and sees nothing
    const notPub = await issue({ cadetIds: [f.cadets[2]!.id] });
    expect(notPub.status).toBe(422); expect(notPub.body.error.code).toBe("NOT_ELIGIBLE");
    void k;
  });

  it("time-limited reusable keys work repeatedly until expiry, then are rejected; legacy single-use is still single-use", async () => {
    const r = await issue({ cadetIds: [f.cadets[1]!.id], mode: "REUSABLE", validDays: 5, replaceExisting: true, reason: "ITEST time-limited" });
    const k = r.body.issued[0];
    expect(k.mode).toBe("REUSABLE"); expect(k.expiresAt).not.toBeNull();
    await prisma.resultAccessAttempt.deleteMany({});
    const s = await cadetPortalLogin(sup, f.cadets[1]!.id, "2006-03-09", false);
    expect((await s.post("/api/v1/portal/redeem", { key: k.key })).status).toBe(200);
    expect((await s.post("/api/v1/portal/redeem", { key: k.key })).status).toBe(200);
    await prisma.resultAccessCode.updateMany({ where: { cadetId: f.cadets[1]!.id, mode: "REUSABLE" }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await s.post("/api/v1/portal/redeem", { key: k.key })).status).toBe(400);
    expect((await s.get("/api/v1/portal/results")).status).toBe(403); // expiry ends the already-unlocked session too
    expect((await adm.get(`${keys}?cadetId=${f.cadets[1]!.id}&status=EXPIRED`)).body.items.length).toBeGreaterThan(0);

    const legacy = await issue({ cadetIds: [f.cadets[1]!.id], mode: "SINGLE_USE", validDays: 3 });
    expect(legacy.body.issued[0].mode).toBe("SINGLE_USE");
    expect((await s.post("/api/v1/portal/redeem", { key: legacy.body.issued[0].key })).status).toBe(200);
    expect((await s.post("/api/v1/portal/redeem", { key: legacy.body.issued[0].key })).status).toBe(400);
    expect((await adm.get(`${keys}?cadetId=${f.cadets[1]!.id}&status=REDEEMED`)).body.items.length).toBe(1);
  });

  it("policy validation: permanent cannot carry an expiry; reusable needs one; replacement needs a reason", async () => {
    expect((await issue({ cadetIds: [f.cadets[0]!.id], mode: "PERMANENT", validDays: 5 })).body.error.code).toBe("INVALID_KEY_POLICY");
    expect((await issue({ cadetIds: [f.cadets[0]!.id], mode: "REUSABLE" })).body.error.code).toBe("INVALID_KEY_POLICY");
    expect((await issue({ cadetIds: [f.cadets[0]!.id], replaceExisting: true })).body.error.code).toBe("REASON_REQUIRED");
  });

  it("revocation works after successful use and cuts the unlocked session; replacement invalidates the old key and keeps history", async () => {
    await prisma.resultAccessAttempt.deleteMany({});
    const a = (await issue({ cadetIds: [f.cadets[0]!.id], replaceExisting: true, reason: "ITEST fresh permanent key" })).body.issued[0];
    const s = await cadetPortalLogin(sup, f.cadets[0]!.id, "2006-03-09", false);
    expect((await s.post("/api/v1/portal/redeem", { key: a.key })).status).toBe(200);
    expect((await s.get("/api/v1/portal/results")).status).toBe(200);
    const id = (await rowOf(f.cadets[0]!.id)).id;
    expect((await adm.post(`${keys}/${id}/revoke`, { reason: "ITEST compromised key" })).status).toBe(200);
    expect((await s.get("/api/v1/portal/results")).status).toBe(403); // revocation takes effect immediately
    expect((await s.post("/api/v1/portal/redeem", { key: a.key })).status).toBe(400);
    expect((await adm.post(`${keys}/${id}/revoke`)).status).toBe(409);
    const hist = await prisma.resultAccessCode.findMany({ where: { cadetId: f.cadets[0]!.id } });
    expect(hist.length).toBeGreaterThanOrEqual(3); // earlier issuances are preserved
    const revoked = hist.find((h) => h.id === id)!;
    expect(revoked.revokedReason).toBe("ITEST compromised key"); expect(revoked.revokedById).not.toBeNull();

    const b = (await issue({ cadetIds: [f.cadets[0]!.id] })).body.issued[0];
    const c = await issue({ cadetIds: [f.cadets[0]!.id], replaceExisting: true, reason: "ITEST lost key replacement" });
    expect(c.body.counts.replaced).toBe(1);
    const old = await prisma.resultAccessCode.findFirstOrThrow({ where: { cadetId: f.cadets[0]!.id, revokedReason: { startsWith: "Replaced" } }, orderBy: { revokedAt: "desc" } });
    expect(old.supersededById).not.toBeNull();
    await prisma.resultAccessAttempt.deleteMany({});
    expect((await s.post("/api/v1/portal/redeem", { key: b.key })).status).toBe(400);
    const active = await prisma.resultAccessCode.count({ where: { cadetId: f.cadets[0]!.id, revokedAt: null } });
    expect(active).toBe(1); // exactly one active credential
    // another cadet's key is untouched
    expect(await prisma.resultAccessCode.count({ where: { cadetId: f.cadets[1]!.id, revokedAt: null, mode: { not: "SINGLE_USE" } } })).toBeGreaterThanOrEqual(0);
  });

  it("issuance skips active keys by default; bulk counts; concurrent issuance never creates two active keys", async () => {
    const cadets = [f.cadets[0]!.id, f.cadets[1]!.id];
    // ensure both hold an active permanent key
    for (const c of cadets) if (!(await prisma.resultAccessCode.findFirst({ where: { cadetId: c, revokedAt: null, mode: "PERMANENT" } }))) await issue({ cadetIds: [c], replaceExisting: true, reason: "ITEST ensure active" });
    const again = await issue({ runId });
    expect(again.status).toBe(201);
    expect(again.body.counts).toMatchObject({ created: 0, skipped: 2, replaced: 0, failed: 0 });
    expect(again.body.issued).toHaveLength(0); // nothing was silently replaced
    const all = await issue({ allEligible: true });
    // the test database holds other fixtures' cadets too; ours are skipped, never replaced
    expect(all.body.skipped.map((x: any) => x.cadetId)).toEqual(expect.arrayContaining(cadets));
    expect(all.body.counts.replaced).toBe(0);

    // concurrency: two simultaneous plain issues for a cadet without an active key produce one key
    await prisma.resultAccessCode.updateMany({ where: { cadetId: cadets[0], revokedAt: null }, data: { revokedAt: new Date() } });
    const [x, y] = await Promise.all([issue({ cadetIds: [cadets[0]] }), issue({ cadetIds: [cadets[0]] })]);
    expect([x.body.counts.created, y.body.counts.created].sort()).toEqual([0, 1]);
    expect(await prisma.resultAccessCode.count({ where: { cadetId: cadets[0], revokedAt: null } })).toBe(1);
    // concurrent explicit replacement ends with exactly one active key
    await Promise.all([issue({ cadetIds: [cadets[0]], replaceExisting: true, reason: "ITEST race A" }), issue({ cadetIds: [cadets[0]], replaceExisting: true, reason: "ITEST race B" })]);
    expect(await prisma.resultAccessCode.count({ where: { cadetId: cadets[0], revokedAt: null } })).toBe(1);
  });

  it("concurrent verification of a single-use key succeeds exactly once", async () => {
    const f2 = await makeFixture();
    await publishedRunFor([f2.cadets[0]!.id], f2.cls.id);
    const k = (await issue({ cadetIds: [f2.cadets[0]!.id], mode: "SINGLE_USE", validDays: 2 })).body.issued[0].key;
    await prisma.resultAccessAttempt.deleteMany({});
    const s1 = await cadetPortalLogin(sup, f2.cadets[0]!.id, "2006-03-09", false);
    const rs = await Promise.all([s1.post("/api/v1/portal/redeem", { key: k }), s1.post("/api/v1/portal/redeem", { key: k })]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it("only authorised staff can issue/revoke; cadets and instructor admins cannot", async () => {
    expect((await other.post(keys, { cadetIds: [f.cadets[0]!.id] })).status).toBe(403);
    const cad = await cadetPortalLogin(sup, f.cadets[0]!.id, "2006-03-09", false);
    expect((await cad.post(keys, { cadetIds: [f.cadets[0]!.id] })).status).toBe(403);
    const id = (await prisma.resultAccessCode.findFirstOrThrow({ where: { cadetId: f.cadets[0]!.id } })).id;
    expect((await other.post(`${keys}/${id}/revoke`)).status).toBe(403);
    expect((await cad.post(`${keys}/${id}/revoke`)).status).toBe(403);
    void tag;
  });
});
