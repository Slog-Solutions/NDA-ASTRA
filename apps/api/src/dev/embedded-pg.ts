/**
 * Development database launcher: runs a REAL PostgreSQL 17 server from the
 * embedded-postgres npm package (binaries are in node_modules, so this works
 * offline and needs neither Docker nor a system install). Not for production.
 */
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../../../..");
const dataDir = path.join(root, ".pgdata");
const port = Number(process.env.PG_PORT ?? 54329);
const user = process.env.PG_USER ?? "nda";
const password = process.env.PG_PASSWORD ?? "nda_dev_password";

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user,
  password,
  port,
  persistent: true,
  // UTF8 is mandatory: Hindi (Devanagari) names must round-trip. Windows defaults to WIN1252.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

const fresh = !fs.existsSync(path.join(dataDir, "PG_VERSION"));
if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase("nda_erms");
console.log(`PostgreSQL ready on localhost:${port} (db nda_erms, user ${user}). Ctrl+C to stop.`);

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
