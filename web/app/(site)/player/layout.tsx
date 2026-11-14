import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Now Playing",
  description: "The full-screen Jambhakti player.",
  path: "/player",
  noIndex: true,
});

export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
