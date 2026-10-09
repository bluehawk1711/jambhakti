"use client";

/**
 * Desktop left nav — SidebarNav.
 *
 * Design notes (dashboard redesign):
 * - Premium, non-admin feel: no filled blocks, no promo card, hairline divider
 *   only. The active item is coral text + a 3px coral indicator on the left.
 * - >= lg (1024px): 208px with labels. md–lg: 76px icon-only rail (tooltips).
 * - Below md the rail is gone — phones use MobileTabBar instead.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { toast } from "sonner";
import {
  Clock,
  Disc3,
  Heart,
  Home,
  ListMusic,
  LogIn,
  LogOut,
  Music2,
  Plus,
  Settings,
  Sparkles,
  BarChart3,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { usePlaylists } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

interface NavEntry {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

/** Primary nav — Home / Playlists (no stats page: the brief dropped it). */
const PRIMARY_NAV: NavEntry[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "Playlists", href: "/library/playlists", icon: ListMusic },
  { label: "Popular", href: "/popular", icon: BarChart3 },
];

/** "YOUR MUSIC" — personal library shortcuts. */
const YOUR_MUSIC: NavEntry[] = [
  { label: "Favourites", href: "/library/favourites", icon: Heart },
  { label: "History", href: "/recent", icon: Clock },
  { label: "Albums", href: "/library/albums", icon: Disc3 },
  { label: "Songs", href: "/library/songs", icon: Music2 },
];

/** Playlist dot palette — cycles deterministically by index. */
const DOT_COLORS = [
  "#FF6A3D",
  "#30d158",
  "#0a84ff",
  "#ffd60a",
  "#bf5af2",
  "#ff375f",
  "#64d2ff",
  "#ac8e68",
] as const;

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="hidden px-3 pt-1 pb-1.5 text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase lg:block">
      {children}
    </p>
  );
}

function NavItem({
  entry,
  active,
  onNavigate,
}: {
  entry: NavEntry;
  active: boolean;
  /** Called after a nav press — the mobile drawer closes itself. */
  onNavigate?: () => void;
}) {
  const Icon = entry.icon;
  return (
    <Link
      href={entry.href}
      title={entry.label}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "group relative flex h-9 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200 ease-house",
        "focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
        active
          ? "text-primary"
          : "text-muted-foreground hover:bg-elevated hover:text-foreground",
      )}
    >
      {/* Thin left indicator — never a filled block. */}
      <span
        aria-hidden
        className={cn(
          "absolute left-0 w-[3px] rounded-r-full bg-primary transition-all duration-200 ease-house",
          active
            ? "h-5 -translate-x-0.5 opacity-100"
            : "h-0 opacity-0",
        )}
      />
      <Icon className="size-4.5 shrink-0" />
      <span className="truncate max-lg:hidden">{entry.label}</span>
    </Link>
  );
}

function NavGroupBody({
  label,
  entries,
  pathname,
  onNavigate,
}: {
  label?: string;
  entries: NavEntry[];
  /** null = prerendered shell (no active state yet). */
  pathname: string | null;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label={label ?? "Primary"} className="flex flex-col gap-0.5">
      {label && <SectionLabel>{label}</SectionLabel>}
      {entries.map((entry) => (
        <NavItem
          key={entry.href}
          entry={entry}
          onNavigate={onNavigate}
          active={
            pathname !== null &&
            (entry.href === "/"
              ? pathname === "/"
              : pathname === entry.href || pathname.startsWith(`${entry.href}/`))
          }
        />
      ))}
    </nav>
  );
}

