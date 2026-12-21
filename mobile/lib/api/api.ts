import { Buffer } from "buffer";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { API_CONFIG, getApiUrl, shouldSendNgrokSkipHeader } from "./apiConfig";
import type {
  ApiResponse,
  ApiError,
} from "@/types/api";

/** Random salt string sent with every request. */
function generateSalt(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * Backend signing: md5(key + salt) where key = API_CONFIG.saltKey 
 * Matches checkSignSalt() in backend/includes/function.php.
 */
export async function generateSignature(salt: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.MD5,
    API_CONFIG.saltKey + salt
  );
}

export class ApiRequestError extends Error {
  success: number;
  constructor(message: string, success: number) {
    super(message);
    this.name = "ApiRequestError";
    this.success = success;
  }
}

/**
 * Session token, issued by user_login / user_register.
 *
 * The `sign` field below proves nothing about identity — the salt key is
 * compiled into this binary, so anyone who unzips the APK can produce a
 * valid signature. The backend therefore requires this token to match any
 * `user_id` a request claims (checkSignSalt in includes/function.php).
 *
 * Held in a module variable rather than read from the store on every call so
 * this file stays free of store imports (useAuthStore already imports the
 * API layer indirectly). useAuthStore keeps the two in sync.
 */
let authToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  authToken = token && token.length > 0 ? token : null;
}

export function getApiAuthToken(): string | null {
  return authToken;
}

/** success = -3 from the backend: token missing/expired — sign in again. */
export const AUTH_EXPIRED = -3;

/**
 * Called when the backend reports an expired/invalid session.
 *
 * A plain import of useAuthStore here would be circular (the store imports
 * this module for setApiAuthToken), so the store registers itself instead.
 */
let onAuthExpired: (() => void) | null = null;

export function setAuthExpiredHandler(fn: (() => void) | null): void {
  onAuthExpired = fn;
}

/**
 * POST to api.php with Base64-encoded JSON in the `data` field.
 * Payload includes method_name, sign, salt, package_name (+ params).
 * Returns the decoded ONLINE_MP3 wrapper.
 */
