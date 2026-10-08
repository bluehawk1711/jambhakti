import { SiteShell } from "@/components/site/site-shell";

/**
 * Music site route group — resolves to /, /library/*, /popular, /search,
 * /profile, /album/[id] … while the admin group keeps its own URLs untouched.
 * /terms & /privacy & /player drop the chrome inside SiteShell.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
