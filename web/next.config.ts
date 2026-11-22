import type { NextConfig } from "next";

/**
 * Security headers.
 *
 * The Content-Security-Policy is NOT here: proxy.ts owns it, so the policy
 * has exactly one source. A second CSP in headers() would intersect with it
 * and silently re-allow whatever the stricter of the two forbids. Everything
 * below is static, so headers() is still the right home.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
];

/**
 * Backend origin that serves artwork/audio (http locally, https in prod).
 * next/image only optimizes remote URLs whose host is declared here.
 */
function apiPattern() {
  const raw =
    process.env.API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    process.env.NEXT_PUBLIC_API_BASE ??
    "https://jambhbhakti.wasmer.app/api.php";
  try {
    const url = new URL(raw);
    return {
      protocol: url.protocol.replace(":", "") as "http" | "https",
      hostname: url.hostname,
      port: url.port || undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Allowed image hosts. The env-derived pattern above is the primary source,
 * but artwork URLs are built by the backend from its own request host — a
 * local PHP server (or another deployment) can therefore emit a host the env
 * never saw. next/image throws at render time for an undeclared host and
 * takes the whole page down with it, so the common hosts are listed here as
 * a safety net regardless of env.
 */
const remotePatterns = [
  apiPattern(),
  { protocol: "https" as const, hostname: "app.jambhbhakti.com" },
  // Any protocol, any port — the local PHP backend runs on :8000.
  { hostname: "localhost" },
  { hostname: "127.0.0.1" },
  { protocol: "https" as const, hostname: "jambhbhakti.wasmer.app" },
  { protocol: "https" as const, hostname: "jambhbhakti.com" },
].filter((pattern) => pattern !== null);

const nextConfig: NextConfig = {
  // Cache Components (Next 16): routes prerender as static shells; server
  // data reads must opt into caching via `use cache`. See admin-plan.md.
  cacheComponents: true,

  // Do not advertise the framework version to scanners.
  poweredByHeader: false,

  images: {
    remotePatterns,
    // Always on: localhost is a legitimate artwork host (local PHP backend),
    // and the guard would otherwise refuse exactly what remotePatterns allows.
    dangerouslyAllowLocalIP: true,
    // Backend images carry no Cache-Control of their own (PHP serves the files
    // directly), so the optimizer is the cache. One month matches Lighthouse's
    // "efficient cache lifetime" bar and keeps replaced artwork reasonably fresh.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Bundled brand assets are content-stable — cache them for a year.
      {
        source: "/brand/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
