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

import {
  SITE_API_TIMEOUT_MS,
  SITE_API_URL,
  SITE_PACKAGE_NAME,
  SITE_SALT_KEY,
} from "@/lib/site/config";

/** Uniform response shape consumed by lib/site/api.ts. */
export interface SiteProxyResponse {
  ok: boolean;
  /** Unwrapped ONLINE_MP3 payload (object or array) when ok. */
  data?: unknown;
  /** Error message when !ok. */
  msg?: string;
}

function sign(salt: string): string {
  return createHash("md5").update(SITE_SALT_KEY + salt).digest("hex");
}

function failure(msg: string, status = 200): Response {
  const body: SiteProxyResponse = { ok: false, msg };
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
  const payload: Record<string, unknown> = {
    method_name: method,
    sign: sign(salt),
    salt,
    package_name: SITE_PACKAGE_NAME,
    ...(params && typeof params === "object" ? params : {}),
  };

  // Backend does urldecode(base64_decode($data)) — standard base64 passed
  // through encodeURIComponent keeps +/= intact through the form body.
  const encoded = encodeURIComponent(
    Buffer.from(JSON.stringify(payload), "utf-8").toString("base64"),
  );

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SITE_API_TIMEOUT_MS);

  let upstream: Response;
  try {
    upstream = await fetch(SITE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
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

  if (!upstream.ok) {
    return failure(`Music API responded with HTTP ${upstream.status}`);
  }

  let payloadJson: { ONLINE_MP3?: unknown };
  try {
    payloadJson = (await upstream.json()) as { ONLINE_MP3?: unknown };
  } catch {
    return failure("Music API returned a non-JSON response");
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
      return failure(String(first.msg ?? "Request rejected by the API"));
    }
  }

  const body: SiteProxyResponse = { ok: true, data: inner };
  return Response.json(body);
}
