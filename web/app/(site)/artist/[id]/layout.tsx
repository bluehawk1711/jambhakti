import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return pageMeta({
    title: "Devotional artist",
    description:
      "Explore a devotional artist's bhajans, aartis and kirtans on Jambh Bhakti — stream the full collection free.",
    path: `/artist/${id}`,
  });
}

export default function ArtistLayout({ children }: { children: React.ReactNode }) {
  return children;
}
