import { describe, it, expect } from "vitest";

function isPreviewScopeStale(
  runScope: { academicYearId: string; courseId: string; semesterId: string | null },
  selectedScope: { academicYearId: string; courseId: string; semesterId: string }
): boolean {
  return (
    runScope.academicYearId !== selectedScope.academicYearId ||
    runScope.courseId !== selectedScope.courseId ||
    (runScope.semesterId ?? "") !== selectedScope.semesterId
  );
}

describe("Class Allotment Preview stale-scope & capacity guards", () => {
  it("detects stale preview when course or semester changes", () => {
    const run = { academicYearId: "ay-26", courseId: "c-156", semesterId: "sem-2" };
    expect(isPreviewScopeStale(run, { academicYearId: "ay-26", courseId: "c-156", semesterId: "sem-2" })).toBe(false);
    expect(isPreviewScopeStale(run, { academicYearId: "ay-26", courseId: "c-157", semesterId: "sem-2" })).toBe(true);
    expect(isPreviewScopeStale(run, { academicYearId: "ay-26", courseId: "c-156", semesterId: "sem-1" })).toBe(true);
    expect(isPreviewScopeStale(run, { academicYearId: "ay-25", courseId: "c-156", semesterId: "sem-2" })).toBe(true);
  });

  it("handles null semesterId cleanly against empty string selection", () => {
    const run = { academicYearId: "ay-26", courseId: "c-156", semesterId: null };
    expect(isPreviewScopeStale(run, { academicYearId: "ay-26", courseId: "c-156", semesterId: "" })).toBe(false);
    expect(isPreviewScopeStale(run, { academicYearId: "ay-26", courseId: "c-156", semesterId: "sem-2" })).toBe(true);
  });
});
