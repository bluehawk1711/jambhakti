import type { Metadata } from "next";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "Edit Profile",
  description: "Update your Jambh Bhakti profile details.",
  path: "/profile/edit",
  noIndex: true,
});

export default function EditProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
