"use client";

/**
 * Left navigation — AuraBeats Sidebar port.
 *
 * Design source: aurabeats/src/components/Sidebar.tsx
 * - md+: floating rounded-[2rem] glass panel beside the content panel,
 *   collapsible to a 5rem icon rail (persisted in localStorage).
 * - Sections: MAIN → Your playlists (user-created + editorial rows, create
 *   button opens the create dialog) → Collection (badges for Favourites /
 *   Recently Played).
 * - Active item: bg-accent/15 + text-accent + left dot + icon glow.
 * - Collapsed rail: tooltips (ab Tooltip) on every icon.
 * - Below md the panel is hidden — the phone keeps MobileTabBar/drawer.
 *
 * User playlists live in useSitePlaylists (localStorage — the web twin of
 * the app's local SQLite playlists); editorial ones stay server-side.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock,
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  LogIn,
  LogOut,
  MoreHorizontal,
  Music2,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
import { Artwork, IconButton, Tooltip } from "@/components/site/ab/ui";
import { PlaylistNameDialog } from "@/components/site/playlist-name-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFavourites, usePlaylists, useAppDetails } from "@/lib/site/queries";
import { usePlaylistUi } from "@/lib/site/store/usePlaylistUi";
import { useSiteFavourites } from "@/lib/site/store/useSiteFavourites";
import {
  useSitePlaylists,
  playlistCover,
  type UserPlaylist,
} from "@/lib/site/store/useSitePlaylists";
import { useSiteRecent } from "@/lib/site/store/useSiteRecent";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

interface NavEntry {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

/** Their MAIN block, minus Live Radio (we don't ship radio). */
const MAIN: NavEntry[] = [
  { label: "Discover", href: "/", icon: Home },
  { label: "All Bhajans", href: "/bhajans", icon: ListMusic },
  { label: "Search", href: "/search", icon: Search },
  { label: "Your Library", href: "/library", icon: Library },
  { label: "Popular", href: "/popular", icon: BarChart3 },
];

/** Their COLLECTION block — Downloads/About skipped, our Albums/Songs kept. */
const COLLECTION: NavEntry[] = [
  { label: "Favourites", href: "/library/favourites", icon: Heart },
  { label: "Recently Played", href: "/recent", icon: Clock },
  { label: "Albums", href: "/library/albums", icon: Disc3 },
  { label: "Songs", href: "/library/songs", icon: Music2 },
  { label: "Settings", href: "/profile/settings", icon: Settings },
];

const SIDEBAR_COLLAPSED_KEY = "jambhakti_sidebar_collapsed";

/** Match "/" exactly, everything else as a prefix (nested library routes). */
function isActive(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Collapsed rail icons get a hover tooltip; expanded rows keep plain links. */
function MaybeTooltip({
  collapsed,
  label,
  children,
}: {
  collapsed: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (!collapsed) return <>{children}</>;
  return (
    <Tooltip content={label} position="right">
      {children}
    </Tooltip>
  );
}

/* --------------------------------- item ---------------------------------- */

const NavItemButton = function NavItemButton({
  entry,
  active,
  collapsed,
  badge,
  onNavigate,
}: {
  entry: NavEntry;
  active: boolean;
  collapsed: boolean;
  /** Hidden when 0/undefined — AuraBeats badge behaviour. */
  badge?: number;
  /** Called after a nav press — the mobile drawer closes itself. */
  onNavigate?: () => void;
}) {
  const Icon = entry.icon;
  return (
    <MaybeTooltip collapsed={collapsed} label={entry.label}>
      <Link
        href={entry.href}
        aria-current={active ? "page" : undefined}
        aria-label={entry.href === "/" ? "Discover bhajans" : undefined}
        onClick={onNavigate}
        className={cn(
          "focus-ring relative flex items-center gap-3 rounded-2xl text-sm font-semibold transition-colors duration-150",
          active
            ? "bg-accent/15 text-accent"
            : "text-ink2 hover:bg-foreground/5 hover:text-ink",
          collapsed ? "mx-auto h-12 w-12 justify-center p-0" : "w-full px-4 py-3",
        )}
      >
        {active && !collapsed && (
          <span
            aria-hidden
            className="absolute top-1/2 left-1 h-5 w-1 -translate-y-1/2 rounded-full bg-accent"
          />
        )}
        <Icon
          className={cn(
            "h-5 w-5 shrink-0",
            active && "drop-shadow-[0_0_8px_var(--c-accent)]",
          )}
        />
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-left">{entry.label}</span>
            {badge !== undefined && badge > 0 && (
              <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[10px] font-bold tabular-nums text-ink">
                {badge > 99 ? "99+" : badge}
              </span>
            )}
          </>
        )}
      </Link>
    </MaybeTooltip>
  );
};

