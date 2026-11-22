import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "All Bhajan Songs — Stream Devotional Music Free",
  description:
    "The full Jambh Bhakti song library: bhajans, aartis, stotras and mantras, ready to stream free on any device, from phone to desktop.",
  path: "/library/songs",
});

export default function SongsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
