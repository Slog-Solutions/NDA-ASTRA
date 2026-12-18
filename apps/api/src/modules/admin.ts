import { Router } from "express";
import { z } from "zod";
import { ALL_PERMISSIONS, PERMISSIONS } from "@nda/permissions";
import { prisma } from "../db.js";
import { asyncHandler, badRequest, conflict, forbidden, notFound, pageQuery, paged, parse } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { generateTemporaryPassword, hashPassword } from "../security/password.js";
import { revokeAllUserSessions, revokeSession } from "../security/session.js";
import { ipInCidr } from "../security/network.js";
import { RESULT_AUDIT_ENTITY_TYPES, isResultSetting } from "../services/auditScope.js";
import { assertNotLastSuperAdmin, assertRoleCombination } from "../services/roleGuard.js";

export const adminRouter = Router();

const userSelect = {
  id: true, username: true, employeeId: true, displayName: true, email: true, status: true, mustChangePassword: true,
  lastLoginAt: true, createdAt: true, isDemo: true,
  roleAssignments: { where: { revokedAt: null }, select: { id: true, role: { select: { code: true, name: true } } } },
  faculty: { select: { id: true } },
} as const;

// ── Users ───────────────────────────────────────────────────────────────
adminRouter.get(
  "/users",
  requirePermission("users.read"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ status: z.string().optional() }), req.query);
    const where: any = {};
    if (q.q) where.OR = [{ username: { contains: q.q, mode: "insensitive" } }, { displayName: { contains: q.q, mode: "insensitive" } }];
    if (q.status) where.status = q.status;
    const [items, total] = await Promise.all([
      prisma.user.findMany({ where, select: userSelect, orderBy: { username: "asc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.user.count({ where }),
    ]);
    res.json(paged(items, total, q.page, q.pageSize));
  }),
);

/** A role can only be granted by someone who already holds every permission it contains (no privilege escalation). */
async function assertCanGrantRoles(req: import("express").Request, roleCodes: string[]) {
  const roles = await prisma.role.findMany({ where: { code: { in: roleCodes } }, include: { permissions: { include: { permission: true } } } });
  if (roles.length !== new Set(roleCodes).size) throw badRequest("Unknown role code");
  for (const r of roles) {
    const missing = r.permissions.map((p) => p.permission.code).filter((c) => !req.auth!.permissions.has(c));
    if (missing.length) throw forbidden(`You cannot grant the ${r.code} role because it contains permissions you do not hold`);
  }
  return roles;
}

adminRouter.post(
  "/users",
  requirePermission("users.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(
      z.object({
        username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/, "3-40 chars: letters, digits . _ -"),
        displayName: z.string().trim().min(1).max(120),
        employeeId: z.string().trim().max(40).optional(),
        email: z.string().email().optional(),
        roleCodes: z.array(z.string()).default([]),
      }),
      req.body,
    );
    if (b.roleCodes.length) {
      if (!req.auth!.permissions.has("roles.assign")) throw forbidden("Assigning roles requires the roles.assign permission");
    }
    assertRoleCombination(b.roleCodes);
    const roles = b.roleCodes.length ? await assertCanGrantRoles(req, b.roleCodes) : [];
    const temp = generateTemporaryPassword();
    const user = await prisma.$transaction(async (tx) => {
      if (await tx.user.findFirst({ where: { username: { equals: b.username, mode: "insensitive" } } })) throw conflict("Username already exists", undefined, "DUPLICATE");
      const u = await tx.user.create({
        data: {
          username: b.username, displayName: b.displayName, employeeId: b.employeeId, email: b.email,
          passwordHash: await hashPassword(temp), mustChangePassword: true, status: "PENDING_PASSWORD_CHANGE", passwordChangedAt: new Date(),
          roleAssignments: { create: roles.map((r) => ({ roleId: r.id, createdById: req.auth!.userId })) },
        },
        select: userSelect,
      });
      await audit(req, { action: "user.created", entityType: "User", entityId: u.id, after: { username: u.username, roles: b.roleCodes } }, tx);
      return u;
    });
    // The temporary password is shown exactly once and is never stored in clear or logged.
    res.status(201).json({ user, temporaryPassword: temp });
  }),
);

