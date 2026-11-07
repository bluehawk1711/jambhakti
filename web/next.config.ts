import type { NextConfig } from "next";

/**
 * Security headers.
 *
 * The admin bearer token is kept in an HttpOnly cookie by the /api/admin BFF
 * (app/api/admin/route.ts), so page script never holds it. There is therefore
 * no need to allow the PHP origin in `connect-src`: every credentialed call
 * the panel makes is same-origin. The CSP's job here is defence in depth —
 * blocking injected/stray scripts after an XSS, not protecting the token.
 *
 * This CSP still governs three other kinds of traffic:
 *
 *  1. The public site loads artwork and audio from the PHP backend over plain
 *     `<img src>` / `audio.src`, so `img-src`/`media-src` admit https (and
 *     http in dev) — otherwise artwork and playback are blocked.
 *  2. AdSense injects a third-party script and iframes.
 *  3. `frame-ancestors 'none'` keeps both panels out of hostile frames.
 */
const isDev = process.env.NODE_ENV !== "production";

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
// media/connect sources have to admit http:/ws. Production stays https-only.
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
  `connect-src 'self'${devMedia}`,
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
