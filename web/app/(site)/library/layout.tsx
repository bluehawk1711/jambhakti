import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Your Library — Devotional Playlists, Albums & Artists",
  description:
    "Everything you follow in one place: bhajan playlists, devotional albums, artists, songs and favourites, synced to your Jambh Bhakti account across web and mobile.",
  path: "/library",
});

export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
