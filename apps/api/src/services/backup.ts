/**
 * Backup container  (.ndabak):  "NDABAK1\n" | type byte ('L' logical / 'D' pg_dump) | iv[12] | ciphertext | gcm tag[16]
 * Logical payload = gzip(NDJSON): line 1 = meta, then {"t":table,"r":row} per row.
 * The key is BACKUP_ENCRYPTION_KEY (64 hex) if set, otherwise derived from FIELD_ENCRYPTION_KEY via HKDF.
 * Restore is deliberately NOT exposed through the API (see cli/restore.ts).
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import zlib from "node:zlib";
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { sha256 } from "../security/crypto.js";

const MAGIC = Buffer.from("NDABAK1\n");

function key(): Buffer {
  const k = process.env.BACKUP_ENCRYPTION_KEY;
  if (k && /^[0-9a-fA-F]{64}$/.test(k)) return Buffer.from(k, "hex");
  return Buffer.from(crypto.hkdfSync("sha256", Buffer.from(env.FIELD_ENCRYPTION_KEY, "hex"), Buffer.alloc(0), "nda-erms-backup", 32));
}

export function seal(type: "L" | "D" | "F", plain: Buffer): Buffer {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  c.setAAD(Buffer.concat([MAGIC, Buffer.from(type)]));
  const enc = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([MAGIC, Buffer.from(type), iv, enc, c.getAuthTag()]);
}

export function open(file: Buffer): { type: "L" | "D" | "F"; plain: Buffer } {
  if (!file.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Not an NDA-ERMS backup file");
  const type = String.fromCharCode(file[MAGIC.length]!) as "L" | "D" | "F";
  const o = MAGIC.length + 1;
  const d = crypto.createDecipheriv("aes-256-gcm", key(), file.subarray(o, o + 12));
  d.setAAD(Buffer.concat([MAGIC, Buffer.from(type)]));
  d.setAuthTag(file.subarray(file.length - 16));
  return { type, plain: Buffer.concat([d.update(file.subarray(o + 12, file.length - 16)), d.final()]) }; // throws if tampered
}

const annexureDir = () => path.resolve(env.STORAGE_DIR, "annexures");
const companionOf = (backupFile: string) => `${backupFile}.files`;

/**
 * Annexure FILES live on disk (not in the database), so the database dump alone cannot restore them. Each backup therefore
 * writes an encrypted companion archive (type "F") holding every annexure file referenced by AnnexureFile rows, with its
 * recorded SHA-256. A referenced file that is missing/corrupt on disk is listed in the manifest, never silently skipped.
 */
export async function buildAnnexureArchive(): Promise<{ plain: Buffer; files: number; missing: string[] } | null> {
  const rows = await prisma.annexureFile.findMany({ select: { id: true, storedName: true, sha256: true, sizeBytes: true } });
  if (rows.length === 0) return null;
  const files: { storedName: string; sha256: string; sizeBytes: number; b64: string }[] = [];
  const missing: string[] = [];
  for (const r of rows) {
    try {
      const buf = await fs.readFile(path.join(annexureDir(), path.basename(r.storedName)));
      if (sha256(buf) !== r.sha256) { missing.push(`${r.id} (hash differs)`); continue; }
      files.push({ storedName: r.storedName, sha256: r.sha256, sizeBytes: buf.length, b64: buf.toString("base64") });
    } catch { missing.push(`${r.id} (file missing)`); }
  }
  const manifest = { format: "nda-erms-annexures-1", createdAt: new Date().toISOString(), expected: rows.length, missing, files: files.map(({ b64: _b, ...m }) => m) };
  return { plain: zlib.gzipSync(Buffer.from(JSON.stringify({ manifest, files }))), files: files.length, missing };
}

