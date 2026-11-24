import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { requestId, attachAuth, csrfProtect, notFoundHandler, requireAuth, noStore } from "./middleware/index.js";
import { errorHandler } from "./http.js";
import { authRouter } from "./modules/auth.js";
import { adminRouter } from "./modules/admin.js";
import { cadetsRouter } from "./modules/cadets.js";
import { facultyRouter } from "./modules/faculty.js";
import { examinationsRouter } from "./modules/examinations.js";
import { marksRouter, locksRouter } from "./modules/marks.js";
import { mastersRouter } from "./modules/masters.js";
import { resultsRouter, policiesRouter } from "./modules/results.js";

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

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Auth endpoints work during a forced password change; everything after the guard does not.
  app.use("/api/auth", authRouter);
  app.use("/api/v1/auth", authRouter);
  // SECURITY: every business route requires a session with no pending password change.
  app.use("/api", requireAuth);

  // Mount on /api
  app.use("/api/admin", adminRouter);
  app.use("/api/cadets", cadetsRouter);
  app.use("/api/faculty", facultyRouter);
  app.use("/api/examinations", examinationsRouter);
  app.use("/api/marks", marksRouter);
  app.use("/api/locks", locksRouter);
  app.use("/api/masters", mastersRouter);
  app.use("/api/results", resultsRouter);
  app.use("/api/policies", policiesRouter);

  // Also mount on /api/v1 for API versioning compatibility
  app.use("/api/v1/admin", adminRouter);
  app.use("/api/v1/cadets", cadetsRouter);
  app.use("/api/v1/faculty", facultyRouter);
  app.use("/api/v1/examinations", examinationsRouter);
  app.use("/api/v1/marks", marksRouter);
  app.use("/api/v1/locks", locksRouter);
  app.use("/api/v1/masters", mastersRouter);
  app.use("/api/v1/results", resultsRouter);
  app.use("/api/v1/policies", policiesRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
