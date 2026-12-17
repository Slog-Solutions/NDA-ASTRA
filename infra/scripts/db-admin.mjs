// Lists/creates databases on the local server: node --env-file=.env infra/scripts/db-admin.mjs list|create <name>
import { PrismaClient } from "@prisma/client";
const base = process.env.DATABASE_URL.replace(/\/[^/?]+\?/, "/postgres?");
const p = new PrismaClient({ datasources: { db: { url: base } } });
const act = process.argv[2], name = process.argv[3];
if (act === "list") console.log((await p.$queryRawUnsafe("select datname from pg_database")).map(r=>r.datname).join(", "));
if (act === "create") { await p.$executeRawUnsafe(`CREATE DATABASE "${name}"`); console.log("created", name); }
await p.$disconnect();
