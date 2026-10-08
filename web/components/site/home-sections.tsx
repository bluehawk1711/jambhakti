"use client";

/**
 * Home sections — extracted from the home page so it stays readable:
 * quick access tiles, tab list, entity previews, streams preview with the
 * category filter, and the statistics block.
 */

import Link from "next/link";
import { ChevronRight, Clock, Heart, Headphones, ListMusic, Mic, Music2 } from "lucide-react";

import { EmptyState } from "@/components/site/media-strip";
import { ListRow } from "@/components/site/list-row";
import { StatCard } from "@/components/site/stat-card";
import { TrackRow } from "@/components/site/track-row";
import { Skeleton } from "@/components/ui/skeleton";
import { toPlayableTrack } from "@/lib/site/mappers";
import type { ApiAlbum, ApiArtist, ApiSong } from "@/lib/site/types";
import { cn } from "@/lib/utils";

export const TAB_KEYS = [
  "playlists",
  "artists",
  "albums",
  "streams",
  "friends",
] as const;
export type TabKey = (typeof TAB_KEYS)[number];

export const TABS: { key: TabKey; label: string; seeAll?: string }[] = [
  { key: "playlists", label: "Playlists", seeAll: "/library/playlists" },
  { key: "artists", label: "Artists", seeAll: "/library/artists" },
  { key: "albums", label: "Albums", seeAll: "/library/albums" },
  { key: "streams", label: "Streams", seeAll: "/popular" },
  { key: "friends", label: "Friends' playlists" },
];

/** Rows per tab — previews cap at 5-6 rows + "See all". */
export const PREVIEW_ROWS = 6;

export function RowSkeletons({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-1.5" aria-busy>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex h-14 items-center gap-3 rounded-xl px-2">
          <Skeleton className="size-10 rounded-lg" />
          <span className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </span>
        </div>
      ))}
    </div>
  );
}

// -------------------------------------------------------------- quick access

const QUICK_ACCESS = [
  { label: "Liked Songs", href: "/library/favourites", icon: Heart, hint: "Your hearts" },
  { label: "Recent", href: "/recent", icon: Clock, hint: "Listening history" },
  { label: "Artists", href: "/library/artists", icon: Mic, hint: "Browse by voice" },
  { label: "Playlists", href: "/library/playlists", icon: ListMusic, hint: "Curated mixes" },
] as const;

export function QuickAccess() {
  return (
    <nav
      aria-label="Quick access"
      className="grid grid-cols-2 gap-3 md:grid-cols-4"
    >
      {QUICK_ACCESS.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.label}
            href={item.href}
            className="group flex items-center gap-3 rounded-xl border border-hairline bg-elevated p-3 transition-all duration-200 ease-house hover:-translate-y-0.5 hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-white">
              <Icon className="size-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">
                {item.label}
              </span>
              <span className="block truncate text-xs text-subtle">
                {item.hint}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

// ----------------------------------------------------------------- tab list

export function TabList({
  active,
  onSelect,
  seeAllHref,
}: {
  active: TabKey;
  onSelect: (key: TabKey) => void;
  seeAllHref?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-hairline">
      <div
        role="tablist"
        aria-label="Home sections"
        className="flex gap-5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((tab) => {
          const isActive = tab.key === active;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(tab.key)}
              className={cn(
                "relative shrink-0 pb-3 text-sm font-medium whitespace-nowrap transition-colors duration-200 ease-house",
                "focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary transition-all duration-200 ease-house",
                  isActive ? "opacity-100" : "opacity-0",
                )}
              />
            </button>
          );
        })}
      </div>

      {seeAllHref && (
        <Link
          href={seeAllHref}
          className="hidden shrink-0 items-center gap-1 pb-3 text-xs font-semibold text-muted-foreground transition-colors duration-200 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none sm:flex"
        >
          See all
          <ChevronRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ previews

export function EntityRow({
  title,
  subtitle,
  image,
  href,
}: {
  title: string;
  subtitle: string;
  image?: string;
  href: string;
}) {
  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      image={image}
      href={href}
      right={<ChevronRight className="size-4 shrink-0 text-subtle" />}
    />
  );
}

export function ArtistPreview({ artists }: { artists: ApiArtist[] }) {
  if (artists.length === 0) {
    return (
      <EmptyState
        title="No artists yet"
        hint="Artists published in the admin panel show up here."
      />
    );
  }
  return (
    <div className="space-y-1.5">
      {artists.slice(0, PREVIEW_ROWS).map((artist) => (
        <EntityRow
          key={artist.id}
          title={artist.artist_name}
          subtitle="Artist"
          image={artist.artist_image_thumb || artist.artist_image}
          href={`/artist/${artist.id}`}
        />
      ))}
    </div>
  );
}

export function AlbumPreview({ albums }: { albums: ApiAlbum[] }) {
  if (albums.length === 0) {
    return (
      <EmptyState
        title="No albums yet"
        hint="Albums published in the admin panel show up here."
      />
    );
  }
  return (
    <div className="space-y-1.5">
      {albums.slice(0, PREVIEW_ROWS).map((album) => (
        <EntityRow
          key={album.aid}
          title={album.album_name}
          subtitle="Album"
          image={album.album_image_thumb || album.album_image}
          href={`/album/${album.aid}`}
        />
      ))}
    </div>
  );
}

export function StreamsPreview({
  songs,
  loading,
  categories,
  selected,
  onSelect,
}: {
  songs: ApiSong[];
  loading: boolean;
  categories: { cid: string | number; category_name: string }[];
  /** 0 = no category selected (trending). */
  selected: number;
  onSelect: (cid: number) => void;
}) {
  if (loading) return <RowSkeletons />;

  if (songs.length === 0) {
    return (
      <EmptyState
        title="Nothing streaming yet"
        hint="Publish songs in the admin panel and they show up here."
      />
    );
  }

  const queue = songs.map((song) => toPlayableTrack(song));

  return (
    <div className="space-y-3">
      {/* Category filter — picks the list below (radio stations retired). */}
      <div
        role="tablist"
        aria-label="Song categories"
        className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selected === 0}
          onClick={() => onSelect(0)}
          className={cn(
            "shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-all duration-200 ease-house",
            selected === 0
              ? "border-primary bg-primary text-white"
              : "border-hairline text-muted-foreground hover:border-primary/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none",
          )}
        >
          All
        </button>
        {categories.map((category, index) => {
          const cid = Number(category.cid);
          const active = selected === index + 1;
          return (
            <button
              key={category.cid}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(cid)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-all duration-200 ease-house",
                active
                  ? "border-primary bg-primary text-white"
                  : "border-hairline text-muted-foreground hover:border-primary/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none",
              )}
            >
              {category.category_name}
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        {songs.slice(0, PREVIEW_ROWS).map((song, index) => (
          <TrackRow
            key={`${song.id}-${index}`}
            song={song}
            queue={queue}
            index={index}
            showAlbum
          />
        ))}
      </div>
    </div>
  );
}

// -------------------------------------------------------------- statistics

export function StatisticsBlock({
  likes,
  tracks,
  streams,
  likesHint,
}: {
  likes: string;
  tracks: string;
  streams: string;
  likesHint?: string;
}) {
  return (
    <section aria-label="Statistics" className="space-y-3">
      <h2 className="px-1 text-[11px] font-semibold tracking-[0.16em] text-subtle uppercase">
        Statistics
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Likes" value={likes} icon={Heart} hint={likesHint} />
        <StatCard label="Tracks" value={tracks} icon={Music2} />
        <StatCard label="Streams" value={streams} icon={Headphones} />
      </div>
    </section>
  );
}
