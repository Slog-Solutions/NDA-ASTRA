/**
 * Restore a logical backup. DESTRUCTIVE — replaces all data in the target database.
 *   pnpm --filter @nda/api restore -- --file <path.ndabak> --target <scratch-postgres-url> --yes
 *   (restoring over the live database additionally needs --replace-live-database)
 *   Annexure files are restored only when --annexure-dir <dir> is given (the live directory also needs --replace-live-database).
 * Run it on a stopped application (or against a scratch database first to rehearse).
 */
import { restoreAnnexureArchive, restoreLogical } from "../services/backup.js";
import { prisma } from "../db.js";

const a = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : undefined; };
const file = a("file");
if (!file || !process.argv.includes("--yes")) { console.error("Usage: restore --file <backup.ndabak> [--target <url>] --yes   (this REPLACES all data in the target database)"); process.exit(1); }
const r = await restoreLogical(file, a("target"), { allowLive: process.argv.includes("--replace-live-database") });
console.log(`Restored ${r.rows} rows across ${r.tables} tables and verified counts against the backup manifest.`);
const ad = a("annexure-dir");
if (ad) {
  const x = await restoreAnnexureArchive(file, ad, { allowLive: process.argv.includes("--replace-live-database") }).catch((e: Error) => ({ error: e.message }));
  console.log("error" in x ? `Annexure files NOT restored: ${x.error}` : `Restored ${x.restored}/${x.expected} annexure files (${x.missing.length} were missing at backup time).`);
}
await prisma.$disconnect();
