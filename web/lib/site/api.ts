/**
 * Client half of the site API proxy — every page/store goes through siteApi()
 * so query hooks stay one-liners and error shapes stay uniform.
 */

import type { SiteProxyResponse } from "@/app/api/site/route";

export class SiteApiError extends Error {
  /** Backend `success` code when the API rejected the call (e.g. -3). */
  code?: number;

  constructor(message: string, code?: number) {
    super(message);
    this.name = "SiteApiError";
    this.code = code;
  }
}

/** success = -3 from the backend: the session token is missing/expired. */
export const SITE_AUTH_EXPIRED = -3;

/**
 * Called when /api/site reports an expired session.
 *
 * Registered by the user store rather than imported into this module: the
 * store already imports siteApi, so the reverse import would be a cycle.
 */
let onAuthExpired: (() => void) | null = null;

export function setSiteAuthExpiredHandler(fn: (() => void) | null): void {
  onAuthExpired = fn;
}

/**
 * Call a backend method through /api/site.
 * Rejects with SiteApiError(msg) on any failure so react-query retries and
 * error boundaries see one error type everywhere.
 */
export async function siteApi<T>(
  method: string,
  params?: Record<string, string | number | boolean | undefined>,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/site", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method, params }),
      cache: "no-store",
    });
  } catch {
    throw new SiteApiError("Network error — check your connection");
  }

  let payload: SiteProxyResponse;
  try {
    payload = (await response.json()) as SiteProxyResponse;
  } catch {
    throw new SiteApiError(`Unexpected response (HTTP ${response.status})`);
  }

  if (!response.ok || !payload.ok) {
    // The proxy already dropped the HttpOnly cookie for -3; tell the store so
    // the UI stops sending a user_id the backend will never accept.
    if (payload.code === SITE_AUTH_EXPIRED) onAuthExpired?.();
    throw new SiteApiError(
      payload.msg ?? `Request failed (HTTP ${response.status})`,
      payload.code,
    );
  }

  return payload.data as T;
}

// --------------------------------------------------------- unwrappers
// The ONLINE_MP3 envelope is either an object (home, detail) or an array
// (lists, auth). These mirror extractList/extractObject/extractSection from
// mobile/lib/api/api.ts so both clients interpret responses identically.

/** First array found inside the payload (song lists, categories…). */
export function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    for (const value of Object.values(data)) {
      if (Array.isArray(value)) return value as T[];
    }
  }
  return [];
}

/** The object form (detail responses), or the first array element. */
export function extractObject<T>(data: unknown): T {
  if (data && typeof data === "object" && !Array.isArray(data)) return data as T;
  if (Array.isArray(data) && data.length > 0) return data[0] as T;
  return {} as T;
}

/** A named array section of an object payload (home_banner, trending_songs…). */
export function extractSection<T>(data: unknown, key: string): T[] {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const section = (data as Record<string, unknown>)[key];
    if (Array.isArray(section)) return section as T[];
  }
  return [];
}

/**
 * Auth endpoints (user_login/user_register) answer with `success: "0"` on
 * business failure — not an error envelope. Normalize to a thrown error so
 * mutations share the same failure path.
 */
export function unwrapAuth<T extends { success?: string | number; msg?: string }>(
  data: unknown,
): T {
  const row = extractObject<T>(data);
  const success = Number(row.success ?? 1);
  if (Number.isFinite(success) && success < 1) {
    throw new SiteApiError(row.msg || "Authentication failed");
  }
  return row;
}
