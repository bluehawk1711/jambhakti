/**
 * Site constants — mirror of mobile/lib/api/apiConfig.ts so the website and
 * the RN app talk to the same backend contract (api.md).
 */

/**
 * Backend endpoint the server proxy forwards to (server-side env preferred).
 *
 * Defaults to the deployed backend: the site is a read/write client of the
 * same database the Android app uses, so a checkout without env vars must not
 * silently fall back to a laptop-only localhost URL. Point `API_URL` at
 * http://localhost:8000/api.php to develop against a local PHP server.
 */
export const SITE_API_URL =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "https://jambhbhakti.wasmer.app/api.php";

/** md5(saltKey + salt) signing key — matches checkSignSalt() in the backend. */
export const SITE_SALT_KEY = "jambhakti1212";

/** Package allow-listed by the backend's checkSignSalt(). */
export const SITE_PACKAGE_NAME = "com.jambhbhakti.app";

/**
 * Ads master switch — the "one boolean to hide everything" from the brief.
 *
 * NEXT_PUBLIC_ADS_ENABLED=false hides every AdSlot at build/deploy time;
 * users can also flip adsEnabled at runtime (profile page, persisted in
 * localStorage) which overrides this default.
 */
export const ADS_ENABLED = process.env.NEXT_PUBLIC_ADS_ENABLED !== "false";

/**
 * Google Sign-In web client id (public, not a secret).
 *
 * Used by the listener auth modal through Google Identity Services; the ID
 * token Google returns is verified by api.php against GOOGLE_CLIENT_IDS in
 * the backend .env. Empty hides the Google button.
 */
export const SITE_GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

/** How long the server proxy waits on the PHP backend before giving up. */
export const SITE_API_TIMEOUT_MS = 15_000;
