/**
 * Hard stop for destructive/seeding scripts: they may only touch an isolated disposable database, whatever flags are set.
 * The normal working database (`nda_erms`) must never be seeded or truncated by a script.
 */
export const DISPOSABLE_DB = /_(demo|test|ci|claude_dev)$/;

export function databaseName(url = process.env.DATABASE_URL ?? ""): string {
  try { return new URL(url).pathname.replace(/^\//, ""); } catch { return ""; }
}

export function assertDisposableDatabase(what: string, url = process.env.DATABASE_URL ?? ""): void {
  const name = databaseName(url);
  if (!DISPOSABLE_DB.test(name)) {
    throw new Error(`Refusing to ${what}: database "${name || "(unknown)"}" is not an isolated demo/test database (its name must end with _demo, _test, _ci or _claude_dev). The normal working database is never seeded or reset by a script.`);
  }
}
