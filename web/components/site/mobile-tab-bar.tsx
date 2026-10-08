"use client";

/**
 * Phone bottom tab bar — exact RN AnimatedTabBar parity: Home / Albums /
 * Library / Profile, active tab highlighted with the saffron pill.
 * The mini player docks directly above this bar (RN PlayerBar parity).
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Disc3, Home, Library, User } from "lucide-react";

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
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-4">
        {TABS.map((tab) => {
          const active = pathname !== null && tab.match(pathname);
          const Icon = tab.icon;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 text-[0.65rem] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-14 items-center justify-center rounded-full transition-colors",
                    active && "bg-primary/15",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                {tab.label}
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
