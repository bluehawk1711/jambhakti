import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site/seo";

/**
 * Crawl policy: the listening catalogue and legal pages are public; the admin
 * screens and the API are not. Personal pages (profile, favourites, history)
 * stay crawlable but carry noindex metadata, so crawlers can follow their
 * links without indexing account-specific views.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/login", "/push", "/settings", "/songs", "/users"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
