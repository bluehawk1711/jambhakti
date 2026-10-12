"use client";

/**
 * Phone bottom tab bar — exact RN AnimatedTabBar parity: Home / Albums /
 * Library / Profile, active tab highlighted with the saffron pill.
 * The mini player docks directly above this bar (RN PlayerBar parity).
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Disc3, Home, Library, User } from "lucide-react";

import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Home", href: "/", icon: Home, match: (p: string) => p === "/" },
  {
    label: "Albums",
    href: "/library/albums",
    icon: Disc3,
    match: (p: string) => p.startsWith("/library/albums") || p.startsWith("/album/"),
  },
  {
    label: "Library",
    href: "/library",
    icon: Library,
    match: (p: string) =>
      p === "/library" ||
      p.startsWith("/library/artists") ||
      p.startsWith("/library/songs") ||
      p.startsWith("/library/playlists") ||
      p.startsWith("/library/favourites") ||
      p.startsWith("/popular"),
  },
  {
    label: "Profile",
    href: "/profile",
    icon: User,
    match: (p: string) => p.startsWith("/profile") || p.startsWith("/artist/"),
  },
] as const;

function TabBar({ pathname }: { pathname: string | null }) {
  // AuraBeats MobileNav port, tightened: 3rem tiles → ≈58px total height
  // (owner: "tab bar way too big in height"). PlayerBar's mobile offset
  // (3.75rem) and the shell's bottom padding track this size.
  const hidden = useSiteUi((s) => s.tabHidden);
  const setTabHidden = useSiteUi((s) => s.setTabHidden);

  // Scroll behaviour: down → slide out of view, up → slide back in.
  // The panel <main id="site-scroll"> is the scroller in app mode; window
  // is watched too so standalone layouts behave the same.
  useEffect(() => {
    let last = -1;
    const onScroll = () => {
      const panel = document.getElementById("site-scroll");
      const y = panel ? panel.scrollTop : window.scrollY;
      if (last < 0) {
        last = y;
        return;
      }
      const delta = y - last;
      if (Math.abs(delta) < 6) return;
      last = y;
      setTabHidden(delta > 0 && y > 60);
    };
    const panel = document.getElementById("site-scroll");
    window.addEventListener("scroll", onScroll, { passive: true });
    panel?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      panel?.removeEventListener("scroll", onScroll);
    };
  }, [setTabHidden]);

  // Route changes reset the panel scroll — always show the bar again.
  useEffect(() => {
    setTabHidden(false);
  }, [pathname, setTabHidden]);

  return (
    <nav
      aria-label="Primary"
      aria-hidden={hidden || undefined}
      className={cn(
        "blur-panel fixed inset-x-0 bottom-0 z-40 border-x-0! border-b-0! px-2 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+0.25rem)]",
        "transition-transform duration-300 ease-house md:hidden",
        hidden && "translate-y-full pointer-events-none",
      )}
    >
      <ul className="grid grid-cols-4 gap-1">
        {TABS.map((tab) => {
          const active = pathname !== null && tab.match(pathname);
          const Icon = tab.icon;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-ring relative flex min-h-[3rem] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[10px] font-semibold transition-all",
                  active
                    ? "bg-accent/15 text-accent shadow-[0_12px_28px_-20px_var(--c-accent)]"
                    : "text-ink3 hover:bg-foreground/5 hover:text-ink",
                )}
              >
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] transition-all",
                    active && "scale-110 text-accent",
                  )}
                />
                <span className="max-w-full truncate px-1">{tab.label}</span>
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-x-4 top-0 h-[2px] rounded-full bg-accent"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Active-tab reader — suspended for dynamic routes under cacheComponents. */
function ActiveTabBar() {
  const pathname = usePathname();
  return <TabBar pathname={pathname} />;
}

export function MobileTabBar() {
  // cacheComponents: usePathname on dynamic routes (/album/[id]) needs a
  // Suspense boundary — the static shell shows an unhighlighted tab bar.
  return (
    <Suspense fallback={<TabBar pathname={null} />}>
      <ActiveTabBar />
    </Suspense>
  );
}
