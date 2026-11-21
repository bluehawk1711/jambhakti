/**
 * Server proxy for the admin API (admin_api.php) — the admin panel's only
 * network path to PHP.
 *
 * Why this exists
 * ---------------
 * The panel used to call PHP directly and keep the bearer token in a
 * JS-readable cookie (`jb_admin_token`), because the SPA needed to build the
 * Authorization header itself. That made every XSS in the panel equivalent to
 * session theft: the CSP was the only thing standing in the way.
 *
 * Now the token lives in an HttpOnly, SameSite=Strict cookie that only this
 * route can read or write. Page script cannot see it, so injected script
 * cannot exfiltrate it — the worst it can do is make requests as the current
 * session, from inside the already-compromised page.
 *
 * CSRF
 * ----
 * Cookie auth re-introduces CSRF, which bearer headers did not have. Three
 * layers close it:
 *   1. the cookie is SameSite=Strict (never sent on a cross-site request);
 *   2. this route requires the custom `X-Admin-Request` header, which a
 *      cross-site form/img/script cannot set;
 *   3. if an Origin header is present it must match this host exactly.
 */
import { cookies, headers } from "next/headers";

import { trustedClientIp } from "@/lib/client-ip";

/**
 * Server-only: the PHP admin endpoint. Never exposed to the browser bundle.
 *
 * Defaults to the deployed backend so the panel does not need env vars to
 * reach live data; set `ADMIN_API_URL` to
 * http://localhost:8000/admin_api.php for local development.
 */
const ADMIN_API_URL =
  process.env.ADMIN_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE ??
  "https://jambhbhakti.wasmer.app/admin_api.php";

/** HttpOnly session cookie. The only place the token is stored. */
const ADMIN_COOKIE = "jb_admin_session";
/** 7 days — matches ADMIN_TOKEN_TTL in backend/includes/admin_auth.php. */
const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
const TIMEOUT_MS = 15_000;

/**
 * Backstop for a single request body.
 *
 * The web app runs on Vercel, which rejects bodies over 4.5 MB with a bare
 * 413 before this route ever runs, and the PHP backend drops anything over
 * its own post_max_size. 8 MB sits below PHP's limit and above everything
 * the admin panel actually uploads, so an oversized request is refused here
 * with a message an admin can act on instead of a truncated upload.
 */
const MAX_REQUEST_BYTES = 8 * 1024 * 1024;

const TOO_LARGE_MESSAGE =
  "That file is too large for this deployment (the limit is 4 MB). Compress the audio (96–128 kbps is plenty for a bhajan) or host it elsewhere and paste the URL under “Hosted URL”.";

/** Actions whose response carries a freshly minted token. */
const LOGIN_ACTIONS = new Set(["login"]);

interface AdminEnvelope {
  success?: number | string;
  msg?: string;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

function failure(msg: string, status = 200): Response {
  return Response.json({ success: 0, msg } satisfies AdminEnvelope, { status });
}

async function forward(request: Request): Promise<Response> {
  const h = await headers();

  // (2) Custom header: cannot be set by a cross-site HTML form.
  if (h.get("x-admin-request") !== "1") {
    return failure("Missing X-Admin-Request header", 403);
  }

  // (3) Origin must match this host when the browser sends one.
  const origin = h.get("origin");
  if (origin) {
    const host = h.get("host") ?? "";
    const proto =
      h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    if (origin !== `${proto}://${host}`) {
      return failure("Cross-origin request rejected", 403);
    }
  }

  const url = new URL(request.url);
  const action = url.searchParams.get("action") ?? "";
  if (action.trim() === "") return failure("Missing action", 400);

  // Refuse an oversized body before reading it: the upstream would drop it
  // silently (post_max_size) and the admin would get a broken-file error
  // instead of a size error.
  const contentLength = Number(h.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return failure(TOO_LARGE_MESSAGE, 413);
  }

  // (1) SameSite=Strict cookie, injected server-side as a bearer token.
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value ?? "";

  const upstreamUrl = new URL(ADMIN_API_URL);
  upstreamUrl.searchParams.set("action", action);
  url.searchParams.forEach((value, key) => {
    if (key !== "action") upstreamUrl.searchParams.set(key, value);
  });

  const outgoing: Record<string, string> = { Accept: "application/json" };
  if (token) outgoing.Authorization = `Bearer ${token}`;

  // Preserve per-visitor rate limiting: every call reaches PHP from the Next
  // server's single address, so without this the login throttle would be
  // shared by the whole site. trustedClientIp() uses x-real-ip / the last XFF
  // hop — NOT the client-forgeable leftmost, which let attackers reset the
  // admin login + forgot-password throttles on every request.
  const clientIp = trustedClientIp(h);
  if (clientIp) outgoing["X-Forwarded-For"] = clientIp;

  // Stream the body through unchanged (JSON or multipart uploads).
  let body: ArrayBuffer | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    body = await request.arrayBuffer();
    const contentType = h.get("content-type");
    if (contentType) outgoing["Content-Type"] = contentType;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl.toString(), {
      method: request.method,
      headers: outgoing,
      body,
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return failure(
      aborted
        ? "The admin API timed out — is the backend running?"
        : "Cannot reach the admin API — is the backend running on :8000?",
      502,
    );
  } finally {
    clearTimeout(timer);
  }

  // The upstream rejected the body as too large (PHP upload_max_filesize /
  // post_max_size). It answers with an HTML error page, so this has to run
  // before the JSON parse — otherwise the admin sees a bare status code.
  if (upstream.status === 413) {
    return failure(TOO_LARGE_MESSAGE, 413);
  }

  let payload: AdminEnvelope;
  try {
    payload = (await upstream.json()) as AdminEnvelope;
  } catch {
    return failure(
      `Admin API returned a non-JSON response (HTTP ${upstream.status})`,
      upstream.status || 502,
    );
  }

  // Dead/expired token: drop the cookie so the panel signs in cleanly instead
  // of replaying an HttpOnly cookie page script cannot remove.
  if (upstream.status === 401) {
    jar.delete(ADMIN_COOKIE);
    return Response.json(payload, { status: 401 });
  }

  // On login, move the token out of the response body into the HttpOnly
  // cookie so it never becomes readable by page script.
  if (LOGIN_ACTIONS.has(action) && payload.data && typeof payload.data === "object") {
    const data = { ...payload.data };
    const minted = typeof data.token === "string" ? data.token : "";
    if (minted) {
      jar.set(ADMIN_COOKIE, minted, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: ADMIN_COOKIE_MAX_AGE,
      });
    }
    delete data.token;
    payload = { ...payload, data };
  }

  // Logout revokes server-side (the response above) and clears the cookie.
  if (action === "logout") {
    jar.delete(ADMIN_COOKIE);
  }

  return Response.json(payload, { status: upstream.status });
}

export async function GET(request: Request): Promise<Response> {
  return forward(request);
}

export async function POST(request: Request): Promise<Response> {
  return forward(request);
}
