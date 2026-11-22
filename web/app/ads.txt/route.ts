/**
 * /ads.txt — AdSense ownership declaration.
 *
 * Google fetches this at the domain root to verify which sellers may sell the
 * site's inventory. It is generated from the same env var as the loader so
 * the two can never disagree, and returns 404 (rather than a line naming the
 * test publisher) until a real publisher id is configured.
 */

import { ADSENSE_PUBLISHER_ID } from "@/lib/site/ads";

export function GET() {
  if (!ADSENSE_PUBLISHER_ID) {
    return new Response("ads.txt is not configured\n", {
      status: 404,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  return new Response(
    `google.com, ${ADSENSE_PUBLISHER_ID}, DIRECT, f08c47fec0942fa0\n`,
    {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        // Stable for a deploy; Google refetches periodically.
        "cache-control": "public, max-age=3600",
      },
    },
  );
}
