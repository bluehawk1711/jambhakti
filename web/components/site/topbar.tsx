"use client";

/**
 * Top bar — AuraBeats TopBar port.
 *
 * Their header: page title + engine note on the left, search pill in the
 * middle, light/dark toggle + avatar on the right. We keep exactly that:
 * no bell (notifications don't exist here), no Glassy/Modern switch or
 * accent picker (user decision: light/dark only).
 */

import { useRouter } from "next/navigation";
import { ChevronDown, Download, Search, UserRound, Wifi } from "lucide-react";

import { ThemeToggle } from "@/components/theme-toggle";
import { GOOGLE_PLAY_URL } from "@/lib/site/app-links";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

/** Longest-prefix route label — drives the title and the phone subtitle. */
export function routeLabel(pathname?: string): string {
  const path = pathname ?? "/";
  const map: Array<[string, string]> = [
    ["/search", "Search"],
    ["/bhajans", "All Bhajans"],
    ["/popular", "Popular"],
    ["/recent", "Recently Played"],
    ["/library/favourites", "Favourites"],
    ["/library/albums", "Albums"],
    ["/library/songs", "Songs"],
    ["/library/artists", "Artists"],
    ["/library/playlists", "Playlists"],
    ["/library", "Your Library"],
    ["/playlist", "Playlist"],
    ["/album", "Album"],
    ["/artist", "Artist"],
    ["/profile/settings", "Settings"],
    ["/profile/edit", "Edit profile"],
    ["/profile", "Profile"],
    ["/terms", "Terms of Service"],
    ["/privacy", "Privacy Policy"],
    ["/login", "Sign in"],
  ];
  let label = "Discover";
  let best = 0;
  for (const [prefix, text] of map) {
    if (
      (path === prefix || path.startsWith(`${prefix}/`)) &&
      prefix.length > best
    ) {
      best = prefix.length;
      label = text;
    }
  }
  return label;
}

export function SiteTopbar({ pathname }: { pathname?: string }) {
  const router = useRouter();
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);

  const initials = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();
  const onSearch = pathname === "/search";

  return (
    <header className="sticky top-0 z-40 hidden shrink-0 items-center gap-2.5 border-b border-line bg-elev/80 px-3 py-2.5 backdrop-blur-xl sm:gap-4 sm:px-6 sm:py-3 md:flex">
      {/* Title + engine note (their routeLabel + failover line) */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-black tracking-tight text-ink drop-shadow-sm sm:text-xl">
          {routeLabel(pathname)}
        </p>
        <p className="mt-0.5 hidden items-center gap-1.5 text-xs font-medium text-ink3 sm:flex">
          <Wifi className="h-3.5 w-3.5 shrink-0 text-accent drop-shadow-[0_0_8px_var(--c-accent)]" />
          Jambh Bhakti - Your Personal Free Bhajan App
        </p>
      </div>

      {/* Search pill — hidden on /search so the page keeps one search field */}
      {!onSearch && (
        <button
          type="button"
          onClick={() => router.push("/search")}
          className="focus-ring glass-inset hidden items-center gap-2 rounded-full border border-line/80 bg-foreground/[0.03] px-4 py-2.5 text-xs text-ink3 transition hover:border-accent hover:text-accent lg:flex"
        >
          <Search className="h-3.5 w-3.5" />
          Search bhajans, artists, albums
          <ChevronDown className="h-3 w-3 -rotate-90 opacity-60" />
        </button>
      )}

      <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
        <a
          href={GOOGLE_PLAY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="focus-ring inline-flex h-10 items-center gap-2 rounded-full bg-accent px-3 text-xs font-bold text-white transition hover:brightness-110"
        >
          <Download className="size-4" aria-hidden />
          <span>Get it on Google Play</span>
        </a>
        <ThemeToggle
          className={cn(
            "size-10 rounded-full border border-line text-ink2",
            "hover:border-accent/50 hover:bg-transparent hover:text-ink",
          )}
        />

        <button
          type="button"
          aria-label={user ? "Open profile" : "Sign in"}
          onClick={() => (user ? router.push("/profile") : openAuth())}
          className="focus-ring flex size-10 items-center justify-center rounded-full bg-elev text-sm font-bold text-ink ring-1 ring-line transition-shadow hover:ring-accent/50"
        >
          {user?.avatarUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element -- see
               ProfileAvatar: Google's CDN is not in remotePatterns. */
            <img
              src={user.avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="size-10 rounded-full object-cover"
            />
          ) : user ? (
            <span>{initials}</span>
          ) : (
            <UserRound className="size-4.5 text-ink3" />
          )}
        </button>
      </div>
    </header>
  );
}