/** Active-state reader — suspended inside a boundary for dynamic routes. */
function ActiveNavGroup({
  label,
  entries,
  onNavigate,
}: {
  label?: string;
  entries: NavEntry[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <NavGroupBody
      label={label}
      entries={entries}
      pathname={pathname}
      onNavigate={onNavigate}
    />
  );
}

function NavGroup({
  label,
  entries,
  onNavigate,
}: {
  label?: string;
  entries: NavEntry[];
  onNavigate?: () => void;
}) {
  // cacheComponents: usePathname on dynamic routes (/album/[id]) needs a
  // Suspense boundary — the static shell renders with no active highlight.
  return (
    <Suspense
      fallback={
        <NavGroupBody
          label={label}
          entries={entries}
          pathname={null}
          onNavigate={onNavigate}
        />
      }
    >
      <ActiveNavGroup
        label={label}
        entries={entries}
        onNavigate={onNavigate}
      />
    </Suspense>
  );
}

function PlaylistDot({ index }: { index: number }) {
  return (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full"
      style={{ backgroundColor: DOT_COLORS[index % DOT_COLORS.length] }}
    />
  );
}

function PlaylistLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { data, isLoading } = usePlaylists(1);
  const items = (data?.items ?? []).slice(0, 6);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-0.5 px-3" aria-busy>
        {Array.from({ length: 4 }, (_, index) => (
          <span
            key={index}
            className="h-3 w-full animate-pulse rounded bg-elevated"
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className="flex flex-col gap-0.5">
      {items.map((playlist, index) => (
        <Link
          key={playlist.pid}
          href={`/playlist/${playlist.pid}`}
          title={playlist.playlist_name}
          onClick={onNavigate}
          className="group flex h-8 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition-colors duration-200 ease-house hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
        >
          <PlaylistDot index={index} />
          <span className="truncate max-lg:hidden">
            {playlist.playlist_name}
          </span>
        </Link>
      ))}
    </div>
  );
}

function Brand() {
  return (
    <Link
      href="/"
      className="group flex h-11 items-center gap-2.5 px-2 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
      aria-label="Jambhakti home"
    >
      <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[linear-gradient(140deg,#ff8c33,#ff6b00_55%,#c2410c)] shadow-[0_6px_18px_-8px_rgba(255,107,0,0.9)] transition-transform duration-200 ease-house group-hover:scale-105">
        <Music2 className="size-4 text-white" />
      </span>
      <span className="text-[15px] font-bold tracking-tight max-lg:hidden">
        Jambhakti
      </span>
    </Link>
  );
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const signOut = useSiteUser((s) => s.signOut);

  const footerItem =
    "group relative flex h-9 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors duration-200 ease-house hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none";

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto pb-2">
      <div className="flex flex-col gap-4">
        <NavGroup entries={PRIMARY_NAV} onNavigate={onNavigate} />
        <NavGroup label="Your music" entries={YOUR_MUSIC} onNavigate={onNavigate} />
      </div>

      <div className="flex flex-col gap-0.5">
        <SectionLabel>Your playlists</SectionLabel>
        <PlaylistLinks onNavigate={onNavigate} />
        <button
          type="button"
          className={cn(footerItem, "mt-1 text-primary hover:text-primary")}
          onClick={() =>
            toast.info("Playlists", {
              description:
                "Playlist creation is coming to the web — build one in the app for now.",
            })
          }
        >
          <Plus className="size-4 shrink-0" />
          <span className="truncate max-lg:hidden">Create new playlist</span>
        </button>
      </div>

      <div className="mt-auto flex flex-col gap-0.5 border-t border-hairline pt-3">
        <Link
          href="/profile/settings"
          title="Settings"
          onClick={onNavigate}
          className={footerItem}
        >
          <Settings className="size-4 shrink-0" />
          <span className="truncate max-lg:hidden">Settings</span>
        </Link>

        {user ? (
          <button
            type="button"
            title="Log out"
            className={footerItem}
            onClick={() => signOut()}
          >
            <LogOut className="size-4 shrink-0" />
            <span className="truncate max-lg:hidden">Log out</span>
          </button>
        ) : (
          <button
            type="button"
            title="Sign in"
            className={cn(footerItem, "text-primary")}
            onClick={() => openAuth()}
          >
            <LogIn className="size-4 shrink-0" />
            <span className="truncate max-lg:hidden">Sign in</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function SiteSidebar() {
  return (
    <aside
      aria-label="Main navigation"
      className="sticky top-0 hidden h-svh w-[76px] shrink-0 flex-col border-r border-hairline bg-background px-3 pt-4 md:flex lg:w-52 lg:px-4"
    >
      <Brand />
      <SidebarNav />
      {/* Decorative breathing room at the very bottom of the rail. */}
      <span
        aria-hidden
        className="mt-3 hidden h-8 items-end justify-center text-[11px] tracking-[0.2em] text-subtle uppercase lg:flex"
      >
        <Sparkles className="size-3" />
      </span>
    </aside>
  );
}
