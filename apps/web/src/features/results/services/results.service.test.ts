import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCompilationBatches, fetchResultsKpiStats } from "./results.service";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
afterEach(() => vi.restoreAllMocks());

describe("results service", () => {
  it("maps persisted run statistics and keeps missing values null (never an invented zero)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { items: [
      { id: "a", scopeLabel: "Class A", state: "PUBLISHED", allPoliciesConfirmed: true, policyLabel: "UAT Policy v1", stats: { cadets: 10, passed: 8, failed: 1, withheld: 1, averageSgpa: 7.25, highestSgpa: 9.1 } },
      { id: "b", scopeLabel: "Class B", state: "COMPILED" },
    ] })));
    const [a, b] = await fetchCompilationBatches();
    expect(a).toMatchObject({ totalCadets: 10, passedCount: 8, failedCount: 1, withheldCount: 1, averageSgpa: 7.25, isPublished: true, policyCode: "UAT Policy v1" });
    expect(b).toMatchObject({ totalCadets: null, passedCount: null, averageSgpa: null, lifecycleState: "Validated", policyCode: "Policy not recorded — NOT CONFIRMED (preview)" });
  });

  it("propagates a failed request instead of returning empty data", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(json(500, { error: { code: "INTERNAL", message: "boom" } }))));
    await expect(fetchCompilationBatches()).rejects.toMatchObject({ status: 500 });
    await expect(fetchResultsKpiStats()).rejects.toMatchObject({ status: 500 });
  });

  it("derives KPI counts from the backend status endpoint", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((u: string) =>
      Promise.resolve(u.endsWith("/status") ? json(200, { byState: { COMPILED: 2, PUBLISHED: 1, MODERATION_PENDING: 3 } }) : json(200, { total: 4 }))));
    await expect(fetchResultsKpiStats()).resolves.toEqual({ compiledBatches: 2, pendingModeration: 3, publishedBatches: 1, reconciliationDiscrepancies: 4 });
  });
});
