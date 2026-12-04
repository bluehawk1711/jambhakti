"use client";

/**
 * Track rows for a *user* (locally created) playlist — PlayableTrack rows
 * with play-on-click, current-track highlight and a remove button, mirroring
 * the editorial SongList but fed straight from useSitePlaylists.
 */

import Image from "next/image";
import { Pause, Play, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Equalizer } from "@/components/site/ab/ui";
import { SortableTrack, TrackSort } from "@/components/site/sortable-track";
import { formatTime } from "@/lib/site/mappers";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSitePlaylists } from "@/lib/site/store/useSitePlaylists";
import type { PlayableTrack } from "@/lib/site/types";
import { cn } from "@/lib/utils";

export function UserPlaylistTracks({
  playlistId,
  tracks,
}: {
  playlistId: string;
  tracks: PlayableTrack[];
}) {
  const removeTrack = useSitePlaylists((s) => s.removeTrack);
  const reorderTracks = useSitePlaylists((s) => s.reorderTracks);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const ids = tracks.map((track) => String(track.id));
  const move = async (from: number, to: number) => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      await reorderTracks(playlistId, from, to, tracks);
    } catch {
      toast.error("Couldn't save the new playlist order");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <TrackSort ids={ids} titles={tracks.map((track) => track.title)} move={move}>
      <div role="list" aria-label="Playlist songs" aria-busy={saving} className="space-y-1.5">
        {tracks.map((track, index) => (
          <UserTrackRow
            key={track.id}
            track={track}
            tracks={tracks}
            index={index}
            saving={saving}
            move={move}
            onRemove={() => removeTrack(playlistId, track.id)}
          />
        ))}
      </div>
    </TrackSort>
  );
}

function UserTrackRow({
  track,
  tracks,
  index,
  onRemove,
  saving,
  move,
}: {
  track: PlayableTrack;
  tracks: PlayableTrack[];
  index: number;
  onRemove: () => void;
  saving: boolean;
  move: (from: number, to: number) => void;
}) {
  const isCurrent = useSitePlayer((state) => state.queue[state.index]?.id === track.id);
  const isPlaying = useSitePlayer((state) => state.isPlaying);

  const handlePlay = () => {
    if (isCurrent) {
      useSitePlayer.getState().toggle();
      return;
    }
    useSitePlayer.getState().play(track, tracks, index);
  };

  return (
    <SortableTrack
      id={String(track.id)}
      title={track.title}
      index={index}
      count={tracks.length}
      move={move}
      disabled={saving}
      className={cn(
        "group h-14 gap-1 rounded-xl border border-transparent px-2 transition-colors duration-200 ease-house sm:gap-3",
        "bg-elevated/40 hover:border-hairline hover:bg-elevated focus-within:bg-elevated",
        isCurrent && "border-hairline bg-elevated",
      )}
    >
      <span className="hidden w-6 shrink-0 justify-center text-xs tabular-nums text-subtle sm:flex">
        {isCurrent && isPlaying ? (
          <Equalizer active />
        ) : (
          index + 1
        )}
      </span>

      <button
        type="button"
        onClick={handlePlay}
        aria-label={`${isCurrent && isPlaying ? "Pause" : "Play"} ${track.title}`}
        className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-elevated ring-1 ring-hairline transition-all duration-200 ease-house hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
      >
        {track.artwork ? (
          <Image src={track.artwork} alt="" fill sizes="40px" className="object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center text-muted-foreground">
            ♪
          </span>
        )}
        <span className="absolute inset-0 hidden items-center justify-center bg-black/55 text-white group-hover:flex">
          {isCurrent && isPlaying ? (
            <Pause className="size-4 fill-current" />
          ) : (
            <Play className="size-4 fill-current" />
          )}
        </span>
      </button>

      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-sm font-semibold transition-colors duration-200",
            isCurrent && "text-primary",
          )}
        >
          {track.title}
        </span>
        <span className="block truncate text-xs text-subtle">
          {track.artist || "Unknown artist"}
        </span>
      </span>

      <span className="hidden w-12 shrink-0 text-right text-xs tabular-nums text-subtle sm:block">
        {track.duration > 0 ? formatTime(track.duration) : ""}
      </span>

      <button
        type="button"
        onClick={onRemove}
        disabled={saving}
        aria-label={`Remove ${track.title} from this playlist`}
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
      >
        <Trash2 className="size-4" />
      </button>
    </SortableTrack>
  );
}

