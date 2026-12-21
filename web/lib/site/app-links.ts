export const GOOGLE_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.jambhbhakti.app";

export const SITE_ORIGIN = "https://music.jambhbhakti.com";
export const SITE_HOST = "music.jambhbhakti.com";
export const APP_PACKAGE = "com.jambhbhakti.app";

/** Accept only the content routes that the mobile app knows how to open. */
export function safeContentPath(path: string): string | null {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    return null;
  }
  const rawPath = path.split(/[?#]/, 1)[0] ?? "";
  if (/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(rawPath)) return null;

  try {
    const url = new URL(path, SITE_ORIGIN);
    if (url.origin !== SITE_ORIGIN || url.hash) return null;
    const pathname = url.pathname.replace(/\/$/, "") || "/";
    const supported =
      /^\/$/.test(pathname) ||
      /^\/(?:song|album)\/[1-9]\d{0,9}$/.test(pathname) ||
      /^\/artist\/[a-zA-Z0-9_%.-]{1,100}$/.test(pathname) ||
      /^\/playlist\/(?:[1-9]\d{0,9}|u-[1-9]\d{0,9})$/.test(pathname) ||
      /^\/(?:bhajans|popular|albums|artists|songs|search|favourites|favorites|recent|profile|privacy|terms|playlists)$/.test(pathname) ||
      /^\/library(?:\/(?:songs|albums|artists|playlists|favourites|favorites))?$/.test(pathname);
    if (!supported) return null;
    return `${pathname}${url.search}`;
  } catch {
    return null;
  }
}

/** Browser route that attempts the app and falls back to the matching page. */
export function appLinkForPath(path: string): string {
  const safePath = safeContentPath(path);
  if (!safePath) return `${SITE_ORIGIN}/`;
  const url = new URL("/open", SITE_ORIGIN);
  url.searchParams.set("path", safePath);
  return url.toString();
}

export function customAppUriForPath(path: string): string {
  const safePath = safeContentPath(path) ?? "/";
  return `jambhbhakti://open?path=${encodeURIComponent(safePath)}`;
}

/** Android Chrome intent URI with an exact website fallback. */
export function androidIntentForPath(path: string): string {
  const safePath = safeContentPath(path) ?? "/";
  const fallback = new URL(safePath, SITE_ORIGIN).toString();
  return `intent://${SITE_HOST}${safePath}#Intent;scheme=https;package=${APP_PACKAGE};S.browser_fallback_url=${encodeURIComponent(fallback)};end`;
}
