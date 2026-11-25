/**
 * DEV ONLY. Gives the demo accounts one fixed password (DEMO_PASSWORD) and simple usernames,
 * WITHOUT wiping any data. Refuses to run in production.
 */
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { hashPassword } from "../security/password.js";

if (env.NODE_ENV === "production" || !env.DEMO_PASSWORD) {
  console.error("Needs NODE_ENV!=production and DEMO_PASSWORD set in .env");
  process.exit(1);
}
const rename: Record<string, string> = {
  "demo.resultadmin": "admin", "demo.examadmin": "examadmin", "demo.techadmin": "techadmin", "demo.principal": "principal",
  "demo.dcci": "dcci", "demo.instructor1": "instructor1", "demo.instructor2": "instructor2",
};
const hash = await hashPassword(env.DEMO_PASSWORD);
for (const [from, to] of Object.entries(rename)) {
  const u = (await prisma.user.findUnique({ where: { username: from } })) ?? (await prisma.user.findUnique({ where: { username: to } }));
  if (!u) { console.log(`skip ${from}: not found`); continue; }
  await prisma.user.update({ where: { id: u.id }, data: { username: to, passwordHash: hash, mustChangePassword: false, status: "ACTIVE", failedLoginCount: 0, lockedUntil: null } });
  console.log(`${to.padEnd(12)} ok`);
}
await prisma.$disconnect();
