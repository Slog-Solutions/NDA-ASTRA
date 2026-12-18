import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { activeBackup, reconcileAbandonedBackups } from "../src/services/backup.js";
import { bootRbac, login, makeUser, tag } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let sup: S;
beforeAll(async () => {
  await bootRbac();
  sup = await login((await makeUser("SUPER_ADMIN", tag(), "blSuper")).username);
});

describe("backup job liveness", () => {
  it("an abandoned RUNNING backup is recorded as FAILED, kept as history, and never blocks the next backup", async () => {
    await reconcileAbandonedBackups(); // clear leftovers from other tests
    const dead = await prisma.backupRecord.create({ data: { kind: "MANUAL", state: "RUNNING", startedAt: new Date(Date.now() - 10 * 60_000), heartbeatAt: new Date(Date.now() - 5 * 60_000), ownerInstance: "dead-process" } });
    const legacy = await prisma.backupRecord.create({ data: { kind: "MANUAL", state: "RUNNING", startedAt: new Date(Date.now() - 10 * 60_000) } }); // pre-heartbeat row
    const r = await sup.post("/api/v1/admin/backups", {});
    expect(r.status).toBe(201);
    expect(r.body.state).toBe("SUCCEEDED");
    for (const id of [dead.id, legacy.id]) {
      const row = await prisma.backupRecord.findUniqueOrThrow({ where: { id } });
      expect(row.state).toBe("FAILED");
      expect(row.error).toMatch(/Abandoned/);
      expect(row.finishedAt).not.toBeNull();
    }
  });

  it("a live backup (fresh heartbeat) is respected: second backup is refused and the live record is untouched", async () => {
    const live = await prisma.backupRecord.create({ data: { kind: "MANUAL", state: "RUNNING", heartbeatAt: new Date(), ownerInstance: "other-live-process" } });
    try {
      expect(await activeBackup()).not.toBeNull();
      expect((await sup.post("/api/v1/admin/backups", {})).status).toBe(409);
      expect((await prisma.backupRecord.findUniqueOrThrow({ where: { id: live.id } })).state).toBe("RUNNING");
    } finally {
      await prisma.backupRecord.update({ where: { id: live.id }, data: { state: "FAILED", finishedAt: new Date(), error: "test cleanup" } });
    }
    expect((await sup.post("/api/v1/admin/backups", {})).status).toBe(201); // subsequent backup succeeds
  });
});
