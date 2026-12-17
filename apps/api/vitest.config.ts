import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // the production per-IP login throttle would trip on a test run that logs in hundreds of times
    env: { LOGIN_RATE_LIMIT: "100000" },
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    // refuses to run unless DATABASE_URL targets an isolated *_test / *_ci / *_claude_dev database
    setupFiles: ["tests/setup-db-guard.ts"],
    // pure-unit tests live next to the code; DB-backed integration tests in tests/
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
  },
});