export async function apiRequest(
  methodName: string,
  params: Record<string, unknown> = {}
): Promise<ApiResponse> {
  // Capture the session now: logout clears the module token immediately after
  // firing its revoke requests, and signing is async. Reading `authToken`
  // after the await would send those requests without a token and get a 401.
  const requestToken = authToken;

  const salt = generateSalt();
  const sign = await generateSignature(salt);

  const payload: Record<string, unknown> = {
    method_name: methodName,
    sign,
    salt,
    package_name: API_CONFIG.packageName,
    ...params,
    // The backend uses this metadata to enforce a locked minimum Android
    // build. app_details remains available so older builds can fetch the
    // update URL and display the upgrade screen.
    app_platform: Platform.OS,
    app_version_code:
      Constants.nativeBuildVersion || Constants.expoConfig?.android?.versionCode || 0,
  };

  // Attach the session token whenever this call claims a user_id. The
  // backend rejects a user_id that is not backed by a matching token.
  if (requestToken && payload.user_id !== undefined && payload.user_id !== null) {
    payload.token = requestToken;
  }

  // Backend does urldecode(base64_decode($data)) — keep it URL-safe-free
  // by using standard base64 (Buffer default) without +/ issues via encodeURIComponent.
  const encodedData = encodeURIComponent(
    Buffer.from(JSON.stringify(payload), "utf-8").toString("base64")
  );

  // Abort after 15s so a dead backend surfaces as an error instead of an
  // infinite spinner (React Query retry handles the actual retrying).
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15_000);

  let response: Response;
  try {
    // Optional: bypass ngrok free-tier browser interstitial (ERR_NGROK_6024).
    // Only sent when flag is on AND the API URL host contains "ngrok".
    // Controlled by EXPO_PUBLIC_NGROK_SKIP_BROWSER_WARNING (see apiConfig.ts).
    const headers: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
    };
    if (shouldSendNgrokSkipHeader()) {
      headers["ngrok-skip-browser-warning"] = "true";
    }

    response = await fetch(getApiUrl(), {
      method: "POST",
      headers,
      body: `data=${encodedData}`,
      signal: controller.signal,
    });
  } catch (error) {
    // Always name the URL we actually hit: a stale override in AsyncStorage
    // (ApiUrlButton) survives .env edits and keeps pointing at a dead tunnel,
    // which otherwise looks like a generic "no connection" failure.
    const target = getApiUrl();
    throw new ApiRequestError(
      error instanceof Error && error.name === "AbortError"
        ? `API request timed out after 15s — ${target}`
        : `Network error — could not reach ${target}`,
      -1
    );
  } finally {
    clearTimeout(timeoutId);
  }

  // Read the body BEFORE deciding on response.ok.
  //
  // The backend answers an expired session with HTTP 401 + a real envelope
  // ({success: -3}), and rate limiting with HTTP 429 + {msg: "Too many…"}.
  // Short-circuiting on !response.ok first would discard both and surface a
  // generic "HTTP 401", so the sign-out recovery below could never run and
  // the app would retry a dead token forever.
  const raw = (await response.text()).trim();
  const looksJson = raw.startsWith("{") || raw.startsWith("[");

  if (!looksJson) {
    // Not JSON: either a non-2xx with an HTML error page, or a 200 that hit
    // the wrong thing entirely — the ngrok free-tier browser warning page
    // (ERR_NGROK_6024), a XAMPP/PHP error page, or a URL that no longer
    // points at api.php.
    throw new ApiRequestError(
      response.ok
        ? `Expected JSON from ${getApiUrl()} but got HTML. ` +
            "The URL may point at the ngrok browser-warning page or a PHP error page."
        : `API request failed: HTTP ${response.status} — ${getApiUrl()}`,
      -1
    );
  }

  let result: ApiResponse | ApiError;
  try {
    result = JSON.parse(raw) as ApiResponse | ApiError;
  } catch {
    throw new ApiRequestError(
      `Malformed JSON from ${getApiUrl()} — ${raw.slice(0, 120)}`,
      -1
    );
  }

  const inner = result.ONLINE_MP3;

  // Auth / signature errors: { ONLINE_MP3: [{ success: -1, msg: "..." }] }
  if (Array.isArray(inner) && inner.length > 0) {
    const first = inner[0] as Record<string, unknown>;
    if (
      first &&
      typeof first.success !== "undefined" &&
      Number(first.success) < 0
    ) {
      // Token rejected: drop the local session so the app returns to login
      // instead of looping on failing authenticated calls.
      if (Number(first.success) === AUTH_EXPIRED && requestToken === authToken) {
        setApiAuthToken(null);
        onAuthExpired?.();
      }
      throw new ApiRequestError(
        (first.msg as string) || "Request failed",
        Number(first.success)
      );
    }
  }

  // JSON envelope that carried no negative `success` but a non-2xx status
  // (e.g. the 429 rate-limit body). Surface its message rather than the
  // bare status code.
  if (!response.ok) {
    const first = Array.isArray(inner) ? (inner[0] as Record<string, unknown> | undefined) : undefined;
    throw new ApiRequestError(
      (first?.msg as string) ||
        `API request failed: HTTP ${response.status} — ${getApiUrl()}`,
      -1
    );
  }

  return result;
}

/** Unwrap ONLINE_MP3: returns the object form (home) or array form (lists). */
export function unwrapResponse(data: ApiResponse): unknown {
  const inner = data.ONLINE_MP3;
  if (Array.isArray(inner)) return inner;
  if (inner && typeof inner === "object") return inner;
  return [];
}

/** Pull the first array found inside the response (song lists, categories...). */
export function extractList(data: ApiResponse): Record<string, unknown>[] {
  const inner = unwrapResponse(data);
  if (Array.isArray(inner)) return inner as Record<string, unknown>[];
  if (inner && typeof inner === "object") {
    for (const value of Object.values(inner)) {
      if (Array.isArray(value)) return value as Record<string, unknown>[];
    }
  }
  return [];
}

/** Pull a nested object (e.g. playlist with songs_list). */
export function extractObject(data: ApiResponse): Record<string, unknown> {
  const inner = unwrapResponse(data);
  if (!Array.isArray(inner) && inner && typeof inner === "object") {
    return inner as Record<string, unknown>;
  }
  if (Array.isArray(inner) && inner.length > 0) {
    return inner[0] as Record<string, unknown>;
  }
  return {};
}

/** Pull a nested key from an object-wrapped response (e.g. home.home_banner). */
export function extractSection(
  data: ApiResponse,
  key: string
): Record<string, unknown>[] {
  const inner = unwrapResponse(data);
  if (!Array.isArray(inner) && inner && typeof inner === "object") {
    const section = (inner as Record<string, unknown>)[key];
    if (Array.isArray(section)) return section as Record<string, unknown>[];
  }
  return [];
}
