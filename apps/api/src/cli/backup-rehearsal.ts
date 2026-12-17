/**
 * Backup → verify → restore REHEARSAL in an isolated scratch database. Never touches the source data.
 *   DATABASE_URL=<source db url> pnpm --filter @nda/api rehearse:backup
 * Steps: (1) encrypted backup of the source  (2) integrity verification  (3) create scratch DB "<source>_rehearsal_<stamp>"
 * (4) apply migrations to it  (5) restore into it  (6) compare per-table row counts  (7) check foreign-key integrity.
 * The scratch database is kept for inspection (drop it with infra/scripts/db-admin.mjs or leave it).
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import fs from "node:fs/promises";
import os from "node:os";
import crypto from "node:crypto";
import { restoreAnnexureArchive, restoreLogical, runBackup, verifyBackup } from "../services/backup.js";

const src = env.DATABASE_URL;
const srcName = /\/([^/?]+)(\?|$)/.exec(src)![1]!;
const scratchName = `${srcName}_rehearsal_${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
const urlFor = (n: string) => src.replace(/\/[^/?]+(\?|$)/, `/${n}$1`);
const scratchUrl = urlFor(scratchName);
const step = (n: number, m: string) => console.log(`[${n}] ${m}`);

step(1, `backing up "${srcName}" (read-only on source data; one BackupRecord row is written)`);
const rec = await runBackup("MANUAL");
console.log(`    file=${path.basename(rec.filePath ?? "")} size=${rec.sizeBytes} sha256=${rec.sha256?.slice(0, 16)}…`);
step(2, "verifying integrity (hash, GCM tag, payload, manifest counts)");
const v = await verifyBackup(rec.id);
console.log(`    ${v.ok ? "OK" : "FAILED"}: ${v.detail}`);
if (!v.ok) process.exit(1);

step(3, `creating scratch database "${scratchName}"`);
const admin = new PrismaClient({ datasourceUrl: urlFor("postgres") });
await admin.$executeRawUnsafe(`CREATE DATABASE "${scratchName}"`);
await admin.$disconnect();
step(4, "applying migrations to the scratch database");
execFileSync("npx", ["prisma", "migrate", "deploy", "--schema", "prisma/schema.prisma"], { cwd: path.resolve(import.meta.dirname, "../../../.."), env: { ...process.env, DATABASE_URL: scratchUrl }, stdio: "pipe", shell: true }); // relative schema path: the repo path contains spaces
step(5, "restoring into the scratch database");
const r = await restoreLogical(rec.filePath!, scratchUrl);
console.log(`    restored ${r.rows} rows across ${r.tables} tables (restore itself verifies counts against the backup manifest)`);

step(6, "comparing per-table row counts source vs restored");
const dst = new PrismaClient({ datasourceUrl: scratchUrl });
const tables = (await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY 1`).map((t) => t.tablename);
let diff = 0, total = 0;
for (const t of tables) {
  const a = Number((await prisma.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) n FROM "${t}"`))[0]!.n);
  const b = Number((await dst.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) n FROM "${t}"`))[0]!.n);
  total += b;
  // the source gained one BackupRecord (+ its verification) while backing up, so BackupRecord may legitimately differ by the rows written after the dump
  if (a !== b && t !== "BackupRecord" && t !== "AuditEvent") { diff++; console.log(`    MISMATCH ${t}: source ${a} restored ${b}`); }
}
console.log(`    ${tables.length} tables, ${total} restored rows, ${diff} mismatching tables`);
const key = ["AcademicYear", "AcademicStream", "AcademyCourse", "Department", "Subject", "CurriculumVersion", "CurriculumSubject", "ExaminationSchedule", "Assessment", "MarksEntry", "ResultCompilationRun", "ResultPublication", "ResultPublicationVersion", "ModerationRequest", "ModerationAdjustment", "ResultCorrectionRequest", "AnnexureFile", "AuditEvent", "User", "Role", "UserRoleAssignment"];
console.log("    key tables (source → restored): " + (await Promise.all(key.map(async (t) => { const c = async (d: PrismaClient | typeof prisma) => Number((await d.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) n FROM "${t}"`))[0]!.n); return `${t} ${await c(prisma)}→${await c(dst)}`; }))).join(", "));
step(7, "foreign-key integrity of the restored database");
const fks = await dst.$queryRaw<{ conname: string; rel: string }[]>`SELECT c.conname, c.conrelid::regclass::text AS rel FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE c.contype='f' AND n.nspname='public' AND NOT c.convalidated`;
console.log(`    ${fks.length === 0 ? "all foreign-key constraints present and validated" : `${fks.length} unvalidated constraints`}`);
step(8, "annexure files: restore the companion archive into a temporary directory and compare against the restored metadata");
let annexOk = true;
const annexRows = await dst.$queryRaw<{ storedName: string; sha256: string }[]>`SELECT "storedName", "sha256" FROM "AnnexureFile"`;
if (annexRows.length === 0) console.log("    no annexure records in this database (nothing to compare)");
else {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "nda-rehearsal-annex-"));
  try {
    const ar = await restoreAnnexureArchive(rec.filePath!, tmp);
    for (const row of annexRows) {
      const buf = await fs.readFile(path.join(tmp, path.basename(row.storedName))).catch(() => null);
      if (!buf || crypto.createHash("sha256").update(buf).digest("hex") !== row.sha256) { annexOk = false; console.log(`    MISSING/CORRUPT ${row.storedName}`); }
    }
    console.log(`    ${ar.restored}/${annexRows.length} annexure files restored and hash-verified${annexOk ? "" : " — FAILED"}${ar.missing.length ? `; ${ar.missing.length} were already missing at backup time` : ""}`);
  } catch (e) { annexOk = false; console.log(`    annexure archive failed: ${(e as Error).message}`); }
  finally { await fs.rm(tmp, { recursive: true, force: true }); }
}
await dst.$disconnect();
await prisma.$disconnect();
console.log(`\nREHEARSAL ${diff === 0 && fks.length === 0 && annexOk ? "PASSED" : "FAILED"} — scratch database: ${scratchName}`);
process.exit(diff === 0 && fks.length === 0 && annexOk ? 0 : 1);
