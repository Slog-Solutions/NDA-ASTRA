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
    const { username, password } = parse(z.object({ username: z.string().trim().min(1).max(100), password: z.string().min(1).max(256) }), req.body);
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
