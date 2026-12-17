import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { assertDisposableDatabase } from "./guard.js";
import { seedDemo } from "./index.js";

if (env.NODE_ENV === "production" || !env.ALLOW_DEMO_SEED) {
  console.error("reset-demo is disabled (needs NODE_ENV!=production and ALLOW_DEMO_SEED=true)");
  process.exit(1);
}
assertDisposableDatabase("wipe every table"); // checked BEFORE any statement runs
// WIPES EVERY TABLE (development only), then rebuilds RBAC + demo data.
const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
await seedDemo();
await prisma.$disconnect();