adminRouter.patch(
  "/users/:id",
  requirePermission("users.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ displayName: z.string().trim().min(1).max(120).optional(), employeeId: z.string().trim().max(40).nullable().optional(), email: z.string().email().nullable().optional() }), req.body);
    const u = await prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id: req.params.id! }, select: userSelect });
      if (!before) throw notFound("User not found");
      const after = await tx.user.update({ where: { id: before.id }, data: b, select: userSelect });
      await audit(req, { action: "user.updated", entityType: "User", entityId: before.id, before, after }, tx);
      return after;
    });
    res.json(u);
  }),
);

adminRouter.post(
  "/users/:id/status",
  requirePermission("users.manage"),
  asyncHandler(async (req, res) => {
    const { status, reason } = parse(z.object({ status: z.enum(["ACTIVE", "DISABLED"]), reason: z.string().trim().min(3).max(300) }), req.body);
    if (req.params.id === req.auth!.userId) throw forbidden("You cannot change your own account status");
    const u = await prisma.$transaction(async (tx) => {
      const cur = await tx.user.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("User not found");
      if (status === "DISABLED") await assertNotLastSuperAdmin(cur.id, tx);
      const u = await tx.user.update({ where: { id: cur.id }, data: { status, failedLoginCount: 0 }, select: userSelect });
      await audit(req, { action: status === "DISABLED" ? "user.disabled" : "user.reactivated", entityType: "User", entityId: cur.id, before: { status: cur.status }, after: { status }, reason }, tx);
      return u;
    });
    if (status === "DISABLED") await revokeAllUserSessions(req.params.id!, "account_disabled");
    res.json(u);
  }),
);

adminRouter.post(
  "/users/:id/reset-credentials",
  requirePermission("users.reset_credentials"),
  asyncHandler(async (req, res) => {
    const temp = generateTemporaryPassword();
    await prisma.$transaction(async (tx) => {
      const cur = await tx.user.findUnique({ where: { id: req.params.id! } });
      if (!cur) throw notFound("User not found");
      await tx.user.update({ where: { id: cur.id }, data: { passwordHash: await hashPassword(temp), mustChangePassword: true, status: "PENDING_PASSWORD_CHANGE", failedLoginCount: 0 } });
      await audit(req, { action: "user.credentials_reset", entityType: "User", entityId: cur.id }, tx);
    });
    await revokeAllUserSessions(req.params.id!, "credentials_reset");
    res.json({ temporaryPassword: temp });
  }),
);

adminRouter.put(
  "/users/:id/roles",
  requirePermission("roles.assign"),
  asyncHandler(async (req, res) => {
    const { roleCodes } = parse(z.object({ roleCodes: z.array(z.string()) }), req.body);
    if (req.params.id === req.auth!.userId) throw forbidden("You cannot change your own roles");
    assertRoleCombination(roleCodes);
    const roles = roleCodes.length ? await assertCanGrantRoles(req, roleCodes) : [];
    const u = await prisma.$transaction(async (tx) => {
      const cur = await tx.user.findUnique({ where: { id: req.params.id! }, select: userSelect });
      if (!cur) throw notFound("User not found");
      if (!roleCodes.includes("SUPER_ADMIN")) await assertNotLastSuperAdmin(cur.id, tx);
      await tx.userRoleAssignment.updateMany({ where: { userId: cur.id, revokedAt: null }, data: { revokedAt: new Date() } });
      for (const r of roles) await tx.userRoleAssignment.create({ data: { userId: cur.id, roleId: r.id, createdById: req.auth!.userId } });
      const after = await tx.user.findUnique({ where: { id: cur.id }, select: userSelect });
      await audit(req, { action: "user.roles_changed", entityType: "User", entityId: cur.id, before: cur.roleAssignments.map((r) => r.role.code), after: roleCodes }, tx);
      return after;
    });
    // permissions changed → force re-evaluation by ending other sessions
    await revokeAllUserSessions(req.params.id!, "roles_changed");
    res.json(u);
  }),
);

/**
 * Every currently valid session (for the Security & Sessions screen). Never exposes the cookie token, its hash or the
 * CSRF token. `current` marks the caller's own session so the UI can warn before it is revoked.
 */
