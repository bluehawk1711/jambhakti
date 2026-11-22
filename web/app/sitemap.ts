import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site/seo";

/** Public, indexable routes. Personal pages and /search are intentionally out. */
const PUBLIC_PATHS: Array<{ path: string; priority: number }> = [
  { path: "/", priority: 1 },
  { path: "/bhajans", priority: 0.9 },
  { path: "/popular", priority: 0.9 },
  { path: "/library", priority: 0.8 },
  { path: "/library/songs", priority: 0.8 },
  { path: "/library/albums", priority: 0.8 },
  { path: "/library/artists", priority: 0.8 },
  { path: "/library/playlists", priority: 0.8 },
  { path: "/about", priority: 0.5 },
  { path: "/contact", priority: 0.5 },
  { path: "/privacy", priority: 0.3 },
  { path: "/terms", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PUBLIC_PATHS.map(({ path, priority }) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency: path === "/" ? "daily" : "weekly",
    priority,
  }));
}
