import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Popular Bhajans & Trending Devotional Songs",
  description:
    "The bhajans listeners play most this week — trending aartis, stotras and kirtans, updated daily on Jambh Bhakti and free to stream.",
  path: "/popular",
});

export default function PopularLayout({ children }: { children: React.ReactNode }) {
  return children;
}
