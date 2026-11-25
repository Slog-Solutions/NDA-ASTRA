export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export class ApiException extends Error {
  public code: string;
  public details?: unknown;
  public status: number;
  public requestId?: string;

  constructor(status: number, error: ApiError) {
    super(error.message);
    this.name = "ApiException";
    this.status = status;
    this.code = error.code;
    this.details = error.details;
    this.requestId = error.requestId;
  }
}

let csrfTokenHeader: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setCsrfToken(token: string | null) {
  csrfTokenHeader = token;
}

/** The auth context registers here so an expired/revoked session anywhere clears the signed-in state. */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

const isAuthEndpoint = (e: string) => /\/auth\/(login|me|logout)$/.test(e);

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});

  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  if (csrfTokenHeader && !["GET", "HEAD", "OPTIONS"].includes(options.method || "GET")) {
    headers.set("X-CSRF-Token", csrfTokenHeader);
  }

  let response: Response;
  try {
    response = await fetch(endpoint, { ...options, headers, credentials: "include" });
  } catch {
    // network failure: never reported as success, never replaced by demo data
    throw new ApiException(0, { code: "NETWORK_ERROR", message: "Cannot reach the server. Check the network connection and try again." });
  }

  const contentType = response.headers.get("content-type");
  const isJson = contentType && contentType.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const error: ApiError = data?.error || {
      code: "REQUEST_FAILED",
      message:
        response.status === 401
          ? isAuthEndpoint(endpoint) ? "Invalid username or password" : "Your session has expired. Please sign in again."
          : response.status === 403 ? "You do not have permission to perform this action."
          : response.status === 429 ? "Too many attempts. Please try again later."
          : response.statusText || "Request failed",
    };
    if (response.status === 401 && !isAuthEndpoint(endpoint)) unauthorizedHandler?.();
    throw new ApiException(response.status, error);
  }

  return data as T;
}

/** Download a binary response (reports, documents) as a Blob; failures throw like every other call. */
export async function apiBlob(endpoint: string): Promise<{ blob: Blob; filename: string | null }> {
  let response: Response;
  try {
    response = await fetch(endpoint, { credentials: "include" });
  } catch {
    throw new ApiException(0, { code: "NETWORK_ERROR", message: "Cannot reach the server." });
  }
  if (!response.ok) {
    let err: ApiError = { code: "REQUEST_FAILED", message: response.statusText || "Download failed" };
    try { err = (await response.json()).error ?? err; } catch { /* non-JSON error body */ }
    if (response.status === 401) unauthorizedHandler?.();
    throw new ApiException(response.status, err);
  }
  const cd = response.headers.get("content-disposition") ?? "";
  return { blob: await response.blob(), filename: /filename="?([^";]+)"?/.exec(cd)?.[1] ?? null };
}

/** A user-presentable message for any thrown value, including per-row validation details. */
export function errorMessage(e: unknown, fallback = "The operation failed"): string {
  if (e instanceof ApiException) {
    const d = e.details;
    if (Array.isArray(d) && d.length > 0) {
      const first = d.slice(0, 3).map((x: { message?: string }) => x?.message).filter(Boolean).join("; ");
      if (first) return `${e.message} — ${first}${d.length > 3 ? ` (+${d.length - 3} more)` : ""}`;
    }
    return e.message;
  }
  return e instanceof Error ? e.message : fallback;
}
