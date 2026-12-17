import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiException, apiRequest, errorMessage, setCsrfToken, setUnauthorizedHandler } from "./api";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

afterEach(() => {
  vi.restoreAllMocks();
  setCsrfToken(null);
  setUnauthorizedHandler(null);
});

describe("apiRequest", () => {
  it("returns the parsed body on success", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(json(200, { items: [1] }))));
    await expect(apiRequest("/api/v1/x")).resolves.toEqual({ items: [1] });
  });

  it("never reports success on a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    await expect(apiRequest("/api/v1/x")).rejects.toMatchObject({ code: "NETWORK_ERROR", status: 0 });
  });

  it("throws the server error envelope with code and request id", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(json(409, { error: { code: "CONFLICT", message: "Stale", requestId: "r1" } }))));
    const e = await apiRequest("/api/v1/x").catch((x) => x);
    expect(e).toBeInstanceOf(ApiException);
    expect(e).toMatchObject({ status: 409, code: "CONFLICT", requestId: "r1" });
  });

  it("notifies the unauthorized handler on an expired session but not on login failure", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(json(401, {}))));
    await expect(apiRequest("/api/v1/marks")).rejects.toMatchObject({ status: 401 });
    expect(handler).toHaveBeenCalledTimes(1);
    await expect(apiRequest("/api/v1/auth/login", { method: "POST", body: "{}" })).rejects.toMatchObject({ message: "Invalid username or password" });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("sends the CSRF header only on mutating requests", async () => {
    const f = vi.fn().mockImplementation(() => Promise.resolve(json(200, {})));
    vi.stubGlobal("fetch", f);
    setCsrfToken("tok");
    await apiRequest("/api/v1/x");
    await apiRequest("/api/v1/x", { method: "POST", body: "{}" });
    expect((f.mock.calls[0]![1].headers as Headers).get("X-CSRF-Token")).toBeNull();
    expect((f.mock.calls[1]![1].headers as Headers).get("X-CSRF-Token")).toBe("tok");
  });
});

describe("errorMessage", () => {
  it("includes the first row-level validation details", () => {
    const e = new ApiException(422, { code: "VALIDATION", message: "Invalid", details: [{ message: "a" }, { message: "b" }, { message: "c" }, { message: "d" }] });
    expect(errorMessage(e)).toBe("Invalid — a; b; c (+1 more)");
  });
  it("falls back for unknown values", () => {
    expect(errorMessage("x", "fallback")).toBe("fallback");
  });
});
