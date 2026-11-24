import type { NextFunction, Request, RequestHandler, Response } from "express";
import crypto from "node:crypto";
import { env } from "../config/env.js";
import { forbidden, HttpError, unauthorized } from "../http.js";
import { loadAuth, SESSION_COOKIE } from "../security/session.js";
import { securityEvent } from "../services/audit.js";
import type { Permission } from "@nda/permissions";

export const requestId: RequestHandler = (req, res, next) => {
  req.rid = (req.get("x-request-id")?.slice(0, 64)) || crypto.randomUUID();
  res.setHeader("x-request-id", req.rid);
  next();
};

/** Attach req.auth if a valid session cookie is present. Does not reject. */
export const attachAuth: RequestHandler = async (req, _res, next) => {
  try {
    const ctx = await loadAuth(req.cookies?.[SESSION_COOKIE]);
    if (ctx) req.auth = ctx;
    next();
  } catch (e) {
    next(e);
  }
};

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/** CSRF: Origin must match APP_ORIGIN and the per-session token must be echoed in X-CSRF-Token. */
export const csrfProtect: RequestHandler = (req, _res, next) => {
  if (SAFE.has(req.method)) return next();
  const origin = req.get("origin");
  if (origin && origin !== env.APP_ORIGIN) {
    void securityEvent("csrf.origin_mismatch", { ip: req.ip, severity: "WARN", userId: req.auth?.userId });
    return next(forbidden("Cross-origin request rejected"));
  }
  if (req.auth) {
    const t = req.get("x-csrf-token");
    if (!t || t.length !== req.auth.csrfToken.length || !crypto.timingSafeEqual(Buffer.from(t), Buffer.from(req.auth.csrfToken))) {
      return next(forbidden("Missing or invalid CSRF token"));
    }
  }
  next();
};

/** Valid session only (used by /auth endpoints, which must work during a forced password change). */
export const requireSession: RequestHandler = (req, _res, next) => {
  if (!req.auth) return next(unauthorized());
  next();
};

/** Valid session AND no pending forced password change. Guards every business route. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.auth) return next(unauthorized());
  if (req.auth.mustChangePassword) {
    return next(new HttpError(403, "PASSWORD_CHANGE_REQUIRED", "You must change your password before continuing"));
  }
  next();
};

/** User must hold ALL listed permissions. Record-level scope is enforced separately in policies/. */
export const requirePermission =
  (...perms: Permission[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.auth) return next(unauthorized());
    const missing = perms.filter((p) => !req.auth!.permissions.has(p));
    if (missing.length) {
      void securityEvent("authz.denied", { userId: req.auth.userId, ip: req.ip, severity: "WARN", detail: { path: req.originalUrl, missing } });
      return next(forbidden());
    }
    next();
  };

/** User must hold at least one of the listed permissions. */
export const requireAnyPermission =
  (...perms: Permission[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.auth) return next(unauthorized());
    if (!perms.some((p) => req.auth!.permissions.has(p))) return next(forbidden());
    next();
  };

export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};

export function notFoundHandler(_req: Request, res: Response, _next: NextFunction) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
}
