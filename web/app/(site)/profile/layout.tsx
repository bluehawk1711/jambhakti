import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Your Profile",
  description: "Your Jambh Bhakti account, listening stats and saved music.",
  path: "/profile",
  noIndex: true,
});

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
