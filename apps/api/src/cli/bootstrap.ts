/**
 * Controlled first-run provisioning of the initial SUPER_ADMIN (fresh installs).
 *
 *   pnpm --filter @nda/api bootstrap -- --username <name> --display "<Full Name>"
 *
 * The password is read from the NDA_BOOTSTRAP_PASSWORD env var (never a CLI arg,
 * so it stays out of shell history/process lists) or prompted on a TTY.
 * After the first SUPER_ADMIN (or a legacy RESULT_ADMIN) exists this command refuses to run again.
 * Use --role TECH_ADMIN to create the separate technical administrator once
 * an administrator exists. Existing installations are moved to the new role model with
 * `rbac:migrate` (dry run first), never by re-running this command.
 */
import readline from "node:readline";
import { prisma } from "../db.js";
import { hashPassword, passwordProblems } from "../security/password.js";
import { syncRbac } from "../services/rbac.js";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function prompt(q: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((r) => rl.question(q, (a) => { rl.close(); r(a); }));
}

const username = (arg("username") ?? "").toLowerCase();
const display = arg("display") ?? username;
const role = (arg("role") ?? "SUPER_ADMIN").toUpperCase();
if (!["SUPER_ADMIN", "RESULT_ADMIN", "TECH_ADMIN"].includes(role)) { console.error("--role must be SUPER_ADMIN, RESULT_ADMIN or TECH_ADMIN"); process.exit(1); }
if (!/^[a-z0-9._-]{3,40}$/.test(username)) { console.error("Provide --username (3-40 chars: a-z 0-9 . _ -)"); process.exit(1); }

await syncRbac();
const done = await prisma.systemSetting.findUnique({ where: { key: "bootstrap.completed" } });
const hasResultAdmin = (await prisma.userRoleAssignment.count({ where: { role: { code: { in: ["SUPER_ADMIN", "RESULT_ADMIN"] } }, revokedAt: null } })) > 0;
if (role !== "TECH_ADMIN" && (done?.value === true || hasResultAdmin)) {
  console.error("Bootstrap is disabled: an administrator already exists. Create further users from Administration → Users.");
  process.exit(1);
}
if (role === "TECH_ADMIN" && !hasResultAdmin) { console.error("Provision the Super Admin first."); process.exit(1); }

const pw = process.env.NDA_BOOTSTRAP_PASSWORD ?? (process.stdin.isTTY ? await prompt("Password (min 12, mixed case, digit, symbol): ") : "");
const problems = passwordProblems(pw);
if (problems.length) { console.error(`Password needs: ${problems.join(", ")}`); process.exit(1); }
if (await prisma.user.findFirst({ where: { username } })) { console.error("Username already exists"); process.exit(1); }

const r = await prisma.role.findUniqueOrThrow({ where: { code: role } });
const user = await prisma.user.create({
  data: {
    username, displayName: display, passwordHash: await hashPassword(pw), mustChangePassword: false, passwordChangedAt: new Date(),
    roleAssignments: { create: [{ roleId: r.id }] },
  },
});
await prisma.auditEvent.create({ data: { action: "bootstrap.user_provisioned", entityType: "User", entityId: user.id, actorUsername: "bootstrap-cli", after: { username, role } } });
if (role !== "TECH_ADMIN") await prisma.systemSetting.update({ where: { key: "bootstrap.completed" }, data: { value: true } });
console.log(`Provisioned ${role} "${username}". ${role !== "TECH_ADMIN" ? "Bootstrap is now disabled." : ""}`);
await prisma.$disconnect();
