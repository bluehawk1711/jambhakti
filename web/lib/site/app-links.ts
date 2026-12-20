export const GOOGLE_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.jambhbhakti.app";

const SITE_ORIGIN = "https://music.jambhbhakti.com";

/**
 * HTTPS App Link for the current website path. Verified Android installs open
 * in the app; without the app, the same URL stays on the website.
 */
export function appLinkForPath(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized.startsWith("//") || normalized.includes("\\")) {
    return `${SITE_ORIGIN}/`;
  }
  try {
    const url = new URL(normalized, SITE_ORIGIN);
    if (url.origin !== SITE_ORIGIN) return `${SITE_ORIGIN}/`;
    return url.toString();
  } catch {
    return `${SITE_ORIGIN}/`;
  }
}
