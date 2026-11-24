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

export function setCsrfToken(token: string | null) {
  csrfTokenHeader = token;
}

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  
  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  if (csrfTokenHeader && !["GET", "HEAD", "OPTIONS"].includes(options.method || "GET")) {
    headers.set("X-CSRF-Token", csrfTokenHeader);
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
    credentials: "include", // send and receive HttpOnly cookies
  });

  const contentType = response.headers.get("content-type");
  const isJson = contentType && contentType.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const error: ApiError = data?.error || {
      code: "REQUEST_FAILED",
      message: response.status === 401 
        ? "Invalid username or password" 
        : response.status === 429 
        ? "Too many attempts. Please try again later."
        : response.statusText || "Request failed",
    };
    throw new ApiException(response.status, error);
  }

  return data as T;
}