/* --------------------------------- groups --------------------------------- */

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-1 px-3 text-[10px] font-bold tracking-[0.16em] text-ink3 uppercase">
      {children}
    </p>
  );
}

/** Active-state reader — suspended so dynamic routes can prerender. */
function ActiveNavGroup({
  label,
  entries,
  collapsed,
  badges,
  onNavigate,
}: {
  label?: string;
  entries: NavEntry[];
  collapsed: boolean;
  badges?: Record<string, number | undefined>;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="space-y-1">
      {label && !collapsed && <SectionLabel>{label}</SectionLabel>}
      {entries.map((entry) => (
        <NavItemButton
          key={entry.href}
          entry={entry}
          active={isActive(pathname, entry.href)}
          collapsed={collapsed}
          badge={badges?.[entry.href]}
          onNavigate={onNavigate}
        />
      ))}
    </div>
  );
}

function NavGroup({
  label,
  entries,
  collapsed,
  badges,
  onNavigate,
}: {
  label?: string;
  entries: NavEntry[];
  collapsed: boolean;
  badges?: Record<string, number | undefined>;
  onNavigate?: () => void;
}) {
  // cacheComponents: usePathname on dynamic routes (/album/[id]) needs a
  // Suspense boundary — the static shell renders with no active highlight.
  return (
    <Suspense
      fallback={
        <div className="space-y-1">
          {label && !collapsed && <SectionLabel>{label}</SectionLabel>}
          {entries.map((entry) => (
            <NavItemButton
              key={entry.href}
              entry={entry}
              active={false}
              collapsed={collapsed}
              badge={badges?.[entry.href]}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      }
    >
      <ActiveNavGroup
        label={label}
        entries={entries}
        collapsed={collapsed}
        badges={badges}
        onNavigate={onNavigate}
      />
    </Suspense>
  );
}

/* -------------------------------- playlists ------------------------------- */

/** Editorial (admin-created) playlist row — link only. */
function PlaylistRow({
  playlist,
  onNavigate,
}: {
  playlist: { pid: number; playlist_name: string; playlist_image?: string };
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={`/playlist/${playlist.pid}`}
      title={playlist.playlist_name}
      onClick={onNavigate}
      className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors duration-150 hover:bg-foreground/5"
    >
      <Artwork
        src={playlist.playlist_image}
        alt={playlist.playlist_name}
        className="h-8 w-8 shrink-0"
        rounded="rounded-lg"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-ink2">
          {playlist.playlist_name}
        </span>
      </span>
    </Link>
  );
}

/** User-created playlist row — link + hover kebab (rename / delete). */
function UserPlaylistRow({
  playlist,
  onNavigate,
  onRename,
}: {
  playlist: UserPlaylist;
  onNavigate?: () => void;
  onRename: (playlist: UserPlaylist) => void;
}) {
  const remove = useSitePlaylists((s) => s.remove);

  const handleDelete = () => {
    remove(playlist.id);
    toast.info(`Deleted “${playlist.name}”`);
  };

  return (
    <div className="group/pl row flex w-full items-center gap-1 rounded-xl transition-colors duration-150 hover:bg-foreground/5">
      <Link
        href={`/playlist/${playlist.id}`}
        onClick={onNavigate}
        className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-1.5 text-left"
      >
        {playlistCover(playlist) ? (
          <Artwork
            src={playlistCover(playlist)}
            alt={playlist.name}
            className="h-8 w-8 shrink-0"
            rounded="rounded-lg"
          />
        ) : (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink/10 text-ink3">
            <ListMusic className="size-4" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-ink2">
            {playlist.name}
          </span>
        </span>
      </Link>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label={`Options for ${playlist.name}`}
              className="mr-1 flex size-7 shrink-0 items-center justify-center rounded-full text-ink3 opacity-0 transition-opacity group-hover/pl:opacity-100 focus-visible:opacity-100 focus-ring hover:text-ink data-[open]:opacity-100"
            />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem
            onClick={() => {
              onRename(playlist);
              onNavigate?.();
            }}
          >
            <Pencil className="mr-2 size-3.5" /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              handleDelete();
              onNavigate?.();
            }}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 size-3.5" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function PlaylistSection({ onNavigate }: { onNavigate?: () => void }) {
  const { data, isLoading } = usePlaylists(1);
  const editorial = (data?.items ?? []).slice(0, 8);
  const userPlaylists = useSitePlaylists((s) => s.playlists);
  const openCreate = usePlaylistUi((s) => s.openCreate);
  const [renaming, setRenaming] = useState<UserPlaylist | null>(null);
  const rename = useSitePlaylists((s) => s.rename);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between px-3">
        <p className="text-[10px] font-bold tracking-[0.16em] text-ink3 uppercase">
          Your playlists
        </p>
        <IconButton
          size="sm"
          aria-label="Create playlist"
          onClick={openCreate}
        >
          <Plus className="h-3.5 w-3.5" />
        </IconButton>
      </div>

      <div className="space-y-0.5">
        {/* User-created playlists (localStorage), newest first. */}
        <AnimatePresence initial={false}>
          {userPlaylists.map((playlist) => (
            <motion.div
              key={playlist.id}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <UserPlaylistRow
                playlist={playlist}
                onNavigate={onNavigate}
                onRename={setRenaming}
              />
            </motion.div>
          ))}
        </AnimatePresence>

        {userPlaylists.length === 0 && (
          <button
            type="button"
            onClick={openCreate}
            className="w-full rounded-xl border border-dashed border-line px-3 py-2.5 text-left text-xs text-ink3 transition hover:border-accent hover:text-accent focus-ring"
          >
            + Create your first playlist
          </button>
        )}

        {/* Editorial playlists (admin-created, server-side). */}
        {isLoading && userPlaylists.length === 0 && (
          <div className="space-y-1.5 px-2" aria-busy>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="skeleton h-8 rounded-lg" />
            ))}
          </div>
        )}

        {!isLoading && editorial.length > 0 && (
          <>
            <p className="mt-3 px-3 text-[10px] font-bold tracking-[0.16em] text-ink3 uppercase opacity-70">
              Jambh Bhakti picks
            </p>
            {editorial.map((playlist) => (
              <PlaylistRow
                key={playlist.pid}
                playlist={playlist}
                onNavigate={onNavigate}
              />
            ))}
          </>
        )}
      </div>

      <PlaylistNameDialog
        open={renaming !== null}
        title="Rename playlist"
        submitLabel="Save"
        initialName={renaming?.name ?? ""}
        onClose={() => setRenaming(null)}
        onSubmit={(name) => {
          if (renaming) {
            rename(renaming.id, name);
            toast.success("Playlist renamed");
          }
          setRenaming(null);
        }}
      />
    </div>
  );
}

