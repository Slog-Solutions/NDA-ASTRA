import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { asyncHandler, HttpError, parse, unauthorized } from "../http.js";
import { requireSession, noStore } from "../middleware/index.js";
import { dummyVerify, hashPassword, passwordProblems, verifyPassword } from "../security/password.js";
import { cookieOptions, createSession, revokeAllUserSessions, revokeSession, SESSION_COOKIE } from "../security/session.js";
import { isNetworkAllowed } from "../security/network.js";
import { audit, securityEvent } from "../services/audit.js";

export const authRouter = Router();
authRouter.use(noStore);

const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: env.LOGIN_RATE_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many requests. Please wait and try again." } },
});

const GENERIC = "Invalid username or password";
const CADET_GENERIC = "The details entered could not be verified";

/** Portal a staff sign-in is made through. STAFF = specialised roles (faculty, exam, authorities) with no dedicated portal. */
export const STAFF_PORTALS = ["SUPER_ADMIN", "INSTRUCTOR_ADMIN", "RESULT_ADMIN", "STAFF"] as const;
const PRIMARY_PORTAL_ROLES = ["SUPER_ADMIN", "INSTRUCTOR_ADMIN", "RESULT_ADMIN"];

async function activeRoleCodes(userId: string): Promise<string[]> {
  const rows = await prisma.userRoleAssignment.findMany({ where: { userId, revokedAt: null }, include: { role: { select: { code: true } } } });
  return rows.map((r) => r.role.code);
}

/** Server-side decision: may an account with these roles sign in through the selected portal? */
export function portalAllows(portal: (typeof STAFF_PORTALS)[number], roles: string[]): boolean {
  if (roles.includes("CADET")) return false; // cadets never sign in through the staff form
  if (portal === "STAFF") return !roles.some((r) => PRIMARY_PORTAL_ROLES.includes(r));
  return roles.includes(portal);
}

/** Parse DD-MM-YYYY (also DD/MM/YYYY) or ISO YYYY-MM-DD into a strict calendar triple; no timezone involved. */
export function parseDobParts(raw: string): { y: number; m: number; d: number } | null {
  const t = raw.trim();
  let y: number, m: number, d: number;
  let x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
  if (x) { d = +x[1]!; m = +x[2]!; y = +x[3]!; }
  else if ((x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) { y = +x[1]!; m = +x[2]!; d = +x[3]!; }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return { y, m, d };
}

function mePayload(req: import("express").Request) {
  const a = req.auth!;
  return {
    user: { id: a.userId, username: a.username, displayName: a.displayName, roles: a.roles, facultyId: a.facultyId },
    permissions: [...a.permissions],
    mustChangePassword: a.mustChangePassword,
    csrfToken: a.csrfToken,
  };
}

authRouter.post(
  "/login",
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { username, password, portal } = parse(z.object({ username: z.string().trim().min(1).max(100), password: z.string().min(1).max(256), portal: z.enum(STAFF_PORTALS).optional() }), req.body);
    const uname = username.toLowerCase();

    if (!(await isNetworkAllowed(req.ip))) {
      await securityEvent("login.network_denied", { ip: req.ip, severity: "WARN", detail: { username: uname } });
      throw new HttpError(403, "NETWORK_DENIED", "Sign-in is not permitted from this network location");
    }

    // Lockout is keyed on the submitted username so it works identically for unknown usernames.
    const since = new Date(Date.now() - env.LOGIN_LOCK_MINUTES * 60_000);
    const lastOk = await prisma.loginAttempt.findFirst({ where: { username: uname, success: true, createdAt: { gte: since } }, orderBy: { createdAt: "desc" } });
    const fails = await prisma.loginAttempt.count({
      where: { username: uname, success: false, createdAt: { gte: lastOk?.createdAt ?? since } },
    });
    if (fails >= env.LOGIN_MAX_FAILURES) {
      await securityEvent("login.locked_out", { ip: req.ip, severity: "WARN", detail: { username: uname } });
      throw new HttpError(429, "ACCOUNT_LOCKED", `Too many failed attempts. Try again in ${env.LOGIN_LOCK_MINUTES} minutes or contact the administrator.`);
    }

    // Sign in with username OR official/employee ID (both unique; both case-insensitive)
    const user = await prisma.user.findFirst({ where: { OR: [{ username: { equals: uname, mode: "insensitive" } }, { employeeId: { equals: username, mode: "insensitive" } }] } });
    let ok = false;
    if (user) ok = (await verifyPassword(user.passwordHash, password)) && user.status !== "DISABLED" && user.status !== "LOCKED";
    else await dummyVerify(password);

    await prisma.loginAttempt.create({ data: { username: uname, ip: req.ip, success: ok, reason: ok ? null : user ? "bad_credentials_or_disabled" : "unknown_user" } });
    if (!ok || !user) {
      if (user) await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: { increment: 1 } } });
      throw new HttpError(401, "INVALID_CREDENTIALS", GENERIC);
    }

    // The selected portal is only a request; the server decides from the account's real roles.
    // A mismatch (or any cadet account on the staff form) ends here: no session is created.
    const roleCodes = await activeRoleCodes(user.id);
    if (roleCodes.includes("CADET") || (portal && !portalAllows(portal, roleCodes))) {
      await securityEvent("login.portal_mismatch", { userId: user.id, ip: req.ip, severity: "WARN", detail: { portal: portal ?? null } });
      throw new HttpError(403, "PORTAL_MISMATCH", "This account is not authorised for the selected portal. Choose the portal that matches your account.");
    }

    const previousLogin = user.lastLoginAt;
    await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lastLoginAt: new Date(), lastLoginIp: req.ip } });
    // Session rotation: any presented old cookie is dead after a fresh login.
    const old = req.cookies?.[SESSION_COOKIE];
    if (old && req.auth) await revokeSession(req.auth.sessionId, "rotated_on_login");
    await createSession(user.id, req, res);
    await securityEvent("login.success", { userId: user.id, ip: req.ip });

    res.status(200).json({ ok: true, previousLogin });
  }),
);