adminRouter.get(
  "/sessions",
  requirePermission("sessions.manage"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery, req.query);
    const now = new Date();
    const where = { revokedAt: null, expiresAt: { gt: now }, absoluteExpiresAt: { gt: now } };
    const [rows, total] = await Promise.all([
      prisma.session.findMany({
        where, orderBy: { lastSeenAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true, absoluteExpiresAt: true, ip: true, userAgent: true, user: { select: { id: true, username: true, displayName: true, roleAssignments: { where: { revokedAt: null }, select: { role: { select: { code: true } } } } } } },
      }),
      prisma.session.count({ where }),
    ]);
    const items = rows.map((s) => ({
      id: s.id, userId: s.user.id, username: s.user.username, displayName: s.user.displayName, roles: s.user.roleAssignments.map((r) => r.role.code),
      ip: s.ip, userAgent: s.userAgent?.slice(0, 160) ?? null, createdAt: s.createdAt, lastSeenAt: s.lastSeenAt, expiresAt: s.expiresAt, absoluteExpiresAt: s.absoluteExpiresAt,
      current: s.id === req.auth!.sessionId,
    }));
    res.json(paged(items, total, q.page, q.pageSize));
  }),
);

adminRouter.get(
  "/users/:id/sessions",
  requirePermission("sessions.manage"),
  asyncHandler(async (req, res) => {
    const items = await prisma.session.findMany({ where: { userId: req.params.id!, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, createdAt: true, lastSeenAt: true, ip: true, userAgent: true }, orderBy: { createdAt: "desc" } });
    res.json({ items });
  }),
);

adminRouter.post(
  "/sessions/:id/revoke",
  requirePermission("sessions.manage"),
  asyncHandler(async (req, res) => {
    const s = await prisma.session.findUnique({ where: { id: req.params.id! } });
    if (!s) throw notFound();
    await revokeSession(s.id, "admin_revoked");
    await audit(req, { action: "session.revoked", entityType: "Session", entityId: s.id, after: { userId: s.userId } });
    res.json({ ok: true });
  }),
);

// ── Roles & permission matrix ───────────────────────────────────────────
adminRouter.get(
  "/roles",
  requireAnyPermission("users.read", "roles.manage"),
  asyncHandler(async (_req, res) => {
    const roles = await prisma.role.findMany({ orderBy: { code: "asc" }, include: { permissions: { include: { permission: { select: { code: true } } } }, _count: { select: { assignments: { where: { revokedAt: null } } } } } });
    res.json({
      permissions: ALL_PERMISSIONS.map((c) => ({ code: c, description: PERMISSIONS[c] })),
      roles: roles.map((r) => ({ id: r.id, code: r.code, name: r.name, description: r.description, users: r._count.assignments, permissions: r.permissions.map((p) => p.permission.code) })),
    });
  }),
);

adminRouter.put(
  "/roles/:id/permissions",
  requirePermission("roles.manage"),
  asyncHandler(async (req, res) => {
    const { permissions, reason } = parse(z.object({ permissions: z.array(z.string()), reason: z.string().trim().min(5).max(300) }), req.body);
    const bad = permissions.filter((p) => !(ALL_PERMISSIONS as string[]).includes(p));
    if (bad.length) throw badRequest("Unknown permissions", bad);
    await prisma.$transaction(async (tx) => {
      const role = await tx.role.findUnique({ where: { id: req.params.id! }, include: { permissions: { include: { permission: true } } } });
      if (!role) throw notFound("Role not found");
      if (role.code === "SUPER_ADMIN") throw conflict("The SUPER_ADMIN role always holds every permission and cannot be edited", undefined, "ROLE_FIXED");
      const before = role.permissions.map((p) => p.permission.code);
      const perms = await tx.permission.findMany({ where: { code: { in: permissions } } });
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      await tx.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })) });
      await audit(req, { action: "role.permissions_changed", entityType: "Role", entityId: role.id, before, after: permissions, reason }, tx);
    });
    res.json({ ok: true });
  }),
);

