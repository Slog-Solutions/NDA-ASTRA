import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    // pure-unit tests live next to the code; DB-backed integration tests in tests/
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
  },
});
