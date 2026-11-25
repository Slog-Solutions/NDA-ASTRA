import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./logger.js";
import { syncRbac } from "./services/rbac.js";
import { startScheduler } from "./jobs/scheduler.js";
import { recoverInterruptedRuns } from "./services/resultEngine/compile.js";

// Idempotent: registers permissions/roles/default settings; never reverts edited role matrices.
await syncRbac();
startScheduler();
// any compilation left PENDING/VALIDATING/COMPILING by a crash is marked FAILED, never silently abandoned
await recoverInterruptedRuns(0);

const server = app.listen(env.PORT, () => {
  logger.info(`NDA-ERMS API server listening on port ${env.PORT} (${env.NODE_ENV})`);
});

const shutdown = () => {
  logger.info("Shutting down API server gracefully...");
  server.close(() => {
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
