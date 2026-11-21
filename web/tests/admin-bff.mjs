#!/usr/bin/env node
/**
 * Admin BFF + panel CSP smoke test (Node, no test runner).
 *
 * Covers the boundaries introduced by app/api/admin/route.ts:
 *   • login stores the bearer token in an HttpOnly, SameSite=Strict cookie and
 *     never returns it in the JSON body
 *   • the session works through the BFF and 401s once revoked
 *   • CSRF: a request without X-Admin-Request, or with a foreign Origin, is
 *     rejected before it reaches PHP
 *   • logout revokes server-side and clears the cookie
 *   • the panel's CSP is hardened: inline event handlers refused, objects,
 *     <base> and framing locked down, no wildcard script hosts
 *
 * Usage (needs `next dev`/`next start` running, e.g. on :3100):
 *   node tests/admin-bff.mjs --base=http://localhost:3100 \
 *        --user=<admin> --pass=<password>
 *
 * Credentials may also come from BFF_ADMIN_USER / BFF_ADMIN_PASS. Create a
 * throwaway admin for the run, then delete it — the test does not touch
 * catalogue data.
 */

const args = process.argv.slice(2).reduce((acc, arg) => {
  if (arg.startsWith("--")) {
    const eq = arg.indexOf("=");
    if (eq > -1) acc[arg.slice(2, eq)] = arg.slice(eq + 1);
  }
  return acc;
}, {});

const BASE = (args.base ?? process.env.BFF_BASE_URL ?? "http://localhost:3100").replace(
  /\/+$/,
  "",
);
const USER = args.user ?? process.env.BFF_ADMIN_USER ?? "";
const PASS = args.pass ?? process.env.BFF_ADMIN_PASS ?? "";

if (!USER || !PASS) {
  console.error(
    "Usage: node tests/admin-bff.mjs --base=http://localhost:3100 --user=<admin> --pass=<password>",
  );
  process.exit(2);
}

let passed = 0;
let failed = 0;

