/**
 * Navigation helpers for the admin sign-in flow.
 *
 * Why this exists
 * ---------------
 * A successful login used to leave the admin on /login: the success toast
 * fired, but the dashboard never appeared. A refresh then worked.
 *
 * The cause was a poisoned client-side route cache. Next prefetches the
 * `<Link href="/dashboard">` on the login screen; that prefetch runs while
 * the visitor is signed out, so `proxy.ts` answers it with a redirect to
 * `/login?next=/dashboard`. Next stores the redirected payload under the
 * /dashboard cache key with the redirect target as its canonical URL
 * (`next/dist/client/components/router-reducer/fetch-server-response.js`:
 * `canonicalUrl = res.redirected ? responseUrl : originalUrl`), and the next
 * `router.replace("/dashboard")` replays that cached redirect — straight back
 * to /login.
 *
 * Two things fix it, and this module owns the second:
 *   1. `proxy.ts` no longer redirects prefetch requests (see isPrefetchRequest).
 *   2. The post-login navigation falls back to a hard navigation, so a stale
 *      cache entry can never strand the admin on the login screen.
 */

/** Minimal structural type for the Next router (avoids internal type paths). */
interface RouterLike {
  replace: (href: string, options?: { scroll?: boolean }) => void;
}

export const DEFAULT_ADMIN_DESTINATION = "/dashboard";

/**
 * Only same-site absolute paths are allowed through — an open redirect
 * (`//evil.example`) would let a crafted /login?next= link bounce a signed-in
 * admin off-site.
 */
export function safeAdminDestination(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_ADMIN_DESTINATION;
  if (!raw.startsWith("/") || raw.startsWith("//")) return DEFAULT_ADMIN_DESTINATION;
  return raw;
}

/** The `?next=` target of the current URL, if it is safe to use. */
export function currentAdminDestination(): string {
  if (typeof window === "undefined") return DEFAULT_ADMIN_DESTINATION;
  const next = new URLSearchParams(window.location.search).get("next");
  return safeAdminDestination(next);
}

/**
 * Navigate to the admin dashboard after signing in.
 *
 * The soft navigation keeps the SPA feel (and the success toast), the hard
 * navigation is the safety net: if the router did not land (stale prefetch,
 * interrupted transition) the browser asks the server again, and the server
 * sees the session cookie.
 */
export function navigateAfterAuth(
  router: RouterLike,
  destination: string = currentAdminDestination(),
  timeoutMs = 1500,
): void {
  const target = safeAdminDestination(destination);
  const path = target.split("?")[0];
  router.replace(target);

  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    if (window.location.pathname !== path) {
      window.location.assign(target);
    }
  }, timeoutMs);
}