/* --------------------------------- nav body -------------------------------- */

/** MAIN + playlists + Collection — shared by the desktop panel and the drawer. */
function NavBody({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const userId = useSiteUser((s) => s.user?.userId);
  const favourites = useFavourites(1, userId);
  const recentCount = useSiteRecent((s) => s.tracks.length);
  // Seeds come from useSyncFavourites (page 1 cache) — no extra request.
  const knownFavouriteIds = useSiteFavourites((s) => s.ids.length);

  const badges: Record<string, number | undefined> = {
    "/library/favourites":
      favourites.data?.total ?? (knownFavouriteIds > 0 ? knownFavouriteIds : undefined),
    "/recent": recentCount,
  };

  return (
    <div className="space-y-6">
      <NavGroup entries={MAIN} collapsed={collapsed} onNavigate={onNavigate} />

      {!collapsed && <PlaylistSection onNavigate={onNavigate} />}

      <NavGroup
        label="Collection"
        entries={COLLECTION}
        collapsed={collapsed}
        badges={badges}
        onNavigate={onNavigate}
      />
    </div>
  );
}

/* --------------------------------- auth footer ----------------------------- */

function AuthFooter({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const user = useSiteUser((s) => s.user);
  const signOut = useSiteUser((s) => s.signOut);
  const openAuth = useSiteUi((s) => s.openAuth);

  const itemClass =
    "focus-ring flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-ink2 transition-colors duration-150 hover:bg-foreground/5 hover:text-ink";

  return (
    <div className="mt-auto flex flex-col gap-1 border-t border-line pt-3">
      {user ? (
        <button
          type="button"
          className={itemClass}
          onClick={() => {
            signOut();
            onNavigate?.();
            // Logout lands on the home page (web flow decision).
            router.push("/");
          }}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          <span className="truncate">Log out</span>
        </button>
      ) : (
        <button
          type="button"
          className={cn(itemClass, "text-accent")}
          onClick={() => {
            openAuth();
            onNavigate?.();
          }}
        >
          <LogIn className="h-5 w-5 shrink-0" />
          <span className="truncate">Sign in</span>
        </button>
      )}
    </div>
  );
}

/** Drawer body — always expanded (the phone drawer has its own header). */
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="scroll-area flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pb-4">
      <NavBody collapsed={false} onNavigate={onNavigate} />
      <AuthFooter onNavigate={onNavigate} />
    </div>
  );
}

