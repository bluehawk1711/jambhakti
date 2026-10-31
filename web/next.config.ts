import type { NextConfig } from "next";

/**
 * Security headers.
 *
 * The admin token lives in a JS-readable cookie (the panel is a static SPA
 * that must read it to build the Authorization header), so the CSP is the
 * main thing standing between an injected script and a stolen admin session.
 *
 * CAREFUL — this CSP governs three different kinds of traffic:
 *
 *  1. The admin panel calls the PHP backend DIRECTLY from the browser
 *     (lib/api.ts → NEXT_PUBLIC_API_BASE), so that origin must be in
 *     `connect-src`. It is read at BUILD time: if NEXT_PUBLIC_API_BASE is
 *     unset when `next build` runs, the origin is missing and every admin
 *     fetch is blocked — login, dashboard, every mutation.
 *  2. The public site loads artwork and audio from that same backend over
 *     plain `<img src>` / `audio.src`, so it also needs `img-src`/`media-src`.
 *     Over http:// (local dev, or a backend without TLS) an https-only
 *     policy blocks all artwork and all playback.
 *  3. AdSense injects a third-party script and iframes.
 */
const apiOrigin = (() => {
  const base = process.env.NEXT_PUBLIC_API_BASE;
  if (!base) return "";
  try {
    return new URL(base).origin;
  } catch {
    return "";
  }
})();

const isDev = process.env.NODE_ENV !== "production";

if (!isDev && !apiOrigin) {
  // Fail the build rather than ship a panel that cannot reach its API.
  throw new Error(
    "NEXT_PUBLIC_API_BASE must be set at build time: it is baked into the " +
      "admin API client AND into the CSP connect-src. Without it the admin " +
      "panel is blocked by its own Content-Security-Policy at runtime.",
  );
}

/** AdSense (components/site/ad-slot.tsx). */
const ADS_SCRIPT = [
  "https://pagead2.googlesyndication.com",
  "https://googleads.g.doubleclick.net",
  "https://tpc.googlesyndication.com",
].join(" ");
const ADS_FRAME = [
  "https://googleads.g.doubleclick.net",
  "https://tpc.googlesyndication.com",
  "https://www.google.com",
].join(" ");

// In dev the backend is typically http://localhost:8000 or a LAN IP, so the
// media/connect sources have to admit http:. Production stays https-only.
const devMedia = isDev ? " http: ws: wss:" : "";

const csp = [
  "default-src 'self'",
  // Next injects inline bootstrap/flight scripts; 'unsafe-eval' is only
  // needed by the dev-mode React refresh runtime.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${ADS_SCRIPT}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https:${isDev ? " http:" : ""}`,
  `media-src 'self' blob: https:${isDev ? " http:" : ""}`,
  "font-src 'self' data:",
  `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ""}${devMedia}`,
  `frame-src 'self' ${ADS_FRAME}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  // Cache Components (Next 16): routes prerender as static shells; server
  // data reads must opt into caching via `use cache`. See admin-plan.md.
  cacheComponents: true,

  // Do not advertise the framework version to scanners.
  poweredByHeader: false,

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
