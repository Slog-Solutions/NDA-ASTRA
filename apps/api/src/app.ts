import express, { type Router } from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { requestId, attachAuth, csrfProtect, notFoundHandler, requireAuth, noStore } from "./middleware/index.js";
import { errorHandler } from "./http.js";
import { resultAccessRouter } from "./modules/resultAccess.js";
import { HttpError } from "./http.js";
import { authRouter } from "./modules/auth.js";
import { adminRouter } from "./modules/admin.js";
import { cadetsRouter } from "./modules/cadets.js";
import { annexuresRouter } from "./modules/annexures.js";
import { adjustmentsRouter, moderationPolicyRouter } from "./modules/moderationAdjustments.js";
import { facultyImportRouter, scheduleImportRouter, subjectImportRouter } from "./modules/bulkImports.js";
import { cadetImportRouter, cadetMediaRouter, portalAdminRouter, portalRouter } from "./modules/cadetExtras.js";
import { facultyRouter } from "./modules/faculty.js";
import { examinationsRouter } from "./modules/examinations.js";
import { marksRouter, locksRouter } from "./modules/marks.js";
import { mastersRouter } from "./modules/masters.js";
import { resultsRouter, policiesRouter } from "./modules/results.js";
import { moderationRouter, resultsExtraRouter } from "./modules/moderation.js";
import { reportsRouter } from "./modules/reports.js";
import { documentsRouter } from "./modules/documents.js";
import { backupsRouter, dashboardRouter, facultyLoginRouter, integrationsRouter } from "./modules/operations.js";
import { dashboardMetricsRouter } from "./modules/dashboardMetrics.js";
import { notificationsRouter, searchRouter } from "./modules/notifications.js";
import { allotmentRouter } from "./modules/allotment.js";
import { teachingPlanRouter } from "./modules/teachingPlan.js";
import { timetableRouter } from "./modules/timetable.js";
import { portalAcademicRouter } from "./modules/portalAcademic.js";
import { curriculumRouter, facultyClassRouter, securityEventsRouter } from "./modules/academicExtras.js";
import { marksWorkRouter } from "./modules/marksWork.js";
import { assessmentsRouter, schedulesRouter, subjectCreditsRouter, weightagesRouter } from "./modules/examinations.js";
import { examinationTypesRouter } from "./modules/masters.js";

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
  // A cadet-only session reaches nothing but its own portal: no staff endpoint is addressable, whatever its permissions.
  for (const b of BASES) {
    app.use(b, (req, _res, next) => {
      const roles = req.auth?.roles ?? [];
      if (roles.includes("CADET") && !/^\/api(\/v1)?\/(portal|health)(\/|\?|$)/.test(req.originalUrl)) return next(new HttpError(403, "CADET_BOUNDARY", "This account can only use the cadet portal"));
      next();
    });
  }

  mount("/admin", adminRouter, backupsRouter, integrationsRouter, securityEventsRouter);
  mount("/cadets", cadetImportRouter, cadetMediaRouter, portalAdminRouter, cadetsRouter);
  mount("/faculty", facultyImportRouter, marksWorkRouter, facultyLoginRouter, facultyClassRouter, facultyRouter);
  mount("/examinations", examinationsRouter);
  mount("/marks", marksRouter);
  mount("/locks", locksRouter);
  mount("/masters/subjects", subjectImportRouter);
  mount("/masters", curriculumRouter, mastersRouter);
  // resource aliases requested by the API specification (same routers, additional prefixes)
  mount("/examination-types", examinationTypesRouter);
  mount("/assessments", assessmentsRouter);
  mount("/examination-schedules", scheduleImportRouter, schedulesRouter);
  mount("/assessment-weightages", weightagesRouter);
  mount("/subject-credits", subjectCreditsRouter);
  mount("/grading-policies", policiesRouter);
  mount("/result-compilations", resultsExtraRouter, resultsRouter);
  mount("/results", resultsExtraRouter, resultsRouter); // extras first so /publications etc. beat /:id
  mount("/policies", policiesRouter);
  mount("/moderation", moderationPolicyRouter, adjustmentsRouter, moderationRouter);
  mount("/annexures", annexuresRouter);
  mount("/reports", reportsRouter);
  mount("/documents", documentsRouter);
  mount("/portal", portalAcademicRouter, portalRouter);
  mount("/teaching", teachingPlanRouter);
  mount("/timetable", timetableRouter);
  mount("/result-access", resultAccessRouter);
  mount("/dashboard", dashboardMetricsRouter, dashboardRouter);
  mount("/notifications", notificationsRouter);
  mount("/search", searchRouter);
  mount("/allotment", allotmentRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
