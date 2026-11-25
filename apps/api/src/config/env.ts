import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

// Find .env by walking up from this file (works from src/ under tsx and from dist/ when bundled).
// In production the service manager normally injects the environment (systemd EnvironmentFile); no .env needed.
for (let dir = import.meta.dirname, i = 0; i < 6; i++, dir = path.dirname(dir)) {
  const f = path.join(dir, ".env");
  if (fs.existsSync(f)) { dotenv.config({ path: f }); break; }
}

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  APP_ORIGIN: z.string().url().default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1),
  FIELD_ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, "FIELD_ENCRYPTION_KEY must be 64 hex chars"),
  SESSION_IDLE_MINUTES: z.coerce.number().default(30),
  SESSION_ABSOLUTE_HOURS: z.coerce.number().default(10),
  COOKIE_SECURE: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  LOGIN_MAX_FAILURES: z.coerce.number().default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().default(15),
  /** per-IP cap on login requests per 15 minutes (abuse guard; separate from the per-username lockout) */
  LOGIN_RATE_LIMIT: z.coerce.number().int().min(1).default(50),
  STORAGE_DIR: z.string().default("./storage"),
  /** DEV ONLY: one fixed password for every demo account. Forbidden in production. */
  DEMO_PASSWORD: z.string().min(1).optional(),
  ALLOW_DEMO_SEED: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast, but never print values (they may be secrets).
  const keys = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  console.error("Invalid environment configuration:\n - " + keys.join("\n - "));
  process.exit(1);
}
export const env = parsed.data;

if (env.NODE_ENV === "production") {
  if (env.DEMO_PASSWORD) {
    console.error("DEMO_PASSWORD must not be set in production");
    process.exit(1);
  }
  if (env.ALLOW_DEMO_SEED) {
    console.error("ALLOW_DEMO_SEED must be false in production");
    process.exit(1);
  }
  if (!env.COOKIE_SECURE) {
    console.error("COOKIE_SECURE must be true in production (serve over HTTPS)");
    process.exit(1);
  }
}
