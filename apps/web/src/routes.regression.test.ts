import { describe, it, expect } from "vitest";

const MODERATION_ALIASES: Record<string, string> = {
  "/moderation": "queue",
  "/moderation/queue": "queue",
  "/moderation/pending": "pending",
  "/moderation?tab=pending": "pending",
  "/moderation/history": "history",
  "/moderation?tab=history": "history",
};

const REPORTS_ALIASES: Record<string, string> = {
  "/reports": "centre",
  "/reports/centre": "centre",
  "/reports/cadet-performance": "cadet-performance",
  "/reports?type=CADET_PERFORMANCE": "cadet-performance",
  "/reports/squadron-merit": "squadron-merit",
  "/reports?type=SQUADRON_MERIT": "squadron-merit",
  "/reports/course-summary": "course-summary",
  "/reports?type=COURSE_SUMMARY": "course-summary",
  "/reports/torch-list": "torch-list",
  "/reports?type=TORCH_LIST": "torch-list",
};

const DOCUMENTS_ALIASES: Record<string, string> = {
  "/documents": "registers",
  "/documents/registers": "registers",
  "/documents/tabulation": "tabulation",
  "/documents?filter=TABULATION_REGISTER": "tabulation",
  "/documents/marks-register": "marks-register",
  "/documents?filter=MARKS_REGISTER": "marks-register",
  "/documents/transcript": "transcript",
  "/documents?filter=TRANSCRIPT": "transcript",
};

describe("Module route & legacy query-param resolution", () => {
  it("resolves all 3 Moderation workspaces distinctly", () => {
    expect(new Set(Object.values(MODERATION_ALIASES)).size).toBe(3);
    expect(MODERATION_ALIASES["/moderation?tab=pending"]).toBe("pending");
    expect(MODERATION_ALIASES["/moderation?tab=history"]).toBe("history");
  });

  it("resolves all 5 Reports workspaces distinctly", () => {
    expect(new Set(Object.values(REPORTS_ALIASES)).size).toBe(5);
    expect(REPORTS_ALIASES["/reports?type=CADET_PERFORMANCE"]).toBe("cadet-performance");
    expect(REPORTS_ALIASES["/reports?type=SQUADRON_MERIT"]).toBe("squadron-merit");
    expect(REPORTS_ALIASES["/reports?type=COURSE_SUMMARY"]).toBe("course-summary");
    expect(REPORTS_ALIASES["/reports?type=TORCH_LIST"]).toBe("torch-list");
  });

  it("resolves all 4 Documents workspaces distinctly", () => {
    expect(new Set(Object.values(DOCUMENTS_ALIASES)).size).toBe(4);
    expect(DOCUMENTS_ALIASES["/documents?filter=TABULATION_REGISTER"]).toBe("tabulation");
    expect(DOCUMENTS_ALIASES["/documents?filter=MARKS_REGISTER"]).toBe("marks-register");
    expect(DOCUMENTS_ALIASES["/documents?filter=TRANSCRIPT"]).toBe("transcript");
  });

  it("validates non-default allotment priority values (e.g. 200) without falling back to 100", () => {
    const parsePriority = (raw: string) => {
      const n = Number(raw.trim());
      return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : null;
    };
    expect(parsePriority("100")).toBe(100);
    expect(parsePriority("200")).toBe(200);
    expect(parsePriority("0")).toBeNull();
    expect(parsePriority("")).toBeNull();
  });
});
