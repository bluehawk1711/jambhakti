#!/usr/bin/env node
/**
 * Site session smoke test (Node, no test runner).
 *
 * Regression guard for the listener session in app/api/site/route.ts and
 * lib/site/api.ts: a stale/forged `jb_site_token` must
 *   • answer HTTP 200 with a JSON envelope (not an HTML/empty error)
 *   • carry `code: -3` so the client signs the listener out instead of
 *     matching on translated message text
 *   • clear the HttpOnly cookie in the same response, so the next call is a
 *     clean anonymous one
 *   • leave public (no user_id) calls loading data — the site must not stop
 *     loading catalogue pages just because a session died
 *
 * Usage (needs `next dev`/`next start` running, e.g. on :3000):
 *   node tests/site-session.mjs --base=http://localhost:3000
 *
 * The positive control (login → authenticated call) needs a throwaway
 * listener account; pass one and it runs, otherwise it is reported as SKIP:
 *   node tests/site-session.mjs --email=<user@example.com> --pass=<password>
 * or set SITE_TEST_EMAIL / SITE_TEST_PASS.
 */

const args = process.argv.slice(2).reduce((acc, arg) => {
  if (arg.startsWith("--")) {
    const eq = arg.indexOf("=");
    if (eq > -1) acc[arg.slice(2, eq)] = arg.slice(eq + 1);
  }
  return acc;
}, {});

const BASE = (args.base ?? process.env.SITE_BASE_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);
const EMAIL = args.email ?? process.env.SITE_TEST_EMAIL ?? "";
const PASS = args.pass ?? process.env.SITE_TEST_PASS ?? "";

const SESSION_COOKIE = "jb_site_token";
/** 64 hex chars is the real token shape — long enough to pass client checks. */
const STALE_TOKEN = "a".repeat(64);

let passed = 0;
let failed = 0;

function check(name, ok, note = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${name.padEnd(58)} ${ok ? "PASS" : "FAIL"}  ${ok ? "" : note}`);
}

function skip(name, why) {
  console.log(`${name.padEnd(58)} SKIP  ${why}`);
}

/** Next's Response supports getSetCookie(); fall back to the joined header. */
function setCookies(res) {
  if (typeof res.headers.getSetCookie === "function") return res.headers.getSetCookie();
  const raw = res.headers.get("set-cookie");
  return raw ? [raw] : [];
}

function sessionCookie(res) {
  return setCookies(res).find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? "";
}

/** An empty value, Max-Age=0 or a 1970 expiry all mean "cleared". */
function isCleared(raw) {
  if (!raw) return false;
  const value = raw.slice(SESSION_COOKIE.length + 1).split(";")[0];
  return value === "" || /max-age=0/i.test(raw) || /expires=thu, 01 jan 1970/i.test(raw);
}

async function siteCall(body, { cookie } = {}) {
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (cookie !== undefined) headers.Cookie = cookie;
  const res = await fetch(`${BASE}/api/site`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    redirect: "manual",
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    // Assertions report the status and cookie headers for non-JSON replies.
  }
  return { res, json };
}

// ------------------------------------------------- stale cookie is rejected
const stale = await siteCall(
  { method: "favourite_post", params: { user_id: 1, page: 1, type: "song" } },
  { cookie: `${SESSION_COOKIE}=${STALE_TOKEN}` },
);

check("stale cookie -> HTTP 200", stale.res.status === 200, `http=${stale.res.status}`);
check(
  "stale cookie -> JSON {ok:false}",
  stale.json !== null && stale.json.ok === false,
  JSON.stringify(stale.json),
);
check(
  "stale cookie -> code -3 (expired session)",
  stale.json?.code === -3,
  JSON.stringify(stale.json),
);
check(
  "stale cookie -> no leaked session data",
  stale.json !== null && stale.json.data === undefined,
  JSON.stringify(stale.json),
);

const cleared = sessionCookie(stale.res);
check("stale cookie -> session cookie cleared", isCleared(cleared), cleared);

// ------------------------------------------- user_id without any cookie is 401
const noCookie = await siteCall({
  method: "favourite_post",
  params: { user_id: 1, page: 1, type: "song" },
});
check(
  "user_id without cookie -> code -3",
  noCookie.json?.code === -3,
  JSON.stringify(noCookie.json),
);

// ---------------------------------- catalogue still loads for anonymous callers
const guestHome = await siteCall({ method: "home", params: { user_id: 0 } });
check(
  "anonymous home still loads",
  guestHome.res.status === 200 && guestHome.json?.ok === true,
  `http=${guestHome.res.status} body=${JSON.stringify(guestHome.json)?.slice(0, 160)}`,
);

// ------------------------------------------------- rejected sign-in is an error
// A wrong email answers success:"0" with a message. The proxy used to pass
// that rejection row through as a successful payload, so the sign-in modal
// found no user id and said "the API returned no user id" instead of
// "account not found".
const unknown = await siteCall({
  method: "user_login",
  params: {
    type: "Normal",
    email: "definitely-not-a-listener@jambhakti.invalid",
    password: "not-the-password",
  },
});
check(
  "unknown email -> HTTP 200",
  unknown.res.status === 200,
  `http=${unknown.res.status}`,
);
check(
  "unknown email -> JSON {ok:false}",
  unknown.json !== null && unknown.json.ok === false,
  JSON.stringify(unknown.json),
);
check(
  "unknown email -> carries the backend reason",
  /not found|invalid|incorrect/i.test(String(unknown.json?.msg ?? "")),
  JSON.stringify(unknown.json),
);
check(
  "unknown email -> no session cookie issued",
  isCleared(sessionCookie(unknown.res)) || sessionCookie(unknown.res) === "",
  sessionCookie(unknown.res),
);

// --------------------------------------------------- positive control (optional)
if (!EMAIL || !PASS) {
  skip("valid login -> session works", "pass --email/--pass to run");
} else {
  const login = await siteCall({
    method: "user_login",
    params: { type: "Normal", email: EMAIL, password: PASS },
  });
  const issued = sessionCookie(login.res);
  const userId = Number(login.json?.data?.[0]?.user_id ?? 0);

  check(
    "valid login -> ok with token cookie",
    login.json?.ok === true && issued !== "" && !isCleared(issued),
    `body=${JSON.stringify(login.json)?.slice(0, 160)} cookie=${issued}`,
  );
  check("valid login -> cookie is HttpOnly", /;\s*HttpOnly/i.test(issued), issued);

  if (issued !== "" && userId > 0) {
    const token = issued.slice(SESSION_COOKIE.length + 1).split(";")[0];
    const profile = await siteCall(
      { method: "user_profile", params: { user_id: userId } },
      { cookie: `${SESSION_COOKIE}=${token}` },
    );
    check(
      "valid session -> authenticated call ok",
      profile.json?.ok === true && profile.json?.code === undefined,
      `http=${profile.res.status} body=${JSON.stringify(profile.json)?.slice(0, 160)}`,
    );
  }
}

// ------------------------------------------------------------------------ done
console.log("\n------------------------------------------------------------");
console.log(`${passed} passed, ${failed} failed${failed === 0 ? "  (ALL GREEN)" : ""}`);
process.exit(failed === 0 ? 0 : 1);
