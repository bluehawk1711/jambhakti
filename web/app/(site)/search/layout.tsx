import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Search Bhajans, Artists & Albums",
  description:
    "Search the Jambh Bhakti library by song, artist, album or deity — bhajans, aartis, stotras and mantras.",
  path: "/search",
  noIndex: true,
});

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
