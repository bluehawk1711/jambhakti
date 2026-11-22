import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Devotional Albums — Stream Bhajan Albums Free",
  description:
    "Browse full devotional albums — bhajans, aartis and kirtans — and play every track free on Jambh Bhakti, on the web or in the mobile app.",
  path: "/library/albums",
});

export default function AlbumsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
