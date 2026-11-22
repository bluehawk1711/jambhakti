import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "All Bhajans — Every Devotional Song on Jambh Bhakti",
  description:
    "The complete Jambh Bhakti library: every bhajan, aarti, stotra and mantra in one list. Recently played sits on top, and the rest loads as you scroll — free to stream.",
  path: "/bhajans",
});

export default function BhajansLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
