import { describe, it, expect } from "vitest";
import { CADET_SECTIONS } from "./components/CadetPortalShell";
import { resolveLandingRoute } from "../../lib/rbac";

describe("Cadet Portal navigation & role isolation", () => {
  it("defines all 7 distinct Cadet Portal sections", () => {
    expect(CADET_SECTIONS).toHaveLength(7);
    expect(new Set(CADET_SECTIONS.map((s) => s.id)).size).toBe(7);
    expect(new Set(CADET_SECTIONS.map((s) => s.path)).size).toBe(7);
  });

  it("keeps all Cadet Portal routes scoped under /cadet-portal without admin paths", () => {
    for (const s of CADET_SECTIONS) {
      expect(s.path.startsWith("/cadet-portal")).toBe(true);
      expect(s.path).not.toMatch(/^\/(dashboard|cadets|academics|faculty|marks|results|moderation|reports|documents|admin)/);
    }
  });

  it("routes CADET role to /cadet-portal landing", () => {
    expect(resolveLandingRoute(["CADET"])).toBe("/cadet-portal");
  });
});
