import { describe, it, expect, vi, beforeEach } from "vitest";

const apiRequestMock = vi.fn(async (_url: string) => ({ columns: [], rows: [] }));
const apiBlobMock = vi.fn(async (_url: string) => ({ blob: new Blob(["ok"]), filename: "test.pdf" }));

vi.mock("../../lib/api", () => ({
  apiRequest: apiRequestMock,
  apiBlob: apiBlobMock,
}));

describe("reports.service cohort filter & export parity", () => {
  beforeEach(() => {
    apiRequestMock.mockClear();
    apiBlobMock.mockClear();
    if (typeof URL.createObjectURL !== "function") {
      (URL as any).createObjectURL = vi.fn(() => "blob:mock");
      (URL as any).revokeObjectURL = vi.fn();
    }
    if (typeof document === "undefined") {
      (globalThis as any).document = {
        createElement: vi.fn(() => ({ click: vi.fn() })),
        body: { appendChild: vi.fn(), removeChild: vi.fn() },
      };
    }
  });

  it("forwards courseId, squadronId, and classGroupId to fetchReportPreview", async () => {
    const { fetchReportPreview } = await import("./services/reports.service");
    await fetchReportPreview("cadet-list", {
      courseId: "course-157",
      squadronId: "sq-alpha",
      classGroupId: "cls-1",
    });
    expect(apiRequestMock).toHaveBeenCalledTimes(1);
    const url = apiRequestMock.mock.calls[0]![0] as string;
    expect(url).toContain("/api/v1/reports/cadet-list?");
    expect(url).toContain("format=json");
    expect(url).toContain("courseId=course-157");
    expect(url).toContain("squadronId=sq-alpha");
    expect(url).toContain("classGroupId=cls-1");
    expect(url).not.toContain("runId=");
  });

  it("forwards exact same cohort filters to exportReportFile", async () => {
    const { exportReportFile } = await import("./services/reports.service");
    await exportReportFile("cadet-list", "EXCEL", {
      courseId: "course-157",
      squadronId: "sq-alpha",
    });
    expect(apiBlobMock).toHaveBeenCalledTimes(1);
    const url = apiBlobMock.mock.calls[0]![0] as string;
    expect(url).toContain("/api/v1/reports/cadet-list?");
    expect(url).toContain("format=xlsx");
    expect(url).toContain("courseId=course-157");
    expect(url).toContain("squadronId=sq-alpha");
  });
});
