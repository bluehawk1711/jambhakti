import { NextResponse, type NextRequest } from "next/server";

/**
 * Next 16 proxy (the successor to middleware.ts). Two jobs:
 *
 *  1. Admin-panel gate. The session lives in the HttpOnly `jb_admin_session`
 *     cookie set by the /api/admin BFF; admin routes without it bounce to
 *     /login, and a signed-in visitor hitting /login goes to the dashboard.
 *     This is a routing guard, not the security boundary — admin_api.php still
 *     validates the bearer token on every request.
 *
 *  2. Content-Security-Policy for every page response.
 *
 * Why there is no nonce
 * ---------------------
 * `next.config.ts` enables `cacheComponents`, i.e. Partial Prerendering: the
 * HTML shell is prerendered once at build time and reused for every request.
 * A per-request nonce therefore cannot work — the shell's <script> tags are
 * emitted when no request exists, so they can never carry the current
 * request's nonce, and the policy would block the app's own bootstrap. The
 * two are documented as incompatible: nonce CSP needs fully dynamic HTML,
 * PPR needs a cached shell. This app keeps PPR.
 *
 * What the policy does instead
 * ----------------------------
 * Scripts come from an explicit host allow-list, and script execution is
 * constrained with directives that survive PPR:
 *
 *   • script-src-attr 'none' — no inline event handlers (onclick=, onerror=)
 *     and no `javascript:` URLs. React never emits either, so nothing
 *     legitimate breaks, and they are the cheapest XSS payload venue after
 *     <script> itself.
 *   • object-src 'none', base-uri 'self' — no plugin or <base> gadgets.
 *   • frame-ancestors 'none' (plus X-Frame-Options / nosniff in
 *     next.config.ts) — no clickjacking.
 *   • No wildcard hosts: only Next's own chunks and the AdSense hosts.
 *
 * If PPR is ever turned off, switching to a per-request nonce is a small
 * change: mint `btoa(crypto.randomUUID())` here, forward it on the request's
 * Content-Security-Policy header, and add `await connection()` to the admin
 * layouts so their HTML renders per request.
 */

const TOKEN_COOKIE = "jb_admin_session";

/** Every route rendered by the (admin) group, plus the admin login. */
const ADMIN_PREFIXES = [
  "/dashboard",
  "/songs",
  "/albums",
  "/artists",
  "/playlists",
  "/banners",
  "/categories",
  "/community",
  "/push",
  "/settings",
  "/users",
  "/login",
] as const;

const IS_DEV = process.env.NODE_ENV !== "production";

/**
 * Origins the backend serves artwork and audio from (e.g.
 * http://localhost:8000/images/14136_album.png). Production APIs are https,
 * which `https:` already covers — but a local backend is plain http, and a
 * production build run on localhost must still be able to show those images.
 * Allow-list the exact configured origins instead of opening `http:` up.
 */
function apiOrigins(): string[] {
  const values = [
    process.env.API_URL,
    process.env.NEXT_PUBLIC_API_URL,
    process.env.NEXT_PUBLIC_API_BASE,
  ];
  const origins = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    try {
      origins.add(new URL(value).origin);
    } catch {
      /* relative or malformed base — ignore, the request goes same-origin */
    }
  }
  return [...origins];
}

const API_ORIGINS = apiOrigins().join(" ");
const API_SRC = API_ORIGINS ? ` ${API_ORIGINS}` : "";

/** AdSense (components/site/ad-slot.tsx).
 *
 * adsbygoogle.js then dynamically loads more code; `ep2.adtrafficquality.google`
 * (sodar/verification) is required by current AdSense builds — omitting it
 * leaves the slot an empty white box and logs a CSP violation.
 */
const ADS_SCRIPT = [
  "https://pagead2.googlesyndication.com",
  "https://googleads.g.doubleclick.net",
  "https://tpc.googlesyndication.com",
  "https://ep2.adtrafficquality.google",
  "https://adservice.google.com",
  "https://www.googletagservices.com",
  "https://fundingchoicesmessages.google.com",
].join(" ");
const ADS_FRAME = [
  "https://googleads.g.doubleclick.net",
  "https://tpc.googlesyndication.com",
  "https://www.google.com",
  "https://ep2.adtrafficquality.google",
  "https://adservice.google.com",
  "https://fundingchoicesmessages.google.com",
].join(" ");
/** AdSense also issues XHR/fetch/beacons to these; without them in connect-src
 *  the calls are CSP-blocked (console violations, degraded fill/measurement). */
