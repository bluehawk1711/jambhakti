import { SiteFooter } from "@/components/site/site-footer";
import { SiteShell } from "@/components/site/site-shell";

/**
 * Music site route group — resolves to /, /library/*, /popular, /search,
 * /profile, /album/[id] … while the admin group keeps its own URLs untouched.
 * /terms & /privacy & /player drop the chrome inside SiteShell.
 *
 * The footer is rendered here (server) and passed into the client shell as a
 * slot. Importing it inside the client component made the shell render
 * client-only, which stripped the page content from the server HTML.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell footer={<SiteFooter />}>{children}</SiteShell>;
}
