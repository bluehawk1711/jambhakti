"use client";

/**
 * PopularTable — the full songs table that now lives on /popular.
 *
 * Sticky column header, rows of: index, cover, title + artist, album,
 * duration, heart. The old "listeners" column (and its "—" placeholder) is
 * gone; long Hindi titles truncate to one line via TrackRow.
 */

import { TrackRow } from "@/components/site/track-row";
import { EmptyState } from "@/components/site/media-strip";
import { toPlayableTrack } from "@/lib/site/mappers";
import type { ApiSong } from "@/lib/site/types";

interface PopularTableProps {
  songs: ApiSong[];
  loading?: boolean;
}

export function PopularTable({ songs, loading = false }: PopularTableProps) {
  if (loading) {
    return (
      <div className="space-y-1.5" aria-busy>
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="flex h-14 items-center gap-3 rounded-xl px-2"
          >
            <span className="w-5 text-xs text-subtle">{index + 1}</span>
            <span className="size-10 animate-pulse rounded-lg bg-elevated" />
            <span className="flex-1 space-y-2">
              <span className="block h-3.5 w-1/3 animate-pulse rounded bg-elevated" />
              <span className="block h-3 w-1/4 animate-pulse rounded bg-elevated" />
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (songs.length === 0) {
    return (
      <EmptyState
        title="No songs yet"
        hint="Once the backend is running, trending songs appear here."
      />
    );
  }

  const queue = songs.map((song) => toPlayableTrack(song));

  return (
    <section aria-label="Popular songs" className="space-y-1.5">
      {/* Sticky column labels — pins to the top of the panel scroller (the
          topbar lives outside it), opaque so rows never bleed through. */}
      <div
        className="sticky top-0 z-10 hidden items-center gap-3 border-b border-hairline bg-[var(--card)] px-2 pb-2 pt-1 text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase backdrop-blur md:flex"
      >
        <span className="w-5 text-center">#</span>
        <span className="size-10" aria-hidden />
        <span className="flex-1">Title</span>
        <span className="w-40">Album</span>
        <span className="w-12 text-right">Time</span>
        <span className="size-8" aria-hidden />
      </div>

      <div role="list" aria-label="Popular songs" className="space-y-1.5">
        {songs.map((song, index) => (
          <TrackRow
            key={`${song.id}-${index}`}
            song={song}
            queue={queue}
            index={index}
            showRank
            showAlbum
          />
        ))}
      </div>
    </section>
  );
}
