import { describe, expect, it } from "vitest";
import { assertDisposableDatabase } from "../src/seed/guard.js";

const url = (db: string) => `postgresql://u:p@localhost:54329/${db}?schema=public`;
describe("seed/reset guard protects the normal working database", () => {
  it("refuses nda_erms and anything not clearly disposable", () => {
    for (const db of ["nda_erms", "nda_erms_audit", "postgres", "production", ""]) expect(() => assertDisposableDatabase("wipe", url(db))).toThrow(/Refusing/);
    expect(() => assertDisposableDatabase("wipe", "not a url")).toThrow(/Refusing/);
  });
  it("allows only demo/test/ci/claude_dev databases", () => {
    for (const db of ["nda_erms_demo", "nda_erms_test", "nda_erms_ci", "nda_erms_claude_dev"]) expect(() => assertDisposableDatabase("seed", url(db))).not.toThrow();
  });
});
