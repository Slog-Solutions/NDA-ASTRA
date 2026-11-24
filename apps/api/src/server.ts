import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./logger.js";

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
