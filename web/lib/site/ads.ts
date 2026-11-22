/**
 * AdSense configuration shared by the site layout (loader + verification
 * meta), components/site/ad-slot.tsx and app/ads.txt/route.ts.
 *
 * Every value here is public — a publisher id and slot ids are visible in the
 * page source — and NEXT_PUBLIC_* values are inlined at build time, so a
 * deploy is required after changing any of them.
 *
 * Publisher id can be supplied either way:
 *   NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-1234567890123456   (preferred)
 *   NEXT_PUBLIC_ADSENSE_PUBLISHER_ID=pub-1234567890123456 (next-google-adsense
 *                                                          convention)
 */

export type AdVariant = "sidebar" | "banner" | "rail" | "mobile";

/** Google's public sample publisher id — never earns money. */
export const ADSENSE_TEST_CLIENT = "ca-pub-3940256099942544";

/**
 * Google's AdSense sample slot. Only used while test mode is on, so local and
 * staging builds show a real (test) creative before the account is approved.
 */
export const ADSENSE_TEST_SLOT = "1234567890";

/** Publisher ids are `pub-` + 16 digits; the site uses the `ca-` prefixed form. */
const PUBLISHER_ID_RE = /^(?:ca-)?pub-\d{16}$/;

function normalizeClient(value: string | undefined): string {
  const client = (value ?? "").trim();
  if (!PUBLISHER_ID_RE.test(client)) return "";
  return client.startsWith("ca-") ? client : `ca-${client}`;
}

const REAL_CLIENT = normalizeClient(
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT ||
    process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID,
);

const TEST_FLAG = process.env.NEXT_PUBLIC_ADSENSE_TEST;

/**
 * Test units are opt-in in production.
 *
 * The old default was `true` everywhere, so a live deploy that forgot
 * NEXT_PUBLIC_ADSENSE_TEST=false silently served Google's sample ads and
 * earned nothing. Dev/staging still defaults to test units.
 */
export const ADSENSE_TEST =
  TEST_FLAG !== undefined
    ? TEST_FLAG === "true"
    : process.env.NODE_ENV !== "production";

/**
 * Publisher used by the loader and `<ins>` units. Empty means no real
 * publisher is configured and test mode is off (production), so every slot
 * renders nothing instead of a blank/fake ad.
 */
export const ADSENSE_CLIENT =
  REAL_CLIENT || (ADSENSE_TEST ? ADSENSE_TEST_CLIENT : "");

/** `pub-…` form for ads.txt — never the test client. */
export const ADSENSE_PUBLISHER_ID = REAL_CLIENT.replace(/^ca-/, "");

/** Per-placement manual units; a missing id hides that placement. */
export const ADSENSE_SLOT_IDS: Record<AdVariant, string | undefined> = {
  sidebar: process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR,
  banner: process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER,
  rail: process.env.NEXT_PUBLIC_ADSENSE_SLOT_RAIL,
  mobile: process.env.NEXT_PUBLIC_ADSENSE_SLOT_MOBILE,
};

/**
 * Is any ad chrome allowed on this build at all?
 *
 * True only when a REAL publisher id is configured or test mode was switched
 * on explicitly (NEXT_PUBLIC_ADSENSE_TEST=true). The old behaviour defaulted
 * test mode on for every non-production build, so a local checkout with no
 * AdSense env whatsoever still loaded Google's sample publisher — and every
 * placement rendered a white placeholder box that could never be filled.
 */
export const ADSENSE_ACTIVE =
  REAL_CLIENT !== "" || TEST_FLAG === "true";

/**
 * Should this placement render a manual `<ins>` unit?
 *
 * Both an active publisher AND a unit id for the placement are required: a
 * box with no unit id can never be filled by Google, so it would only ever
 * show an empty white rectangle. (Auto Ads needs no markup here — the loader
 * in app/(site)/layout.tsx handles that case on its own.)
 */
export function adSlotReady(variant: AdVariant): boolean {
  if (!ADSENSE_ACTIVE) return false;
  return Boolean((ADSENSE_SLOT_IDS[variant] ?? "").trim());
}
