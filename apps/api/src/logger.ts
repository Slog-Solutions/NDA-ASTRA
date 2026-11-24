import pino from "pino";
import { env } from "./config/env.js";

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : "info",
  // never log credentials or session material
  redact: ["req.headers.cookie", "req.headers.authorization", "*.password", "*.passwordHash", "*.newPassword", "*.currentPassword"],
});
