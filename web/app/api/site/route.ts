/**
 * Server proxy for the signed mobile backend (api.php).
 *
 * The RN app posts base64(JSON) payloads signed with md5(saltKey + salt).
 * The browser can't do MD5 (Web Crypto dropped it) and the salt shouldn't ship
 * to clients anyway, so every site call goes through this route handler:
 *   browser ──POST {method, params}──▶ /api/site ──signed POST──▶ api.php
 *
 * Same-origin from the browser's perspective ⇒ no CORS involved.
 */

import { createHash, randomBytes } from "crypto";

import { cookies, headers } from "next/headers";

import { trustedClientIp } from "@/lib/client-ip";

import {
  SITE_API_TIMEOUT_MS,
  SITE_API_URL,
  SITE_PACKAGE_NAME,
  SITE_SALT_KEY,
} from "@/lib/site/config";

/**
 * Listener session token (api.php user_login/user_register).
 *
 * Kept in an HttpOnly cookie that only this route reads, so browser script
 * can never see it — an XSS on the site cannot lift a listener's session.
 * The token is injected server-side into any call that carries a user_id and
 * is stripped from the JSON handed back to the page.
 */
const SITE_TOKEN_COOKIE = "jb_site_token";
const SITE_TOKEN_MAX_AGE = 60 * 60 * 24 * 30; // 30d — matches USER_TOKEN_TTL

/** Methods whose response carries a freshly minted token. */
const AUTH_METHODS = new Set(["user_login", "user_register", "user_google_login"]);

/** Uniform response shape consumed by lib/site/api.ts. */
export interface SiteProxyResponse {
  ok: boolean;
  /** Unwrapped ONLINE_MP3 payload (object or array) when ok. */
  data?: unknown;
  /** Error message when !ok. */
  msg?: string;
  /**
   * Backend `success` code when the call was rejected (-3 = expired session).
   * The client uses it to sign the listener out instead of matching on the
   * message text, which is translated/rewritten server-side.
   */
  code?: number;
}

function sign(salt: string): string {
  return createHash("md5").update(SITE_SALT_KEY + salt).digest("hex");
}

function failure(msg: string, status = 200, code?: number): Response {
  const body: SiteProxyResponse = { ok: false, msg };
  if (code !== undefined) body.code = code;
  return Response.json(body, { status });
}