/* ---------------------------------- panel ---------------------------------- */

export function SiteSidebar() {
  const [collapsed, setCollapsed] = useState(false);

  // Backend logo (tbl_settings.app_logo via the public app_details API).
  // Falls back to the brand SVG below while loading or when none is set.
  const app = useAppDetails();
  const logoUrl = app.data?.app_logo_url?.trim() || undefined;

  // Read the persisted preference after mount (localStorage is unavailable
  // during SSR/hydration — the panel briefly renders expanded, like before).
  useEffect(() => {
    setCollapsed(
      window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1",
    );
  }, []);

  const toggleCollapse = () => {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      return next;
    });
  };

  const brandTile = (
    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(140deg,#ff8c33,#ff6b00_55%,#c2410c)] text-white shadow-[0_8px_20px_-6px_rgba(255,107,0,0.55)]">
      <BrandMark
        logoUrl={logoUrl}
        imgClassName="h-7 w-7 rounded-lg object-contain"
        fallbackClassName="h-6 w-6"
      />
      <span aria-hidden className="absolute inset-0 rounded-2xl ring-1 ring-white/20" />
    </span>
  );

  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        "relative z-30 hidden h-full shrink-0 flex-col overflow-hidden rounded-[2rem] border border-line bg-elev/85 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] backdrop-blur-xl transition-[width] duration-300 md:flex",
        collapsed ? "w-[5rem]" : "w-[17.5rem]",
      )}
    >
      {/* Brand + collapse toggle */}
      <div
        className={cn(
          "relative flex items-center pt-6 pb-4",
          collapsed ? "flex-col justify-center gap-3 px-0" : "justify-between px-5",
        )}
      >
        {!collapsed ? (
          <Link
            href="/"
            aria-label="Jambh Bhakti Devotional — go to Discover"
            className="focus-ring flex min-w-0 items-center gap-3 rounded-2xl"
          >
            {brandTile}
            <span className="min-w-0">
              <span className="block truncate text-base leading-tight font-black tracking-tight text-ink drop-shadow-sm">
                Jambh Bhakti
              </span>
              <span className="block truncate text-[10px] font-bold tracking-widest text-ink3 uppercase opacity-80">
                Devotional
              </span>
            </span>
          </Link>
        ) : (
          <MaybeTooltip collapsed label="Jambh Bhakti — Discover">
            <Link
              href="/"
              aria-label="Jambh Bhakti Devotional — go to Discover"
              className="focus-ring flex rounded-2xl"
            >
              {brandTile}
            </Link>
          </MaybeTooltip>
        )}

        <MaybeTooltip
          collapsed
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <IconButton
            size="sm"
            onClick={toggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "border border-line/50 transition-all hover:border-accent/50",
              collapsed &&
                "h-10 w-10 rounded-2xl border border-line/60 bg-elev/80 text-ink2 shadow-lg hover:border-accent/60 hover:text-accent",
            )}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </IconButton>
        </MaybeTooltip>
      </div>

      <nav
        className={cn(
          "scroll-area flex-1 overflow-y-auto pb-24",
          collapsed ? "px-2" : "px-3",
        )}
      >
        <NavBody collapsed={collapsed} />
      </nav>
    </aside>
  );
}
