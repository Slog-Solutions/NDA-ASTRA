import type { CookieOptions, Request, Response } from "express";
import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { randomToken, sha256 } from "./crypto.js";
import type { AuthContext } from "../types.js";

export const SESSION_COOKIE = "nda_sid";

export const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: "lax",
  path: "/",
});

export async function createSession(userId: string, req: Request, res: Response) {
  const token = randomToken(32);
  const now = Date.now();
  await prisma.session.create({
    data: {
      tokenHash: sha256(token),
      csrfToken: randomToken(24),
      userId,
      expiresAt: new Date(now + env.SESSION_IDLE_MINUTES * 60_000),
      absoluteExpiresAt: new Date(now + env.SESSION_ABSOLUTE_HOURS * 3_600_000),
      ip: req.ip,
      userAgent: req.get("user-agent")?.slice(0, 250),
    },
  });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: env.SESSION_ABSOLUTE_HOURS * 3_600_000 });
}

export async function revokeSession(sessionId: string, reason: string) {
  await prisma.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: reason } });
}

export async function revokeAllUserSessions(userId: string, reason: string, exceptSessionId?: string) {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
    data: { revokedAt: new Date(), revokeReason: reason },
  });
}

/** Resolve the cookie to an AuthContext, sliding the idle window. Returns null if invalid/expired. */
export async function loadAuth(token: string | undefined): Promise<AuthContext | null> {
  if (!token) return null;
  const now = new Date();
  const s = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      user: {
        include: {
          faculty: { select: { id: true } },
          roleAssignments: {
            where: { revokedAt: null },
            include: { role: { include: { permissions: { include: { permission: true } } } } },
          },
        },
      },
    },
  });
  if (!s || s.revokedAt || s.expiresAt < now || s.absoluteExpiresAt < now) return null;
  if (s.user.status === "DISABLED" || s.user.status === "LOCKED") return null;

  // slide idle window (cap at absolute expiry); throttle writes to once per minute
  if (now.getTime() - s.lastSeenAt.getTime() > 60_000) {
    const next = new Date(Math.min(now.getTime() + env.SESSION_IDLE_MINUTES * 60_000, s.absoluteExpiresAt.getTime()));
    await prisma.session.update({ where: { id: s.id }, data: { lastSeenAt: now, expiresAt: next } });
  }

  const permissions = new Set<string>();
  const roles = new Set<string>();
  for (const a of s.user.roleAssignments) {
    roles.add(a.role.code);
    for (const rp of a.role.permissions) permissions.add(rp.permission.code);
  }
  return {
    userId: s.user.id,
    username: s.user.username,
    displayName: s.user.displayName,
    sessionId: s.id,
    csrfToken: s.csrfToken,
    roles: [...roles],
    permissions,
    mustChangePassword: s.user.mustChangePassword || s.user.status === "PENDING_PASSWORD_CHANGE",
    facultyId: s.user.faculty?.id ?? null,
  };
}
