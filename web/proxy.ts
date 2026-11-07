import { NextResponse, type NextRequest } from "next/server";

/**
 * Next 16 proxy (the successor to middleware.ts) — admin-panel gate.
 *
 * The admin session lives in the HttpOnly `jb_admin_session` cookie, set by
 * the /api/admin BFF (app/api/admin/route.ts). Any admin route without that
 * cookie bounces to /login, remembering where the visitor was headed; a
 * signed-in visitor hitting /login goes straight to the dashboard.
 *
 * This is a routing guard, not the security boundary: admin_api.php still
 * validates the bearer token on every request, and the BFF clears the cookie
 * on a 401.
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

function isAdminPath(pathname: string): boolean {
  return ADMIN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export default function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  if (!isAdminPath(pathname)) {
    return NextResponse.next();
  }

  const signedIn = request.cookies.has(TOKEN_COOKIE);

  // Signed out → login (remember the destination for after sign-in).
  if (!signedIn) {
    if (pathname === "/login") return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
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
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Run on page routes only — never on static assets or data fetches.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?)$).*)"],
};
