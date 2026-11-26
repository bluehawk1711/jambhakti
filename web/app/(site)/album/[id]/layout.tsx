import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return pageMeta({
    title: "Devotional album",
    description:
      "Listen to the full devotional album free on Jambh Bhakti — bhajans, aartis and kirtans with play-all and artist details.",
    path: `/album/${id}`,
  });
}

export default function AlbumLayout({ children }: { children: React.ReactNode }) {
  return children;
}
