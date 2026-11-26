import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  // `u-…` playlists belong to a listener account — never index them.
  const personal = id.startsWith("u-");
  return pageMeta({
    title: personal ? "Your playlist" : "Devotional playlist",
    description:
      "A devotional playlist on Jambh Bhakti — bhajans, aartis and kirtans ready to stream free.",
    path: `/playlist/${id}`,
    noIndex: personal,
  });
}

export default function PlaylistLayout({ children }: { children: React.ReactNode }) {
  return children;
}
