import { describe, it, expect } from "vitest";
import { DEFAULT_ROLE_PERMISSIONS, ALL_PERMISSIONS, visibleNavigation, ROLE_CODES } from "./index";

describe("permission matrix", () => {
  it("only references registered permissions", () => {
    for (const role of ROLE_CODES)
      for (const p of DEFAULT_ROLE_PERMISSIONS[role]) expect(ALL_PERMISSIONS).toContain(p);
  });
  it("separation of duties: tech admin cannot touch marks or results", () => {
    const t = DEFAULT_ROLE_PERMISSIONS.TECH_ADMIN;
    expect(t.some((p) => p.startsWith("marks.") || p.startsWith("results."))).toBe(false);
  });
  it("instructors cannot correct, lock or publish", () => {
    const i = DEFAULT_ROLE_PERMISSIONS.INSTRUCTOR;
    for (const p of ["marks.correct", "marks.lock", "marks.unlock", "results.publish"] as const)
      expect(i).not.toContain(p);
  });
  it("navigation hides groups the user cannot access", () => {
    const nav = visibleNavigation(new Set(DEFAULT_ROLE_PERMISSIONS.INSTRUCTOR));
    expect(nav.find((g) => g.id === "admin")).toBeUndefined();
  });
});
