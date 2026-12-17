/**
 * Safety guard for the whole test suite (vitest setupFile).
 *
 * Integration tests create and mutate records. They must NEVER run against the normal application
 * database (`nda_erms`) or the demo database. Only a clearly isolated, local test database is accepted:
 * its name must end in `_test`, `_ci` or `_claude_dev`.
 *
 *   DATABASE_URL=postgresql://…@localhost:54329/nda_erms_test?schema=public pnpm --filter @nda/api test
 */
const url = process.env.DATABASE_URL ?? "";
const m = /^postgres(?:ql)?:\/\/[^/]*@(localhost|127\.0\.0\.1)(?::\d+)?\/([^/?]+)/.exec(url);
if (!m) throw new Error("Test guard: DATABASE_URL must point at a LOCAL PostgreSQL database.");
const dbName = m[2]!;
if (!/(_test|_ci|_claude_dev)$/.test(dbName)) {
  throw new Error(
    `Test guard: refusing to run tests against database "${dbName}". ` +
      `Use an isolated database whose name ends in _test, _ci or _claude_dev (never the normal app or demo database).`,
  );
}

export {};
