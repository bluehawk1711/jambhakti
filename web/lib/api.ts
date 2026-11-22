/**
 * Admin API client — same-origin, cookie-auth through the BFF.
 *
 * The panel no longer talks to PHP directly and never sees the bearer token:
 * `/api/admin` (app/api/admin/route.ts) keeps it in an HttpOnly,
 * SameSite=Strict cookie and injects the Authorization header server-side.
 *
 * Every request carries `X-Admin-Request: 1`, which the BFF requires as a
 * CSRF guard (a cross-site form cannot set custom headers). On a 401 the BFF
 * clears the cookie and this client sends the user back to /login.
 */

import { clearPersistedQueryCache } from "@/lib/query-cache";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function buildUrl(
  action: string,
  params?: Record<string, string | number | undefined>,
): string {
  const query = new URLSearchParams({ action });
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") query.set(key, String(value));
    }
  }
  return `/api/admin?${query.toString()}`;
}

function handleUnauthorized(): never {
  // The session is dead, so the persisted query cache (admin user lists,
  // settings, dashboard counters) must not outlive it on this machine.
  clearPersistedQueryCache();
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    window.location.href = "/login";
  }
  throw new ApiError("Session expired", 401);
}

async function request<T>(
  action: string,
  init: {
    method: "GET" | "POST";
    params?: Record<string, string | number | undefined>;
    body?: BodyInit;
  },
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Admin-Request": "1",
  };
  if (init.body && !(init.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(action, init.params), {
      method: init.method,
      headers,
      body: init.body,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Cannot reach the admin API — is the backend running on :8000?", 0);
  }

  // A 401 from `login` means bad credentials, not a dead session — the
  // session-expiry path would mask the server's "Invalid username or
  // password" as "Session expired".
  if (res.status === 401 && action !== "login") handleUnauthorized();

  // 413: the file is bigger than the deployment accepts. Vercel rejects
  // request bodies over 4.5 MB before the route handler runs and answers with
  // an HTML error page, so the JSON envelope never arrives — without this
  // branch the admin only saw "Unexpected response (HTTP 413)".
  if (res.status === 413) {
    throw new ApiError(
      "That file is too large for this deployment (the limit is 4 MB). Compress the audio (96–128 kbps is plenty for a bhajan) or host it elsewhere and paste the URL under “Hosted URL”.",
      413,
    );
  }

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
    body === undefined ? undefined : isForm ? body : JSON.stringify(body);
  return request<T>(action, { method: "POST", body: payload });
}

/**
 * Probe the session. Used by /login to skip the form for a signed-in visitor
 * and by guards that need a server-validated answer (the cookie is HttpOnly,
 * so JS cannot inspect it).
 */
export async function hasSession(): Promise<boolean> {
  try {
    await apiGet<{ admin: unknown }>("me");
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return false;
    throw error;
  }
}
