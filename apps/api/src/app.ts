import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { logger } from "./logger.js";
import { env } from "./config/env.js";
import { requestId, attachAuth, csrfProtect, notFoundHandler } from "./middleware/index.js";
import { errorHandler } from "./http.js";
import { authRouter } from "./modules/auth.js";
import { adminRouter } from "./modules/admin.js";
import { cadetsRouter } from "./modules/cadets.js";
import { facultyRouter } from "./modules/faculty.js";
import { examinationsRouter } from "./modules/examinations.js";
import { marksRouter, locksRouter } from "./modules/marks.js";
import { mastersRouter } from "./modules/masters.js";
import { resultsRouter, policiesRouter } from "./modules/results.js";

export const app = express();

app.set("trust proxy", 1);
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(requestId);
app.use(attachAuth);
app.use(csrfProtect);

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// Primary auth & operational modules
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/cadets", cadetsRouter);
app.use("/api/faculty", facultyRouter);
app.use("/api/examinations", examinationsRouter);
app.use("/api/marks", marksRouter);
app.use("/api/locks", locksRouter);
app.use("/api/masters", mastersRouter);
app.use("/api/results", resultsRouter);
app.use("/api/policies", policiesRouter);

app.use(notFoundHandler);
app.use(errorHandler);
