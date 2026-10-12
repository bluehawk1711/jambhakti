"use client";

/**
 * Home sections — extracted from the home page so it stays readable:
 * quick access tiles, tab list, entity previews, streams preview with the
 * category filter, and the statistics block.
 */

import Link from "next/link";
import { ChevronRight, Clock, Heart, ListMusic, Mic } from "lucide-react";

import { Chip } from "@/components/site/ab/ui";
import { EmptyState } from "@/components/site/media-strip";
import { ListRow } from "@/components/site/list-row";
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
] as const;
export type TabKey = (typeof TAB_KEYS)[number];

export const TABS: { key: TabKey; label: string; seeAll?: string }[] = [
  { key: "playlists", label: "Playlists", seeAll: "/library/playlists" },
  { key: "artists", label: "Artists", seeAll: "/library/artists" },
  { key: "albums", label: "Albums", seeAll: "/library/albums" },
  { key: "streams", label: "Streams", seeAll: "/popular" },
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
  { label: "Recent", href: "/recent", icon: Clock, hint: "History" },
  { label: "Artists", href: "/library/artists", icon: Mic, hint: "By voice" },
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
            className="group blur-panel flex items-center gap-2.5 p-3 transition-transform duration-200 hover:-translate-y-1 focus-ring"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent transition-colors duration-200 group-hover:bg-accent group-hover:text-white">
              <Icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] leading-tight font-bold text-ink">
                {item.label}
              </span>
              <span className="block truncate text-xs leading-tight text-ink3">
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
    <div className="flex items-end justify-between gap-4 border-b border-line">
      {/* Saffron pill chips (AuraBeats Chip) — wrap instead of scroll, so no
          scrollbar ever appears next to the tab row. */}
      <div
        role="tablist"
        aria-label="Home sections"
        className="flex flex-wrap gap-2 pb-2.5"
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
                "focus-ring shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200",
                isActive
                  ? "border-transparent bg-accent text-white shadow-[0_8px_26px_-10px_var(--c-accent)]"
                  : "border border-line bg-foreground/[0.02] text-ink2 hover:border-accent/60 hover:text-ink",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {seeAllHref && (
        <Link
          href={seeAllHref}
          className="hidden shrink-0 items-center gap-1 pb-3 text-xs font-semibold text-ink3 transition-colors duration-200 hover:text-accent focus-ring sm:flex"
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
      {/* Category filter — saffron pills (AB Chip), picks the list below. */}
      <div
        role="tablist"
        aria-label="Song categories"
        className="flex flex-wrap gap-2"
      >
        <Chip
          active={selected === 0}
          role="tab"
          aria-selected={selected === 0}
          onClick={() => onSelect(0)}
        >
          All
        </Chip>
        {categories.map((category, index) => {
          const cid = Number(category.cid);
          const active = selected === index + 1;
          return (
            <Chip
              key={category.cid}
              active={active}
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(cid)}
            >
              {category.category_name}
            </Chip>
          );
        })}
      </div>

      <div role="list" className="space-y-1.5">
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

// Statistics were removed from home — see app/(site)/page.tsx.
