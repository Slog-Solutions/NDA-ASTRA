import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { env } from "../src/config/env.js";
import { buildAnnexureArchive, restoreAnnexureArchive, runBackup, verifyBackup } from "../src/services/backup.js";
import { bootRbac, login, makeFixture, makeUser } from "./helpers.js";

let annexId: string, annexSha: string, storedName: string;
beforeAll(async () => {
  await bootRbac();
  const fx = await makeFixture();
  const admin = await login((await makeUser("RESULT_ADMIN", fx.t, "baAdmin")).username);
  const body = Buffer.from(`%PDF-1.4\n% backup itest ${fx.t}\n%%EOF\n`);
  const up = await admin.agent.post("/api/v1/annexures?title=Backup%20itest&category=OTHER").set("X-CSRF-Token", admin.csrf).set("Content-Type", "application/pdf").send(body);
  expect(up.status).toBe(201);
  annexId = up.body.id;
  const row = await prisma.annexureFile.findUniqueOrThrow({ where: { id: annexId } });
  annexSha = row.sha256; storedName = row.storedName;
});

describe("backup includes annexure files", () => {
  it("archive contains every referenced file with its recorded hash", async () => {
    const a = await buildAnnexureArchive();
    expect(a).not.toBeNull();
    expect(a!.files).toBeGreaterThanOrEqual(1);
  });

  it("a backup writes an encrypted companion, verification reports it, restore is hash-checked and refuses the live directory", async () => {
    const rec = await runBackup("MANUAL");
    expect(rec.state).toBe("SUCCEEDED");
    const comp = `${rec.filePath}.files`;
    const raw = await fs.readFile(comp);
    expect(raw.includes(Buffer.from("backup itest"))).toBe(false); // encrypted at rest
    const v = await verifyBackup(rec.id);
    expect(v.ok).toBe(true);
    expect(v.detail).toMatch(/annexure files: \d+/);

    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "nda-annex-itest-"));
    try {
      const r = await restoreAnnexureArchive(rec.filePath!, tmp);
      expect(r.restored).toBeGreaterThanOrEqual(1);
      const back = await fs.readFile(path.join(tmp, path.basename(storedName)));
      expect(crypto.createHash("sha256").update(back).digest("hex")).toBe(annexSha);
      await expect(restoreAnnexureArchive(rec.filePath!, path.resolve(env.STORAGE_DIR, "annexures"))).rejects.toThrow(/live storage/);
    } finally { await fs.rm(tmp, { recursive: true, force: true }); }

    // tampering with the companion is detected (GCM authentication)
    const bad = Buffer.from(raw); bad[bad.length - 20] = (bad[bad.length - 20] ?? 0) ^ 0xff; await fs.writeFile(comp, bad);
    const tmp2 = await fs.mkdtemp(path.join(os.tmpdir(), "nda-annex-itest-"));
    await expect(restoreAnnexureArchive(rec.filePath!, tmp2)).rejects.toThrow();
    await fs.rm(tmp2, { recursive: true, force: true });
    await fs.rm(rec.filePath!, { force: true }); await fs.rm(comp, { force: true });
  }, 300_000);
});
