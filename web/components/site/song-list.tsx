"use client";

/**
 * Shared song list — plain column of TrackRows with the queue pre-built once
 * per data change (one toPlayableTrack pass, not per row).
 */

import { TrackRow } from "@/components/site/track-row";
import { EmptyState } from "@/components/site/media-strip";
import { toPlayableTrack } from "@/lib/site/mappers";
import type { ApiSong, PlayableTrack } from "@/lib/site/types";

interface SongListProps {
  songs: ApiSong[];
  emptyTitle?: string;
  emptyHint?: string;
}

export function SongList({ songs, emptyTitle, emptyHint }: SongListProps) {
  if (songs.length === 0) {
    return (
      <EmptyState
        title={emptyTitle ?? "No songs yet"}
        hint={emptyHint ?? "Songs published by the admin panel will appear here."}
      />
    );
  }

  const queue: PlayableTrack[] = songs.map((song) => toPlayableTrack(song));

  return (
    <div role="table" aria-label="Songs" className="space-y-1.5">
      {songs.map((song, index) => (
        <TrackRow
          key={`${song.id}-${index}`}
          song={song}
          queue={queue}
          index={index}
        />
      ))}
    </div>
  );
}