/** Write the archive's files into `targetDir` (never the live directory unless explicitly allowed). Hash-checks every file. */
export async function restoreAnnexureArchive(backupFile: string, targetDir: string, opts: { allowLive?: boolean } = {}) {
  if (path.resolve(targetDir) === annexureDir() && !opts.allowLive) throw new Error("Refusing to restore annexure files over the live storage directory without --replace-live-database");
  const { type, plain } = open(await fs.readFile(companionOf(backupFile)));
  if (type !== "F") throw new Error("Not an annexure archive");
  const { manifest, files } = JSON.parse(zlib.gunzipSync(plain).toString("utf8")) as { manifest: { expected: number; missing: string[] }; files: { storedName: string; sha256: string; b64: string }[] };
  await fs.mkdir(targetDir, { recursive: true });
  for (const f of files) {
    const buf = Buffer.from(f.b64, "base64");
    if (sha256(buf) !== f.sha256) throw new Error(`Annexure archive entry ${f.storedName} fails its SHA-256 check`);
    await fs.writeFile(path.join(targetDir, path.basename(f.storedName)), buf, { mode: 0o600 });
  }
  return { restored: files.length, expected: manifest.expected, missing: manifest.missing };
}

const backupDir = () => path.resolve(env.STORAGE_DIR, "backups");

