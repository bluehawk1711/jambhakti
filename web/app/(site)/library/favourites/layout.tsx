import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Your Favourite Bhajans",
  description:
    "The bhajans you saved on Jambhakti, synced across the web app and the mobile app.",
  path: "/library/favourites",
  noIndex: true,
});

export default function FavouritesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
