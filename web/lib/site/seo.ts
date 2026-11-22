import type { Metadata } from "next";

/**
 * Public origin used for canonical URLs, Open Graph URLs and the sitemap.
 *
 * Set NEXT_PUBLIC_SITE_URL in the deployment environment; the production
 * domain is the fallback so local builds still emit absolute, correct URLs
 * (the audit runs against localhost, but canonical tags must point at the
 * canonical host, never at localhost).
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://music.jambhbhakti.com"
).replace(/\/$/, "");

/** Route of app/opengraph-image.tsx — the site-wide social card. */
const OG_IMAGE_PATH = "/opengraph-image";
const OG_IMAGE_ALT =
  "Jambh Bhakti — stream bhajans, aartis and stotras free";

interface PageMetaInput {
  title: string;
  description: string;
  /** Route path, e.g. "/library/albums" — becomes the canonical URL. */
  path: string;
  /** Personal / result pages: keep them out of the index but follow links. */
  noIndex?: boolean;
}

/**
 * Every route's metadata in one place: unique title + description, a
 * self-referencing canonical, and Open Graph / Twitter cards. The OG image is
 * supplied by app/opengraph-image.tsx (file convention).
 */
export function pageMeta({
  title,
  description,
  path,
  noIndex = false,
}: PageMetaInput): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: "Jambh Bhakti",
      type: "website",
      locale: "en_IN",
      images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: OG_IMAGE_ALT }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}
