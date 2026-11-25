import express, { type Router } from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { requestId, attachAuth, csrfProtect, notFoundHandler, requireAuth, noStore } from "./middleware/index.js";
import { errorHandler } from "./http.js";
import { authRouter } from "./modules/auth.js";
import { adminRouter } from "./modules/admin.js";
import { cadetsRouter } from "./modules/cadets.js";
import { cadetImportRouter, cadetMediaRouter, portalAdminRouter, portalRouter } from "./modules/cadetExtras.js";
import { facultyRouter } from "./modules/faculty.js";
import { examinationsRouter } from "./modules/examinations.js";
import { marksRouter, locksRouter } from "./modules/marks.js";
import { mastersRouter } from "./modules/masters.js";
import { resultsRouter, policiesRouter } from "./modules/results.js";
import { moderationRouter, resultsExtraRouter } from "./modules/moderation.js";
import { reportsRouter } from "./modules/reports.js";
import { documentsRouter } from "./modules/documents.js";
import { backupsRouter, facultyLoginRouter, integrationsRouter } from "./modules/operations.js";
import { dashboardRouter } from "./modules/dashboard.js";

/** Every API is served at /api/v1 (canonical) and /api (alias used by the current web client). */
const BASES = ["/api/v1", "/api"] as const;

export function createApp() {
  const app = express();

  // SECURITY: only trust X-Forwarded-For behind our nginx; otherwise clients could spoof req.ip
  // and defeat network rules / lockout.
  app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);
  app.disable("x-powered-by");
  app.use(noStore);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(requestId);
  app.use(attachAuth);
  app.use(csrfProtect);

  app.get(["/api/health", "/api/v1/health"], (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  const mount = (path: string, ...routers: Router[]) => {
    for (const b of BASES) app.use(b + path, ...routers);
  };

  // Auth endpoints work during a forced password change; everything after the guard does not.
  mount("/auth", authRouter);
  // SECURITY: every business route requires a session with no pending password change.
  for (const b of BASES) app.use(b, requireAuth);

  mount("/admin", adminRouter, backupsRouter, integrationsRouter);
  mount("/cadets", cadetImportRouter, cadetMediaRouter, portalAdminRouter, cadetsRouter);
  mount("/faculty", facultyLoginRouter, facultyRouter);
  mount("/examinations", examinationsRouter);
  mount("/marks", marksRouter);
  mount("/locks", locksRouter);
  mount("/masters", mastersRouter);
  mount("/results", resultsExtraRouter, resultsRouter); // extras first so /publications etc. beat /:id
  mount("/policies", policiesRouter);
  mount("/moderation", moderationRouter);
  mount("/reports", reportsRouter);
  mount("/documents", documentsRouter);
  mount("/portal", portalRouter);
  mount("/dashboard", dashboardRouter);
  mount("/notifications", dashboardRouter);
  mount("/search", dashboardRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