export async function POST(request: Request): Promise<Response> {
  let method: unknown;
  let params: unknown;
  try {
    const body = (await request.json()) as { method?: unknown; params?: unknown };
    method = body.method;
    params = body.params;
  } catch {
    return failure("Invalid request body", 400);
  }

  if (typeof method !== "string" || method.trim() === "") {
    return failure("Missing API method", 400);
  }

  const salt = randomBytes(8).toString("hex") + Date.now().toString(36);
  const incoming = params && typeof params === "object" ? (params as Record<string, unknown>) : {};

  // A page can ask for any user_id it likes; the token decides whether the
  // backend honours it. Never let the browser supply the token itself.
  delete incoming.token;
  delete incoming.auth_id;

  const jar = await cookies();
  const sessionToken = jar.get(SITE_TOKEN_COOKIE)?.value ?? "";

  const payload: Record<string, unknown> = {
    method_name: method,
    sign: sign(salt),
    salt,
    package_name: SITE_PACKAGE_NAME,
    ...incoming,
  };

  if (sessionToken && payload.user_id !== undefined && payload.user_id !== null) {
    payload.token = sessionToken;
  }

  // Logout revokes server-side; send the token explicitly (there is no
  // user_id on this call) and drop the cookie regardless of the outcome.
  if (method === "user_logout") {
    if (sessionToken) payload.token = sessionToken;
    jar.delete(SITE_TOKEN_COOKIE);
  }

  // Backend does urldecode(base64_decode($data)) — standard base64 passed
  // through encodeURIComponent keeps +/= intact through the form body.
  const encoded = encodeURIComponent(
    Buffer.from(JSON.stringify(payload), "utf-8").toString("base64"),
  );

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SITE_API_TIMEOUT_MS);

  let upstream: Response;
  try {
    // Forward the real visitor IP. Every call from this route reaches PHP
    // from the Next server's single address, so without this header the
    // backend's per-IP limits (60 req/min, 30 logins/15min, 10 password
    // resets/hour) apply to the entire site collectively rather than per
    // visitor — the 31st login site-wide in 15 minutes would 429.
    //
    // PHP only honours this when REMOTE_ADDR is in TRUSTED_PROXIES
    // (backend/.env; defaults to loopback). If the web app runs on a
    // different host from PHP, add that host's IP there.
    // trustedClientIp() uses x-real-ip / the last XFF hop, never the
    // client-forgeable leftmost — otherwise a caller could reset the public
    // API's per-IP buckets (60/min, login, password reset) every request.
    const h = await headers();
    const clientIp = trustedClientIp(h);

    const upstreamHeaders: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
    };
    if (clientIp) upstreamHeaders["X-Forwarded-For"] = clientIp;

    upstream = await fetch(SITE_API_URL, {
      method: "POST",
      headers: upstreamHeaders,
      body: `data=${encoded}`,
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return failure(
      aborted
        ? "The music API timed out — is the backend running?"
        : "Cannot reach the music API — is the backend running?",
    );
  } finally {
    clearTimeout(timer);
  }

  // Parse the body BEFORE checking upstream.ok.
  //
  // An expired session is HTTP 401 + {success: -3}, and rate limiting is
  // HTTP 429 + a real message. Short-circuiting on !ok first would discard
  // both — the cookie would never be cleared and the listener would replay a
  // dead HttpOnly token (which page script cannot remove) forever.
  let payloadJson: { ONLINE_MP3?: unknown };
  try {
    payloadJson = (await upstream.json()) as { ONLINE_MP3?: unknown };
  } catch {
    return failure(
      upstream.ok
        ? "Music API returned a non-JSON response"
        : `Music API responded with HTTP ${upstream.status}`,
    );
  }

  const inner = payloadJson.ONLINE_MP3;
  if (inner === undefined || inner === null) {
    return failure("Music API returned an empty response");
  }

  // Signature/auth failures arrive as [{ success: -1, msg }] (checkSignSalt).
  if (Array.isArray(inner) && inner.length > 0 && typeof inner[0] === "object" && inner[0] !== null) {
    const first = inner[0] as Record<string, unknown>;
    const success = Number(first.success);
    if (first.success !== undefined && Number.isFinite(success) && success < 0) {
      // -3 = token missing/expired. Clear the cookie so the next request is
      // a clean anonymous one rather than replaying a dead session.
      if (success === -3) {
        jar.delete(SITE_TOKEN_COOKIE);
      }
      return failure(
        String(first.msg ?? "Request rejected by the API"),
        200,
        success,
      );
    }
  }

  // JSON envelope with no negative `success` but a non-2xx status (the 429
  // rate-limit body). Surface its message, not the bare status code.
  if (!upstream.ok) {
    const first =
      Array.isArray(inner) && typeof inner[0] === "object" && inner[0] !== null
        ? (inner[0] as Record<string, unknown>)
        : undefined;
    return failure(
      String(first?.msg ?? `Music API responded with HTTP ${upstream.status}`),
    );
  }

  // On login/register, move the token out of the response body and into an
  // HttpOnly cookie so it never becomes readable by page script.
  let outbound: unknown = inner;
  const isAuthMethod = AUTH_METHODS.has(method);
  const profilePasswordChanged =
    method === "user_profile_update" &&
    typeof incoming.password === "string" &&
    incoming.password.trim() !== "";
  if (isAuthMethod || method === "user_profile_update") {
    if (!Array.isArray(inner) || inner.length === 0 || typeof inner[0] !== "object" || inner[0] === null) {
      return failure("The authentication service returned an incomplete response. Please try again.");
    }

    const row = { ...(inner[0] as Record<string, unknown>) };
    const success = Number(row.success);

    // A rejected sign-in (unknown email, wrong password, suspended account)
    // answers with success:"0" and a message. Preserve that full message.
    if (Number.isFinite(success) && success < 1) {
      return failure(String(row.msg ?? "Authentication failed. Please check your details and try again."), 200, success);
    }

    const token = typeof row.token === "string" ? row.token : "";
    const userId = Number(row.user_id);
    if (!Number.isFinite(success) || success !== 1) {
      return failure("The authentication service returned an incomplete response. Please try again.");
    }
    const validToken = /^[0-9a-f]{64}$/.test(token);
    if (isAuthMethod && (!Number.isFinite(userId) || userId <= 0 || !validToken)) {
      return failure(
        method === "user_register"
          ? "Your account was created, but the server could not start a secure session. Please sign in."
          : "The server could not start a secure sign-in session. Please try again shortly.",
      );
    }

    if (profilePasswordChanged && !validToken) {
      return failure("Your password was updated, but the secure session could not be refreshed. Sign in again with your new password.");
    }

    if (token.length > 0) {
      jar.set(SITE_TOKEN_COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SITE_TOKEN_MAX_AGE,
      });
      delete row.token;
      delete row.auth_id;
    }

    outbound = [row, ...inner.slice(1)];
  }

  const body: SiteProxyResponse = { ok: true, data: outbound };
  return Response.json(body);
}
