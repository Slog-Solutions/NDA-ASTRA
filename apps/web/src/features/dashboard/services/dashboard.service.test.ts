import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchDashboardOverview } from "./dashboard.service";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
afterEach(() => vi.restoreAllMocks());

const route = (map: Record<string, () => Response>) =>
  vi.stubGlobal("fetch", vi.fn().mockImplementation((u: string) => Promise.resolve(map[Object.keys(map).find((k) => u.includes(k))!]!())));

describe("dashboard service", () => {
  it("keeps a real zero distinct from an unavailable section", async () => {
    route({
      "/dashboard/overview": () => json(200, { cadets: { total: 0, active: 0, scoped: false }, subjects: { active: 0, total: 0 } }),
      "/dashboard/performance": () => json(403, { error: { code: "FORBIDDEN", message: "no" } }),
      "/dashboard/compilation-status": () => json(200, { byState: {} }),
      "/dashboard/upcoming-examinations": () => json(200, { schedules: [], marksEntryDeadlines: [] }),
      "/dashboard/recent-activities": () => json(200, { items: [] }),
    });
    const d = await fetchDashboardOverview();
    expect(d.kpis.totalCadets.raw).toBe(0); // genuine zero
    expect(d.kpis.activeCourses.value).toBe("—"); // academic.read not granted → not in payload → unavailable, not 0
    expect(d.performance).toBeNull();
    expect(d.unavailable.performance).toBeTruthy();
    expect(d.upcomingExams).toEqual([]); // genuinely empty
    expect(d.compilationStatus).toMatchObject({ percentage: 0, completed: 0 });
  });

  it("derives pass rate and provisional flag only from backend values", async () => {
    route({
      "/dashboard/overview": () => json(200, {}),
      "/dashboard/performance": () => json(200, { items: [{ runId: "r", label: "Class A", state: "PUBLISHED", cadets: 20, averageSgpa: 7.95, passRate: 100, provisional: false }] }),
      "/dashboard/compilation-status": () => json(200, { byState: { PUBLISHED: 1, UNDER_REVIEW: 1 } }),
      "/dashboard/upcoming-examinations": () => json(200, { schedules: [], marksEntryDeadlines: [] }),
      "/dashboard/recent-activities": () => json(200, { items: [] }),
    });
    const d = await fetchDashboardOverview();
    expect(d.performance).toEqual([{ runId: "r", label: "Class A", state: "PUBLISHED", cadets: 20, averageSgpa: 7.95, passRate: 100, provisional: false }]);
    expect(d.compilationStatus).toMatchObject({ percentage: 50, completed: 1, inProgress: 1 });
  });

  it("throws when every section fails instead of rendering an empty dashboard", async () => {
    route({ "/dashboard/": () => json(500, { error: { code: "INTERNAL", message: "down" } }) });
    await expect(fetchDashboardOverview()).rejects.toThrow("down");
  });
});
