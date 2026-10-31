/**
 * Admin API client — cookie-based bearer auth.
 *
 * The token lives in a first-party, client-set cookie (`jb_admin_token`);
 * the server never sees it outside the Authorization header. On a 401 the
 * cookie is cleared and the user is sent back to /login.
 */

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000/admin_api.php";

export const TOKEN_COOKIE = "jb_admin_token";
/** 7 days — matches ADMIN_TOKEN_TTL in backend/includes/admin_auth.php. */
export const TOKEN_MAX_AGE = 60 * 60 * 24 * 7;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${TOKEN_COOKIE}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * `secure` keeps the admin token off the wire on plain HTTP. It is omitted
 * on localhost because browsers refuse Secure cookies over http://localhost
 * for non-TLS origins in some configurations, which would break local dev.
 *
 * NOTE: this cookie cannot be HttpOnly — the admin panel is a static SPA
 * that reads the token in JS to build the Authorization header. That means
 * any XSS in the admin panel yields the token, so the escaping in the PHP
 * panel and the CSP below are load-bearing.
 */
function cookieFlags(): string {
  const isSecure = typeof location !== "undefined" && location.protocol === "https:";
  return `path=/; samesite=strict${isSecure ? "; secure" : ""}`;
}

export function setAuthToken(token: string): void {
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; max-age=${TOKEN_MAX_AGE}; ${cookieFlags()}`;
}

export function clearAuthToken(): void {
  document.cookie = `${TOKEN_COOKIE}=; max-age=0; ${cookieFlags()}`;
}

function buildUrl(action: string, params?: Record<string, string | number | undefined>): string {
  const url = new URL(API_BASE);
  url.searchParams.set("action", action);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function handleUnauthorized(): never {
  clearAuthToken();
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    window.location.href = "/login";
  }
  throw new ApiError("Session expired", 401);
}

async function request<T>(
  action: string,
  init: { method: "GET" | "POST"; params?: Record<string, string | number | undefined>; body?: BodyInit },
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body && !(init.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(action, init.params), {
      method: init.method,
      headers,
      body: init.body,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Cannot reach the admin API — is the backend running on :8000?", 0);
  }

  // A 401 from `login` means bad credentials, not a dead session — the
  // session-expiry path would mask the server's "Invalid username or
  // password" as "Session expired" (and clear a cookie from a failed attempt).
  if (res.status === 401 && action !== "login") handleUnauthorized();

  let payload: { success?: number; data?: T; msg?: string };
  try {
    payload = await res.json();
  } catch {
    throw new ApiError(`Unexpected response (HTTP ${res.status})`, res.status);
  }

  if (!res.ok || payload.success !== 1) {
    throw new ApiError(payload.msg ?? `Request failed (HTTP ${res.status})`, res.status);
  }
  return payload.data as T;
}

/** GET an action with optional query params. */
export function apiGet<T>(
  action: string,
  params?: Record<string, string | number | undefined>,
): Promise<T> {
  return request<T>(action, { method: "GET", params });
}

/**
 * POST an action. Plain objects are JSON-encoded; FormData is sent as-is
 * (multipart) so upload endpoints receive files.
 */
export function apiPost<T>(action: string, body?: BodyInit | Record<string, unknown>): Promise<T> {
  const isForm = body instanceof FormData;
  const payload =
    body === undefined
      ? undefined
      : isForm
        ? body
        : JSON.stringify(body);
  return request<T>(action, { method: "POST", body: payload });
}