async function listTables(db: PrismaClient | typeof prisma = prisma): Promise<string[]> {
  const t = await db.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename`;
  return t.map((x) => x.tablename);
}

async function logicalDump(): Promise<{ plain: Buffer; counts: Record<string, number> }> {
  const tables = await listTables();
  const migs = await prisma.$queryRaw<{ migration_name: string }[]>`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name`;
  const lines: string[] = [];
  const counts: Record<string, number> = {};
  // one REPEATABLE READ transaction => a consistent snapshot across tables
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    for (const t of tables) {
      const rows = await tx.$queryRawUnsafe<{ r: unknown }[]>(`SELECT row_to_json(x) AS r FROM "${t}" x`);
      counts[t] = rows.length;
      for (const row of rows) lines.push(JSON.stringify({ t, r: row.r }));
    }
  }, { isolationLevel: "RepeatableRead", timeout: 600_000, maxWait: 30_000 });
  const meta = { format: "nda-erms-logical-1", createdAt: new Date().toISOString(), migrations: migs.map((m) => m.migration_name), counts };
  return { plain: zlib.gzipSync(Buffer.from([JSON.stringify({ meta }), ...lines].join("\n"))), counts };
}

function pgDump(): Promise<Buffer> {
  const bin = process.env.PG_DUMP_PATH!;
  const url = new URL(env.DATABASE_URL); url.searchParams.delete("schema");
  return new Promise((resolve, reject) => {
    const p = spawn(bin, ["--format=custom", "--no-owner", url.toString()], { stdio: ["ignore", "pipe", "pipe"] });
    const out: Buffer[] = []; let err = "";
    p.stdout.on("data", (b) => out.push(b)); p.stderr.on("data", (b) => (err += b));
    p.on("close", (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`pg_dump failed (${code}): ${err.slice(0, 300)}`))));
    p.on("error", reject);
  });
}

/** Identity of this API process; a RUNNING backup belongs to exactly one live process. */
export const INSTANCE_ID = crypto.randomUUID();
export const HEARTBEAT_MS = 10_000;
export const STALE_AFTER_MS = 90_000;

/**
 * A RUNNING record with no recent heartbeat has lost its owner (crash, restart, kill). It is marked FAILED with the reason and
 * kept as history; a backup that is still alive (fresh heartbeat, any process) is never touched.
 */
export async function reconcileAbandonedBackups(): Promise<number> {
  const cutoff = new Date(Date.now() - STALE_AFTER_MS);
  const stale = await prisma.backupRecord.findMany({ where: { state: "RUNNING", OR: [{ heartbeatAt: { lt: cutoff } }, { heartbeatAt: null, startedAt: { lt: cutoff } }] } });
  let n = 0;
  for (const r of stale) {
    const res = await prisma.backupRecord.updateMany({ where: { id: r.id, state: "RUNNING" }, data: { state: "FAILED", finishedAt: new Date(), error: `Abandoned: the process running this backup stopped (last sign of life ${(r.heartbeatAt ?? r.startedAt).toISOString()})` } });
    n += res.count;
  }
  return n;
}

export async function activeBackup() {
  await reconcileAbandonedBackups();
  return prisma.backupRecord.findFirst({ where: { state: "RUNNING" } });
}

export async function runBackup(kind: "MANUAL" | "SCHEDULED", requestedById?: string) {
  const rec = await prisma.backupRecord.create({ data: { kind, state: "RUNNING", requestedById, encrypted: true, heartbeatAt: new Date(), ownerInstance: INSTANCE_ID } });
  const beat = setInterval(() => void prisma.backupRecord.updateMany({ where: { id: rec.id, state: "RUNNING" }, data: { heartbeatAt: new Date() } }).catch(() => undefined), HEARTBEAT_MS);
  beat.unref?.();
  try {
    await fs.mkdir(backupDir(), { recursive: true });
    const usePgDump = !!process.env.PG_DUMP_PATH;
    const payload = usePgDump ? { type: "D" as const, plain: await pgDump() } : { type: "L" as const, plain: (await logicalDump()).plain };
    const sealed = seal(payload.type, payload.plain);
    const file = path.join(backupDir(), `nda-erms-${new Date().toISOString().replace(/[:.]/g, "-")}-${rec.id.slice(0, 8)}.ndabak`);
    await fs.writeFile(file, sealed, { mode: 0o600 });
    const arch = await buildAnnexureArchive();
    if (arch) await fs.writeFile(companionOf(file), seal("F", arch.plain), { mode: 0o600 });
    const done = await prisma.backupRecord.update({ where: { id: rec.id }, data: { state: "SUCCEEDED", finishedAt: new Date(), filePath: file, sizeBytes: BigInt(sealed.length), sha256: sha256(sealed) } });
    await verifyBackup(done.id).catch(() => undefined); // verification is its own recorded step
    return prisma.backupRecord.findUniqueOrThrow({ where: { id: rec.id } });
  } catch (e) {
    await prisma.backupRecord.update({ where: { id: rec.id }, data: { state: "FAILED", finishedAt: new Date(), error: (e as Error).message.slice(0, 500) } });
    throw e;
  } finally {
    clearInterval(beat);
  }
}

/** Verification: file hash matches, GCM tag authenticates, payload parses and row counts match its own manifest. */
export async function verifyBackup(id: string): Promise<{ ok: boolean; detail: string }> {
  const rec = await prisma.backupRecord.findUnique({ where: { id } });
  if (!rec?.filePath) return { ok: false, detail: "No backup file recorded" };
  try {
    const file = await fs.readFile(rec.filePath);
    if (sha256(file) !== rec.sha256) return { ok: false, detail: "File hash differs from the recorded hash (file modified or corrupted)" };
    const { type, plain } = open(file);
    let detail = "pg_dump payload authenticated (restore with pg_restore)";
    if (type === "L") {
      const lines = zlib.gunzipSync(plain).toString("utf8").split("\n");
      const meta = JSON.parse(lines[0]!).meta as { counts: Record<string, number> };
      const seen: Record<string, number> = {};
      for (const l of lines.slice(1)) { const t = (JSON.parse(l) as { t: string }).t; seen[t] = (seen[t] ?? 0) + 1; }
      for (const [t, c] of Object.entries(meta.counts)) if ((seen[t] ?? 0) !== c) return { ok: false, detail: `Row count mismatch in ${t}: manifest ${c}, file ${seen[t] ?? 0}` };
      detail = `OK: ${Object.keys(meta.counts).length} tables, ${lines.length - 1} rows`;
    }
    const comp = await fs.readFile(companionOf(rec.filePath)).catch(() => null);
    if (comp) {
      const a = open(comp); // authenticated decrypt
      const m = (JSON.parse(zlib.gunzipSync(a.plain).toString("utf8")) as { manifest: { files: unknown[]; missing: string[] } }).manifest;
      detail += `; annexure files: ${m.files.length}${m.missing.length ? `, ${m.missing.length} referenced but missing/corrupt on disk` : ""}`;
    }
    await prisma.backupRecord.update({ where: { id }, data: { verifiedAt: new Date() } });
    return { ok: true, detail };
  } catch (e) {
    return { ok: false, detail: `Verification failed: ${(e as Error).message}` };
  }
}

/** Delete SUCCEEDED backups older than the retention window, always keeping the newest `keepMin`. */
export async function applyRetention(days: number, keepMin = 3) {
  const all = await prisma.backupRecord.findMany({ where: { state: "SUCCEEDED" }, orderBy: { startedAt: "desc" } });
  const cutoff = Date.now() - days * 86_400_000;
  let removed = 0;
  for (const b of all.slice(keepMin)) {
    if (b.startedAt.getTime() < cutoff && b.filePath) { await fs.rm(b.filePath, { force: true }); await fs.rm(companionOf(b.filePath), { force: true }); await prisma.backupRecord.update({ where: { id: b.id }, data: { state: "CANCELLED", filePath: null, error: "expired by retention policy" } }); removed++; }
  }
  return removed;
}

/** Restore into the database named by `targetUrl` (default: DATABASE_URL). Destructive: wipes target data. */
const dbNameOf = (url: string) => /\/([^/?]+)(\?|$)/.exec(url)?.[1] ?? "";

/**
 * Restore REPLACES all data in the target. Safety: restoring over the application's own live database must be requested
 * explicitly (`allowLive`); rehearsals and ordinary use pass a scratch database URL.
 */
export async function restoreLogical(filePath: string, targetUrl = env.DATABASE_URL, opts: { allowLive?: boolean } = {}) {
  if (dbNameOf(targetUrl) === dbNameOf(env.DATABASE_URL) && !opts.allowLive) throw new Error(`Refusing to restore over the live database "${dbNameOf(targetUrl)}". Restore into a scratch database first, or pass the explicit live-restore flag.`);
  const { type, plain } = open(await fs.readFile(filePath));
  if (type !== "L") throw new Error("This is a pg_dump backup: use pg_restore on the decrypted payload (see docs/deployment/BACKUP_RESTORE.md)");
  const lines = zlib.gunzipSync(plain).toString("utf8").split("\n");
  const meta = JSON.parse(lines[0]!).meta as { counts: Record<string, number>; migrations: string[] };
  const db = new PrismaClient({ datasourceUrl: targetUrl });
  try {
    const have = (await db.$queryRaw<{ migration_name: string }[]>`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`).map((m) => m.migration_name);
    const missing = meta.migrations.filter((m) => !have.includes(m));
    if (missing.length) throw new Error(`Target schema is behind the backup (missing migrations: ${missing.join(", ")}). Run migrations first.`);
    const tables = await listTables(db);
    // parents before children
    const edges = await db.$queryRaw<{ child: string; parent: string }[]>`
      SELECT c.conrelid::regclass::text AS child, c.confrelid::regclass::text AS parent FROM pg_constraint c
      JOIN pg_namespace n ON n.oid = c.connamespace WHERE c.contype='f' AND n.nspname='public'`;
    const clean = (s: string) => s.replace(/"/g, "");
    const deps = new Map(tables.map((t) => [t, new Set<string>()]));
    for (const e of edges) if (clean(e.child) !== clean(e.parent)) deps.get(clean(e.child))?.add(clean(e.parent));
    const order: string[] = []; const done = new Set<string>();
    while (order.length < tables.length) {
      const next = tables.filter((t) => !done.has(t) && [...deps.get(t)!].every((p) => done.has(p) || !deps.has(p)));
      if (next.length === 0) throw new Error("Cyclic foreign keys: cannot order restore");
      next.forEach((t) => { done.add(t); order.push(t); });
    }
    const byTable = new Map<string, unknown[]>();
    for (const l of lines.slice(1)) { const o = JSON.parse(l) as { t: string; r: unknown }; byTable.set(o.t, [...(byTable.get(o.t) ?? []), o.r]); }
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t}"`).join(", ")} CASCADE`);
      for (const t of order) {
        const rows = byTable.get(t) ?? [];
        for (let i = 0; i < rows.length; i += 500)
          await tx.$executeRawUnsafe(`INSERT INTO "${t}" SELECT * FROM json_populate_recordset(null::"${t}", $1::json)`, JSON.stringify(rows.slice(i, i + 500)));
      }
    }, { timeout: 600_000, maxWait: 30_000 });
    for (const [t, c] of Object.entries(meta.counts)) {
      const got = Number((await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM "${t}"`))[0]!.n);
      if (got !== c) throw new Error(`Post-restore count mismatch in ${t}: expected ${c}, got ${got}`);
    }
    return { tables: tables.length, rows: lines.length - 1 };
  } finally {
    await db.$disconnect();
  }
}