function check(name, ok, note = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${name.padEnd(58)} ${ok ? "PASS" : "FAIL"}  ${ok ? "" : note}`);
}

const SESSION_COOKIE = "jb_admin_session";
/** Minimal jar: the BFF only issues the one session cookie. */
let cookie = "";

function captureCookie(res) {
  const raw =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  const session = raw.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!session) return { session: "", cleared: false, raw: "" };
  const value = session.slice(SESSION_COOKIE.length + 1).split(";")[0];
  // An empty value or Max-Age=0 means the route cleared it.
  const cleared = value === "" || /max-age=0/i.test(session);
  if (!cleared) cookie = `${SESSION_COOKIE}=${value}`;
  return { session, cleared, raw: session };
}

async function call(action, { method = "GET", body, headers = {}, sendCookie = true } = {}) {
  // The BFF requires this CSRF header on every call; the "missing header"
  // case overrides it with an empty value.
  const requestHeaders = { Accept: "application/json", "X-Admin-Request": "1", ...headers };
  if (sendCookie && cookie) requestHeaders.Cookie = cookie;
  let payload;
  if (body !== undefined) {
    payload = JSON.stringify(body);
    requestHeaders["Content-Type"] = "application/json";
  }
  const res = await fetch(`${BASE}/api/admin?action=${encodeURIComponent(action)}`, {
    method,
    headers: requestHeaders,
    body: payload,
    redirect: "manual",
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    // Non-JSON responses are reported by the caller's status assertion.
  }
  return { res, json };
}

// ------------------------------------------------------------- login / session
const login = await call("login", {
  method: "POST",
  body: { username: USER, password: PASS },
});
const loginCookie = captureCookie(login.res);

check("login returns 200 + success", login.res.status === 200 && login.json?.success === 1, `http=${login.res.status} body=${JSON.stringify(login.json)}`);
check("login sets the session cookie", loginCookie.session !== "", loginCookie.raw);
check("session cookie is HttpOnly", /;\s*HttpOnly/i.test(loginCookie.raw), loginCookie.raw);
check("session cookie is SameSite=strict", /SameSite=strict/i.test(loginCookie.raw), loginCookie.raw);
check(
  "login body carries no token",
  Boolean(login.json?.data) && !("token" in login.json.data),
  JSON.stringify(login.json?.data),
);

if (loginCookie.session === "") {
  console.log("\nNo session cookie — aborting before authenticated checks.");
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(1);
}

const me = await call("me");
check("me with cookie -> 200", me.res.status === 200 && me.json?.success === 1, `http=${me.res.status} body=${JSON.stringify(me.json)}`);
check("me returns the signed-in admin", me.json?.data?.admin?.username === USER, JSON.stringify(me.json?.data));

// ---------------------------------------------------------------------- CSRF
const noHeader = await call("me", { headers: { "X-Admin-Request": "" } });
check("missing X-Admin-Request -> 403", noHeader.res.status === 403, `http=${noHeader.res.status} body=${JSON.stringify(noHeader.json)}`);

const badOrigin = await call("me", {
  headers: { "X-Admin-Request": "1", Origin: "https://evil.example" },
});
check("cross-origin request -> 403", badOrigin.res.status === 403, `http=${badOrigin.res.status} body=${JSON.stringify(badOrigin.json)}`);

// ----------------------------------------------------------------------- CSP
const page = await fetch(`${BASE}/login`, { headers: { Accept: "text/html" } });
const csp = page.headers.get("content-security-policy") ?? "";
await page.text();

check("admin page serves a CSP", csp !== "", csp);
check(
  "script-src is a host allow-list (no wildcard)",
  /script-src[^;]*'self'/.test(csp) && !/script-src[^;]*\*/.test(csp),
  csp,
);
check("inline event handlers are refused", /script-src-attr\s+'none'/.test(csp), csp);
check(
  "frames, <base> and objects are locked down",
  /frame-ancestors 'none'/.test(csp) &&
    /object-src 'none'/.test(csp) &&
    /base-uri 'self'/.test(csp),
  csp,
);
check("no dangling nonce/strict-dynamic", !/'nonce-|'strict-dynamic'/.test(csp), csp);

const sitePage = await fetch(`${BASE}/`, { headers: { Accept: "text/html" } });
const siteCsp = sitePage.headers.get("content-security-policy") ?? "";
await sitePage.text();
check("public site serves the same policy", siteCsp === csp, `site=${siteCsp}`);

// --------------------------------------------------------- route gate + logout
const anon = await fetch(`${BASE}/dashboard`, { redirect: "manual" });
check(
  "anonymous /dashboard redirects to /login",
  anon.status === 307 && (anon.headers.get("location") ?? "").includes("/login?next="),
  `http=${anon.status} location=${anon.headers.get("location")}`,
);

// Regression guard for the "login succeeds but stays on /login" bug.
//
// Next prefetches the routes it links to. A signed-out prefetch of
// /dashboard used to be redirected to /login?next=/dashboard, and Next then
// cached that redirect under the /dashboard key — so the post-login
// router.replace("/dashboard") replayed it and the admin never left the
// login screen. Prefetches must therefore NOT be redirected.
//
// The prefetch renders the whole admin shell, which is slow on a cold dev
// compile — give it room and report a timeout as a failure instead of
// crashing the suite.
let anonPrefetch;
try {
  anonPrefetch = await fetch(`${BASE}/dashboard`, {
    redirect: "manual",
    headers: { "next-router-prefetch": "1", purpose: "prefetch" },
    signal: AbortSignal.timeout(240_000),
  });
} catch (error) {
  anonPrefetch = { status: 0, headers: new Headers(), text: async () => "" };
  console.log(`(prefetch request failed: ${error.message})`);
}
check(
  "anonymous /dashboard prefetch is not redirected",
  anonPrefetch.status === 200,
  `http=${anonPrefetch.status} location=${anonPrefetch.headers.get("location")}`,
);
await anonPrefetch.text();

// --------------------------------------------------------------- upload limits
// An oversized upload used to reach the platform and come back as a bare
// 413 (or an HTML error page the panel could not parse). The BFF refuses it
// with a message an admin can act on.
const oversized = await call("song_save", {
  method: "POST",
  headers: { "Content-Type": "application/octet-stream" },
  body: "x".repeat(9 * 1024 * 1024),
});
check(
  "oversized upload -> 413 with a readable message",
  oversized.res.status === 413 &&
    /too large/i.test(String(oversized.json?.msg ?? "")),
  `http=${oversized.res.status} body=${JSON.stringify(oversized.json)}`,
);

const logout = await call("logout", { method: "POST" });
const logoutCookie = captureCookie(logout.res);
check("logout -> 200 revoked", logout.res.status === 200 && logout.json?.data?.revoked === true, `http=${logout.res.status} body=${JSON.stringify(logout.json)}`);
check("logout clears the cookie", logoutCookie.cleared, logoutCookie.raw);

const after = await call("me");
check("revoked session -> 401", after.res.status === 401, `http=${after.res.status} body=${JSON.stringify(after.json)}`);

// ------------------------------------------------------------------------ done
console.log("\n------------------------------------------------------------");
console.log(`${passed} passed, ${failed} failed${failed === 0 ? "  (ALL GREEN)" : ""}`);
process.exit(failed === 0 ? 0 : 1);