// ── Audit log ───────────────────────────────────────────────────────────
adminRouter.get(
  "/audit-events",
  requireAnyPermission("audit.read", "audit.read_results"),
  asyncHandler(async (req, res) => {
    const q = parse(pageQuery.extend({ action: z.string().optional(), entityType: z.string().optional(), entityId: z.string().optional(), actorId: z.string().optional() }), req.query);
    const where: any = {};
    const scopedOnly = !req.auth!.permissions.has("audit.read");
    if (scopedOnly) where.entityType = { in: [...RESULT_AUDIT_ENTITY_TYPES] };
    if (q.action) where.action = { startsWith: q.action };
    if (q.entityType) where.entityType = scopedOnly ? ((RESULT_AUDIT_ENTITY_TYPES as readonly string[]).includes(q.entityType) ? q.entityType : "__none__") : q.entityType;
    if (q.entityId) where.entityId = q.entityId;
    if (q.actorId) where.actorId = q.actorId;
    if (q.q) where.OR = [{ actorUsername: { contains: q.q, mode: "insensitive" } }, { action: { contains: q.q, mode: "insensitive" } }, { reason: { contains: q.q, mode: "insensitive" } }];
    const [items, total] = await Promise.all([
      prisma.auditEvent.findMany({ where, orderBy: { at: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.auditEvent.count({ where }),
    ]);
    res.json(paged(items, total, q.page, q.pageSize));
  }),
);

// ── Network rules ───────────────────────────────────────────────────────
adminRouter.get(
  "/network-rules",
  requirePermission("network.manage"),
  asyncHandler(async (_req, res) => res.json({ items: await prisma.trustedNetworkRule.findMany({ orderBy: { createdAt: "asc" } }) })),
);

adminRouter.post(
  "/network-rules",
  requirePermission("network.manage"),
  asyncHandler(async (req, res) => {
    const b = parse(z.object({ cidr: z.string().regex(/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/, "IPv4 address or CIDR, e.g. 10.20.0.0/16"), label: z.string().max(100).optional() }), req.body);
    // Lock-out guard: the admin adding the first rule must stay inside it.
    const existing = await prisma.trustedNetworkRule.count({ where: { active: true } });
    if (existing === 0 && req.ip && !ipInCidr(req.ip, b.cidr))
      throw conflict("This first rule would exclude your own address and lock you out. Add a rule that includes your current network first.", { yourIp: req.ip }, "SELF_LOCKOUT");
    const r = await prisma.$transaction(async (tx) => {
      const c = await tx.trustedNetworkRule.create({ data: { ...b, createdById: req.auth!.userId } });
      await audit(req, { action: "network_rule.created", entityType: "TrustedNetworkRule", entityId: c.id, after: c }, tx);
      return c;
    });
    res.status(201).json(r);
  }),
);

adminRouter.delete(
  "/network-rules/:id",
  requirePermission("network.manage"),
  asyncHandler(async (req, res) => {
    await prisma.$transaction(async (tx) => {
      const r = await tx.trustedNetworkRule.update({ where: { id: req.params.id! }, data: { active: false } });
      await audit(req, { action: "network_rule.deactivated", entityType: "TrustedNetworkRule", entityId: r.id, before: r }, tx);
    });
    res.json({ ok: true });
  }),
);

// ── System settings & status ────────────────────────────────────────────
adminRouter.get(
  "/settings",
  requireAnyPermission("settings.manage", "settings.results"),
  asyncHandler(async (req, res) => {
    const all = await prisma.systemSetting.findMany({ orderBy: { key: "asc" } });
    res.json({ items: req.auth!.permissions.has("settings.manage") ? all : all.filter((s) => isResultSetting(s.key)) });
  }),
);

adminRouter.put(
  "/settings/:key",
  requireAnyPermission("settings.manage", "settings.results"),
  asyncHandler(async (req, res) => {
    if (!req.auth!.permissions.has("settings.manage") && !isResultSetting(req.params.key!)) throw forbidden("This setting needs the general settings.manage permission");
    const { value } = parse(z.object({ value: z.union([z.boolean(), z.number(), z.string(), z.null(), z.array(z.string()), z.record(z.string(), z.string())]) }), req.body);
    const s = await prisma.$transaction(async (tx) => {
      const before = await tx.systemSetting.findUnique({ where: { key: req.params.key! } });
      if (!before) throw notFound("Unknown setting");
      const after = await tx.systemSetting.update({ where: { key: before.key }, data: { value: value as never, updatedById: req.auth!.userId } });
      await audit(req, { action: "setting.changed", entityType: "SystemSetting", entityId: before.key, before: before.value, after: value }, tx);
      return after;
    });
    res.json(s);
  }),
);

adminRouter.get(
  "/system/status",
  requireAnyPermission("system.diagnostics", "settings.manage"),
  asyncHandler(async (_req, res) => {
    const t0 = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const [users, cadets, openSessions, audits] = await Promise.all([
      prisma.user.count(),
      prisma.cadet.count(),
      prisma.session.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
      prisma.auditEvent.count(),
    ]);
    res.json({ version: "0.1.0-foundation", node: process.version, uptimeSeconds: Math.round(process.uptime()), database: { ok: true, latencyMs: Date.now() - t0 }, counts: { users, cadets, openSessions, auditEvents: audits } });
  }),
);
