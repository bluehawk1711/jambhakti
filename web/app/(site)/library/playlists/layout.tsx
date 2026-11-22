import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Devotional Playlists — Bhajans by Mood & Deity",
  description:
    "Curated bhajan playlists for morning puja, evening aarti, festivals and quiet listening — free to stream on Jambh Bhakti, updated every week.",
  path: "/library/playlists",
});

export default function PlaylistsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
