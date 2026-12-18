/**
 * Controlled RBAC migration (idempotent, DRY-RUN BY DEFAULT).
 *   pnpm --filter @nda/api rbac:migrate                                  # dry run: current vs proposed grants, holders, safety checks
 *   pnpm --filter @nda/api rbac:migrate -- --grant <username>:SUPER_ADMIN # dry run incl. explicit account mapping
 *   pnpm --filter @nda/api rbac:migrate -- --grant <username>:SUPER_ADMIN --apply --yes
 * Order when applying: registers permissions/roles → grants the explicitly mapped roles → restricts roles
 * (refused unless an ACTIVE SUPER_ADMIN account exists) → ends the sessions of affected users. Never creates users,
 * never resets or prints passwords. Every change is audited (rbac.role_granted / rbac.role_migrated).
 */
import { prisma } from "../db.js";
import { syncRbac } from "../services/rbac.js";
import { activeSuperAdmins, assertRoleCombination } from "../services/roleGuard.js";
import { applyRoleMigration, grantRoleToUser, planRoleMigration, revokeRoleFromUser } from "../services/rbacMigration.js";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const multi = (n: string) => args.flatMap((a, i) => (a === `--${n}` && args[i + 1] ? [args[i + 1]!] : []));
const apply = flag("apply") && flag("yes");
if (flag("apply") && !flag("yes")) { console.error("--apply also needs --yes (explicit confirmation)"); process.exit(1); }

const grants = multi("grant").map((g) => { const [u, r] = g.split(":"); if (!u || !r) throw new Error(`--grant expects <username>:<ROLE>, got "${g}"`); return { username: u, role: r.toUpperCase() }; });
const revokes = multi("revoke").map((g) => { const [u, r] = g.split(":"); if (!u || !r) throw new Error(`--revoke expects <username>:<ROLE>, got "${g}"`); return { username: u, role: r.toUpperCase() }; });
const roles = multi("role").length ? multi("role").map((r) => r.toUpperCase()) : ["RESULT_ADMIN"];

console.log(apply ? "MODE: APPLY\n" : "MODE: DRY RUN (nothing will be changed; add --apply --yes to apply)\n");
if (apply) await syncRbac(); // registers any new permission/role first (idempotent; never rewrites existing grants)

console.log(`Active SUPER_ADMIN accounts: ${await activeSuperAdmins()}`);
for (const g of grants) {
  const u = await prisma.user.findFirst({ where: { username: { equals: g.username, mode: "insensitive" } }, include: { roleAssignments: { where: { revokedAt: null }, include: { role: true } } } });
  if (!u) { console.log(`  GRANT ${g.role} → ${g.username}: USER NOT FOUND`); process.exitCode = 1; continue; }
  const held = u.roleAssignments.map((a) => a.role.code);
  let problem = "";
  try { assertRoleCombination([...held, g.role]); } catch (e) { problem = ` — REFUSED: ${(e as any).details?.problems?.join("; ")}`; process.exitCode = 1; }
  console.log(`  GRANT ${g.role} → ${u.username} (currently: ${held.join(", ") || "none"})${problem}`);
  if (apply && !problem) console.log("    ", JSON.stringify(await grantRoleToUser(g.username, g.role)));
}
for (const g of revokes) {
  console.log(`  REVOKE ${g.role} from ${g.username} (assignment is ended, not deleted; history kept)`);
  if (apply) { try { console.log("    ", JSON.stringify(await revokeRoleFromUser(g.username, g.role))); } catch (e) { console.log(`     NOT REVOKED: ${(e as Error).message}`); process.exitCode = 1; } }
}
for (const r of roles) {
  const plan = await planRoleMigration(r);
  console.log(`\nROLE ${r}${plan.exists ? "" : " (not registered yet — start the API or use --apply to register)"}`);
  console.log(`  holders: ${plan.holders.map((h) => `${h.username}[${h.status}${h.otherRoles.length ? "; also " + h.otherRoles.join("+") : ""}]`).join(", ") || "none"}`);
  console.log(`  current ${plan.current.length} grants → proposed ${plan.proposed.length}; +${plan.add.length} −${plan.remove.length}`);
  if (plan.remove.length) console.log(`  REMOVE: ${plan.remove.join(", ")}`);
  if (plan.add.length) console.log(`  ADD: ${plan.add.join(", ")}`);
  if (apply && plan.exists) {
    try { const res = await applyRoleMigration(r); console.log(`  APPLIED; sessions ended for ${res.sessionsRevokedFor} holder(s)`); }
    catch (e) { console.log(`  NOT APPLIED: ${(e as Error).message}`); process.exitCode = 1; }
  }
}
await prisma.$disconnect();