/**
 * Cadet sign-in: Academy Number + date of birth, verified against the cadet record. The DOB is never stored as a
 * password and never echoed. Only cadets an administrator has enabled for the portal (linked CADET account) can sign in.
 * The result access key remains a separate, later step before any result is disclosed.
 */
authRouter.post(
  "/cadet-login",
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { academyNumber, dateOfBirth } = parse(z.object({ academyNumber: z.string().trim().min(1).max(40), dateOfBirth: z.string().trim().min(6).max(12) }), req.body);
    const acad = academyNumber.replace(/\s+/g, "").toUpperCase();
    const key = `cadet:${acad.toLowerCase()}`.slice(0, 100);

    if (!(await isNetworkAllowed(req.ip))) {
      await securityEvent("cadet_login.network_denied", { ip: req.ip, severity: "WARN" });
      throw new HttpError(403, "NETWORK_DENIED", "Sign-in is not permitted from this network location");
    }
    const since = new Date(Date.now() - env.LOGIN_LOCK_MINUTES * 60_000);
    const lastOk = await prisma.loginAttempt.findFirst({ where: { username: key, success: true, createdAt: { gte: since } }, orderBy: { createdAt: "desc" } });
    const fails = await prisma.loginAttempt.count({ where: { username: key, success: false, createdAt: { gte: lastOk?.createdAt ?? since } } });
    if (fails >= env.LOGIN_MAX_FAILURES) {
      await securityEvent("cadet_login.locked_out", { ip: req.ip, severity: "WARN" });
      throw new HttpError(429, "ACCOUNT_LOCKED", `Too many failed attempts. Try again in ${env.LOGIN_LOCK_MINUTES} minutes or contact the administrator.`);
    }

    const parts = parseDobParts(dateOfBirth);
    const cadet = await prisma.cadet.findFirst({
      where: { academyNumber: { equals: acad, mode: "insensitive" } },
      select: { dateOfBirth: true, userId: true, user: { select: { id: true, status: true } } },
    });
    const dob = cadet?.dateOfBirth;
    const dobOk = !!(parts && dob && dob.getUTCFullYear() === parts.y && dob.getUTCMonth() === parts.m - 1 && dob.getUTCDate() === parts.d);
    let ok = false;
    if (cadet && dobOk && cadet.user && cadet.user.status !== "DISABLED" && cadet.user.status !== "LOCKED") {
      const roles = await activeRoleCodes(cadet.user.id);
      ok = roles.length === 1 && roles[0] === "CADET";
    }
    await prisma.loginAttempt.create({ data: { username: key, ip: req.ip, success: ok, reason: ok ? null : "cadet_unverified" } });
    if (!ok || !cadet?.user) throw new HttpError(401, "INVALID_CREDENTIALS", CADET_GENERIC);

    await prisma.user.update({ where: { id: cadet.user.id }, data: { failedLoginCount: 0, lastLoginAt: new Date(), lastLoginIp: req.ip } });
    const old = req.cookies?.[SESSION_COOKIE];
    if (old && req.auth) await revokeSession(req.auth.sessionId, "rotated_on_login");
    await createSession(cadet.user.id, req, res);
    await securityEvent("cadet_login.success", { userId: cadet.user.id, ip: req.ip });
    res.status(200).json({ ok: true });
  }),
);

authRouter.get("/me", requireSession, (req, res) => {
  res.json(mePayload(req));
});

authRouter.post(
  "/logout",
  asyncHandler(async (req, res) => {
    if (req.auth) {
      await revokeSession(req.auth.sessionId, "logout");
      await securityEvent("logout", { userId: req.auth.userId, ip: req.ip });
    }
    res.clearCookie(SESSION_COOKIE, cookieOptions());
    res.json({ ok: true });
  }),
);

authRouter.post(
  "/change-password",
  requireSession,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = parse(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(1).max(256) }), req.body);
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user || !(await verifyPassword(user.passwordHash, currentPassword))) throw unauthorized("Current password is incorrect");
    const problems = passwordProblems(newPassword);
    if (problems.length) throw new HttpError(400, "WEAK_PASSWORD", `New password needs: ${problems.join(", ")}`);
    if (await verifyPassword(user.passwordHash, newPassword)) throw new HttpError(400, "REUSED_PASSWORD", "New password must differ from the current one");
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false, passwordChangedAt: new Date(), status: "ACTIVE" },
      });
      await audit(req, { action: "auth.password_changed", entityType: "User", entityId: user.id }, tx);
    });
    // invalidate every other session after a credential change
    await revokeAllUserSessions(user.id, "password_changed", req.auth!.sessionId);
    res.json({ ok: true });
  }),
);
