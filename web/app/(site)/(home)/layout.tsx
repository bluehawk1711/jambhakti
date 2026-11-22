import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  // The root title template appends "· Jambh Bhakti".
  title: "Free Bhajan & Devotional Music Streaming",
  description:
    "Stream bhajans, aartis, stotras and mantras free. Browse devotional playlists, albums and artists on Jambh Bhakti — on the web and in the app.",
  path: "/",
});

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
