import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Recently Played Bhajans",
  description:
    "Your listening history on Jambh Bhakti — pick up where you left off and replay recent bhajans.",
  path: "/recent",
  noIndex: true,
});

export default function RecentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
