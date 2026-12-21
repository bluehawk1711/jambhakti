import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return pageMeta({
    title: "Devotional bhajan",
    description:
      "Listen to this bhajan free on Jambh Bhakti — stream bhajans, aartis and kirtans on the web or in the app.",
    path: `/song/${id}`,
  });
}

export default function SongLayout({ children }: { children: React.ReactNode }) {
  return children;
}
