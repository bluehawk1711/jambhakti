import { SiteFooter } from "@/components/site/site-footer";
import { SiteShell } from "@/components/site/site-shell";
import { ADSENSE_ACTIVE, ADSENSE_CLIENT } from "@/lib/site/ads";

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
  return (
    <>
      {/*
        AdSense loader in the initial HTML: Google's verification crawler and
        Auto Ads both expect the script on every page, not only where a manual
        slot happens to mount. Manual units (components/site/ad-slot.tsx) wait
        for this script to define window.adsbygoogle before pushing. Omitted
        entirely when no publisher is configured (or test mode was not opted
        into), so a build with no AdSense env loads nothing from Google at all
        — the admin panel never loads ads either.
      */}
      {ADSENSE_ACTIVE && ADSENSE_CLIENT ? (
        <script
          async
          crossOrigin="anonymous"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
        />
      ) : null}
      <SiteShell footer={<SiteFooter />}>{children}</SiteShell>
    </>
  );
}
