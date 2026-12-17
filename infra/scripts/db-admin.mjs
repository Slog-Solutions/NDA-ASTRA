// Lists/creates databases on the local server: node --env-file=.env infra/scripts/db-admin.mjs list|create <name>|counts <name>
import { PrismaClient } from "@prisma/client";
const base = process.env.DATABASE_URL.replace(/\/[^/?]+\?/, "/postgres?");
const p = new PrismaClient({ datasources: { db: { url: base } } });
const act = process.argv[2], name = process.argv[3];
if (act === "list") console.log((await p.$queryRawUnsafe("select datname from pg_database")).map(r=>r.datname).join(", "));
if (act === "create") { await p.$executeRawUnsafe(`CREATE DATABASE "${name}"`); console.log("created", name); }
if (act === "counts") {
  // READ-ONLY: row counts per non-empty table (no row contents, no personal data).
  const url = process.env.DATABASE_URL.replace(/\/[^/?]+\?/, `/${name}?`);
  const q = new PrismaClient({ datasources: { db: { url } } });
  const tables = await q.$queryRawUnsafe(`select tablename from pg_tables where schemaname='public' and tablename not like '\\_prisma%' order by 1`);
  for (const { tablename } of tables) {
    const [{ c }] = await q.$queryRawUnsafe(`select count(*)::int c from "${tablename}"`);
    if (c > 0) console.log(String(c).padStart(7), tablename);
  }
  await q.$disconnect();
}
await p.$disconnect();
