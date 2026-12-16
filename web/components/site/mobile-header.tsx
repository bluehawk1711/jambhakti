"use client";

/**
 * Phone top header — mirrors the RN app's HomeHeader (logo, search entry,
 * auth avatar) plus AuraBeats' mobile brand block: name stacked over the
 * current route label. Only rendered below md where the desktop topbar hides.
 */

import { useRouter } from "next/navigation";
import { Download, Menu, Search, UserRound } from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
import { routeLabel } from "@/components/site/topbar";
import { Button } from "@/components/ui/button";
import { GOOGLE_PLAY_URL } from "@/lib/site/app-links";
import { useAppDetails } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

export function MobileHeader({ pathname }: { pathname?: string }) {
  const router = useRouter();
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const toggleNav = useSiteUi((s) => s.toggleNav);
  const navOpen = useSiteUi((s) => s.navOpen);
  // Same logo the admin panel uses (tbl_settings.app_logo), with the bundled
  // copy in web/public as the fallback.
  const app = useAppDetails();

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-elev/80 px-3 backdrop-blur-xl md:hidden">
      {/* Main sidebar toggle — the desktop panel is hidden below md, so the
          header carries the only way into it. */}
      <Button
        variant="ghost"
        size="icon"
        className="size-9 shrink-0"
        aria-label="Open navigation menu"
        aria-expanded={navOpen}
        onClick={() => toggleNav()}
      >
        <Menu className="size-5" />
      </Button>

      {/* No aria-label: the visible brand + route label already name it, and
          an override that drops "Discover" fails label-content-name-match. */}
      <button
        type="button"
        className="flex min-w-0 items-center gap-2.5"
        onClick={() => router.push("/")}
      >
        <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(140deg,#ff8c33,#ff6b00_55%,#c2410c)] text-white shadow-[0_6px_16px_-8px_rgba(255,107,0,0.6)]">
          <BrandMark
            logoUrl={app.data?.app_logo_url}
            imgClassName="size-7 rounded-md object-contain"
            fallbackClassName="size-5.5"
          />
          <span aria-hidden className="absolute inset-0 rounded-xl ring-1 ring-white/20" />
        </span>
        <span className="flex min-w-0 flex-col items-start leading-tight">
          <span className="truncate text-sm font-black tracking-tight">
            Jambh Bhakti
          </span>
          <span className="truncate text-[10px] font-semibold text-subtle">
            {routeLabel(pathname)}
          </span>
        </span>
      </button>

      <div className="ml-auto flex items-center gap-1">
        <a
          href={GOOGLE_PLAY_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Get Jambh Bhakti on Google Play"
          title="Get it on Google Play"
          className="focus-ring flex size-9 shrink-0 items-center justify-center rounded-full text-accent transition hover:bg-accent/10"
        >
          <Download className="size-4.5" aria-hidden />
        </a>
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label="Search"
          onClick={() => router.push("/search")}
        >
          <Search className="size-4.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label={user ? "Profile" : "Sign in"}
          onClick={() => (user ? router.push("/profile") : openAuth())}
        >
          {user?.avatarUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element -- see
               ProfileAvatar: Google's CDN is not in remotePatterns. */
            <img
              src={user.avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="size-6 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-6 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UserRound className="size-3.5" />
            </span>
          )}
        </Button>
      </div>
    </header>
  );
}