const ADS_CONNECT = [
  "https://pagead2.googlesyndication.com",
  "https://googleads.g.doubleclick.net",
  "https://tpc.googlesyndication.com",
  "https://ep2.adtrafficquality.google",
  "https://adservice.google.com",
  "https://www.google.com",
  "https://csi.gstatic.com",
  "https://fundingchoicesmessages.google.com",
].join(" ");

/**
 * Google Identity Services (components/site/google-sign-in-button.tsx).
 *
 * The loader is a script from accounts.google.com, the button itself renders
 * in an accounts.google.com iframe, and the flow talks back over connect-src.
 * Without these the button is blocked by CSP and the failure looks like a
 * broken integration, not a policy.
 */
const GIS_ORIGIN = "https://accounts.google.com";

function isAdminPath(pathname: string): boolean {
  return ADMIN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Is this a route prefetch rather than a real navigation?
 *
 * Next sends `next-router-prefetch: 1` (and `purpose: prefetch`) when it
 * warms the client-side route cache for a <Link>.
 *
 * Prefetches must NOT be redirected. A signed-out prefetch of /dashboard is
 * answered with a 307 to /login?next=/dashboard, and Next then caches that
 * redirected payload under the /dashboard key with the redirect target as its
 * canonical URL. The next `router.replace("/dashboard")` replays the cached
 * redirect and lands back on /login — which is why a successful admin login
 * showed its toast but never opened the dashboard (a refresh worked, because
 * a document request is never served from the client cache).
 *
 * Admin pages render no server-side data (everything is fetched through the
 * BFF with the HttpOnly cookie), so letting a prefetch through is safe: the
 * client-side AuthGuard still refuses to paint anything without a valid
 * session.
 */
function isPrefetchRequest(request: NextRequest): boolean {
  return (
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch"
  );
}

function buildCsp(): string {
  return [
    "default-src 'self'",
    // 'unsafe-inline' is required by the prerendered shell (see the header
    // comment); script-src-attr below still refuses inline handlers.
    `script-src 'self' 'unsafe-inline'${IS_DEV ? " 'unsafe-eval'" : ""} ${ADS_SCRIPT} ${GIS_ORIGIN}`,
    "script-src-attr 'none'",
    // Next/Tailwind inject inline <style>; inline CSS cannot execute script.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https:${API_SRC}${IS_DEV ? " http:" : ""}`,
    `media-src 'self' blob: https:${API_SRC}${IS_DEV ? " http:" : ""}`,
    "font-src 'self' data:",
    `connect-src 'self'${API_SRC} ${ADS_CONNECT} ${GIS_ORIGIN}${IS_DEV ? " http: ws: wss:" : ""}`,
    `frame-src 'self' ${ADS_FRAME} ${GIS_ORIGIN}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

/** Static for the life of the process — the policy has no per-request state. */
const CSP = buildCsp();

function seal(response: NextResponse): NextResponse {
  response.headers.set("Content-Security-Policy", CSP);
  return response;
}

export default function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  // Public site — no session gate, same hardened policy.
  if (!isAdminPath(pathname)) {
    return seal(NextResponse.next());
  }

  const signedIn = request.cookies.has(TOKEN_COOKIE);
  const isPrefetch = isPrefetchRequest(request);

  // Signed out → login (remember the destination for after sign-in).
  // Prefetches are let through so the client route cache never stores a
  // redirect under an admin route (see isPrefetchRequest).
  if (!signedIn) {
    if (pathname === "/login" || isPrefetch) {
      return seal(NextResponse.next());
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname);
    return seal(NextResponse.redirect(url));
  }

  // Signed in → skip the login screen.
  if (pathname === "/login") {
    const url = request.nextUrl.clone();
    const nextParam = url.searchParams.get("next");
    url.pathname =
      nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
        ? nextParam
        : "/dashboard";
    url.search = "";
    return seal(NextResponse.redirect(url));
  }

  return seal(NextResponse.next());
}

export const config = {
  // Run on page routes only — never on static assets, data fetches or the
  // API routes.
  //
  // /api is excluded on purpose: Next buffers the request body when a proxy
  // is in the chain (experimental.proxyClientMaxBodySize, 10 MB by default)
  // and hands the route handler only the buffered prefix. For a 10 MB upload
  // that means a silently truncated multipart body — the backend would then
  // reject a file that was never actually broken. The API routes do their own
  // auth and need no CSP.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?|webmanifest)$).*)",
  ],
};
