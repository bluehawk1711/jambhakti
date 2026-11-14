import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Bhajan & Devotional Artists — Singers to Stream",
  description:
    "Discover devotional singers and bhajan artists, from classic playback voices to temple performers, and stream their songs free.",
  path: "/library/artists",
});

export default function ArtistsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
