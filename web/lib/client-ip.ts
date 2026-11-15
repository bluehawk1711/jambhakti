/**
 * Resolve the real client IP to forward to the PHP backend for rate limiting.
 *
 * SECURITY: the backend (jb_client_ip in includes/function.php) trusts the
 * X-Forwarded-For this BFF sets, because the BFF is a trusted proxy. So the
 * value we put there BECOMES the rate-limit key — it must not be something the
 * caller can forge.
 *
 * The caller can freely set `x-forwarded-for`, so its LEFTMOST hop is
 * attacker-controlled; using it (as the old code did) let an attacker send a
 * fresh IP on every request and defeat the admin login / forgot-password
 * throttles entirely. We instead trust, in order:
 *
 *   1. `x-real-ip` — set by the hosting edge (Vercel, nginx) to the true client
 *      and not overridable by the client when such an edge is in front.
 *   2. the LAST hop of `x-forwarded-for` — the entry the nearest trusted proxy
 *      appended (never the client-supplied leftmost).
 *
 * For this to be robust the web app must run behind an edge that sets
 * `x-real-ip` (Vercel does). A directly-internet-exposed Next server has no
 * trustworthy header at all — don't deploy it that way.
 */
export function trustedClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const hops = xff.split(",").map((h) => h.trim()).filter(Boolean);
    const last = hops[hops.length - 1];
    if (last) return last;
  }
  return "";
}
