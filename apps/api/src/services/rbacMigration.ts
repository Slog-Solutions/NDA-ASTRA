import { DEFAULT_ROLE_PERMISSIONS, ALL_PERMISSIONS, type Permission } from "@nda/permissions";
import { prisma } from "../db.js";
import { conflict } from "../http.js";
import { audit } from "./audit.js";
import { revokeAllUserSessions } from "../security/session.js";
import { activeSuperAdmins, assertNotLastSuperAdmin, assertRoleCombination } from "./roleGuard.js";

export interface RolePlan {
  role: string;
  exists: boolean;
  current: string[];
  proposed: string[];
  add: string[];
  remove: string[];
  holders: { username: string; status: string; otherRoles: string[] }[];
}

/**
 * Compares the CURRENT persisted grants of a role with a target set (default: the shipped default matrix).
 * Read-only. `syncRbac()` never rewrites grants of an existing role, so changing the TypeScript defaults alone
 * migrates nothing — this plan/apply pair is the controlled path.
 */
export async function planRoleMigration(roleCode: string, target?: Permission[]): Promise<RolePlan> {
  const proposed: string[] = [...new Set<string>(target ?? ((DEFAULT_ROLE_PERMISSIONS as Record<string, Permission[]>)[roleCode] ?? []))].sort();
  const role = await prisma.role.findUnique({
    where: { code: roleCode },
    include: { permissions: { include: { permission: true } }, assignments: { where: { revokedAt: null }, include: { user: { select: { id: true, username: true, status: true, roleAssignments: { where: { revokedAt: null }, select: { role: { select: { code: true } } } } } } } } },
  });
  const current = (role?.permissions ?? []).map((p) => p.permission.code).sort();
  return {
    role: roleCode,
    exists: !!role,
    current,
    proposed,
    add: proposed.filter((p) => !current.includes(p)),
    remove: current.filter((p) => !proposed.includes(p)),
    holders: (role?.assignments ?? []).map((a) => ({ username: a.user.username, status: a.user.status, otherRoles: a.user.roleAssignments.map((r) => r.role.code).filter((c) => c !== roleCode) })),
  };
}

/**
 * Applies a plan: replaces the role's grants, audits before/after, ends the sessions of every holder so the new
 * permissions take effect immediately. Refuses to REMOVE grants unless an active SUPER_ADMIN account exists
 * (so the owner cannot lock themselves out), unless `allowWithoutSuperAdmin` is set for a throw-away role in tests.
 */
export async function applyRoleMigration(roleCode: string, target?: Permission[], opts: { allowWithoutSuperAdmin?: boolean; reason?: string } = {}) {
  const plan = await planRoleMigration(roleCode, target);
  if (!plan.exists) throw conflict(`Role ${roleCode} does not exist`, undefined, "ROLE_UNKNOWN");
  if (plan.remove.length && !opts.allowWithoutSuperAdmin && (await activeSuperAdmins()) === 0)
    throw conflict("Restricting a role requires at least one active SUPER_ADMIN account first", { remove: plan.remove }, "SUPER_ADMIN_REQUIRED");
  const perms = new Map((await prisma.permission.findMany({ where: { code: { in: plan.proposed } } })).map((p) => [p.code, p.id]));
  const unknown = plan.proposed.filter((p) => !perms.has(p) && (ALL_PERMISSIONS as string[]).includes(p));
  if (unknown.length) throw conflict("Permissions are not registered yet; start the API once (or run syncRbac) first", { unknown }, "PERMISSIONS_NOT_REGISTERED");
  await prisma.$transaction(async (tx) => {
    const role = await tx.role.findUniqueOrThrow({ where: { code: roleCode } });
    if (plan.remove.length) await tx.rolePermission.deleteMany({ where: { roleId: role.id, permission: { code: { in: plan.remove } } } });
    if (plan.add.length) await tx.rolePermission.createMany({ data: plan.add.map((p) => ({ roleId: role.id, permissionId: perms.get(p)! })), skipDuplicates: true });
    await audit(null, { action: "rbac.role_migrated", entityType: "Role", entityId: role.id, before: plan.current, after: plan.proposed, reason: opts.reason ?? "Controlled RBAC migration" }, tx);
  });
  const users = await prisma.user.findMany({ where: { roleAssignments: { some: { revokedAt: null, role: { code: roleCode } } } }, select: { id: true } });
  for (const u of users) await revokeAllUserSessions(u.id, "roles_changed");
  return { ...plan, sessionsRevokedFor: users.length };
}

/** Explicit account mapping: grants `roleCode` to an existing user (never creates users, never touches passwords). */
export async function grantRoleToUser(username: string, roleCode: string, opts: { reason?: string } = {}) {
  const user = await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" } }, include: { roleAssignments: { where: { revokedAt: null }, include: { role: true } } } });
  if (!user) throw conflict(`User ${username} does not exist`, undefined, "USER_UNKNOWN");
  const role = await prisma.role.findUnique({ where: { code: roleCode } });
  if (!role) throw conflict(`Role ${roleCode} does not exist`, undefined, "ROLE_UNKNOWN");
  const held = user.roleAssignments.map((a) => a.role.code);
  if (held.includes(roleCode)) return { username: user.username, roles: held, changed: false };
  assertRoleCombination([...held, roleCode]);
  await prisma.$transaction(async (tx) => {
    await tx.userRoleAssignment.create({ data: { userId: user.id, roleId: role.id } });
    await audit(null, { action: "rbac.role_granted", entityType: "User", entityId: user.id, before: held, after: [...held, roleCode], reason: opts.reason ?? "Controlled RBAC migration (explicit owner mapping)" }, tx);
  });
  await revokeAllUserSessions(user.id, "roles_changed");
  return { username: user.username, roles: [...held, roleCode], changed: true };
}

/**
 * Ends (revokes, never deletes) one active role assignment. History stays in UserRoleAssignment (`revokedAt`) and the
 * audit trail. Refuses to leave an account without any role, and — through the Super-Admin guard — to remove the last Super Admin.
 */
export async function revokeRoleFromUser(username: string, roleCode: string, opts: { reason?: string } = {}) {
  const user = await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" } }, include: { roleAssignments: { where: { revokedAt: null }, include: { role: true } } } });
  if (!user) throw conflict(`User ${username} does not exist`, undefined, "USER_UNKNOWN");
  const held = user.roleAssignments.map((a) => a.role.code);
  if (!held.includes(roleCode)) return { username: user.username, roles: held, changed: false };
  if (held.length === 1) throw conflict("Refusing to leave the account without any role; grant the replacement role first", undefined, "WOULD_LEAVE_NO_ROLE");
  if (roleCode === "SUPER_ADMIN") await assertNotLastSuperAdmin(user.id);
  const remaining = held.filter((c) => c !== roleCode);
  await prisma.$transaction(async (tx) => {
    await tx.userRoleAssignment.updateMany({ where: { userId: user.id, revokedAt: null, role: { code: roleCode } }, data: { revokedAt: new Date() } });
    await audit(null, { action: "rbac.role_revoked", entityType: "User", entityId: user.id, before: held, after: remaining, reason: opts.reason ?? "Controlled RBAC migration (explicit owner mapping)" }, tx);
  });
  await revokeAllUserSessions(user.id, "roles_changed");
  return { username: user.username, roles: remaining, changed: true };
}
