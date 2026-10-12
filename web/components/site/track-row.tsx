"use client";

/**
 * TrackRow — the shared song row used by /popular, the home Streams tab,
 * library lists, search results and detail track lists.
 *
 * Both actions are auth-gated: play() opens the auth modal for guests (store
 * logic), the heart opens it here before firing the favourite mutation.
 * Duration comes from the catalog `mp3_duration` exposed by api.php.
 */

import { Pause, Play } from "lucide-react";

import { FavButton } from "@/components/site/fav-button";
import { RowKebab, type KebabAction } from "@/components/site/list-row";
import { durationToSeconds, toPlayableTrack } from "@/lib/site/mappers";
import { openAddToPlaylist } from "@/lib/site/store/usePlaylistUi";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import type { ApiSong, PlayableTrack } from "@/lib/site/types";
import { cn } from "@/lib/utils";

interface TrackRowProps {
  song: ApiSong;
  /** Full list this row belongs to — becomes the player queue. */
  queue: PlayableTrack[];
  /** Position inside that queue. */
  index: number;
  /** Show the # column (popular table parity). */
  showRank?: boolean;
  /** Show the album/category column (md+). */
  showAlbum?: boolean;
  /** Hide the duration column (narrow rails). */
  showDuration?: boolean;
  /** Optional three-dot menu (right rail). */
  actions?: KebabAction[];
  className?: string;
}

export function TrackRow({
  song,
  queue,
  index,
  showRank = false,
  showAlbum = false,
  showDuration = true,
  actions,
  className,
}: TrackRowProps) {
  const play = useSitePlayer((s) => s.play);
  const pause = useSitePlayer((s) => s.pause);
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  const isCurrent = useSitePlayer((s) => s.queue[s.index]?.id === song.id);

  const artwork = song.mp3_thumbnail_b || song.mp3_thumbnail_s;
  const duration = durationToSeconds(song.mp3_duration);
  const durationLabel = duration > 0 ? toTime(duration) : "";

  // Every row can save itself to a user playlist; callers can append more.
  const kebabActions: KebabAction[] = [
    ...(actions ?? []),
    {
      label: "Add to playlist",
      onSelect: () => openAddToPlaylist([toPlayableTrack(song)]),
    },
  ];

  const handlePlay = () => {
    if (isCurrent) {
      pause();
      return;
    }
    play(toPlayableTrack(song), queue, index);
  };

  return (
    <div
      role="listitem"
      className={cn(
        "group flex h-14 items-center gap-3 rounded-xl border border-transparent px-2 transition-colors duration-200 ease-house",
        "bg-elevated/40 hover:border-hairline hover:bg-elevated focus-within:bg-elevated",
        isCurrent && "border-hairline bg-elevated",
        className,
      )}
    >
      {/* Rank — plain number; play lives on the artwork only (two play
          icons on hover was reported as bad UX on /popular). */}
      {showRank ? (
        <span className="flex w-6 shrink-0 items-center justify-center text-xs tabular-nums text-subtle">
          {index + 1}
        </span>
      ) : null}

      {/* Artwork — doubles as the play control. */}
      <button
        type="button"
        onClick={handlePlay}
        aria-label={`${isCurrent && isPlaying ? "Pause" : "Play"} ${song.mp3_title}`}
        className={cn(
          "relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-elevated ring-1 ring-hairline transition-all duration-200 ease-house",
          "hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
        )}
      >
        {artwork ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={artwork} alt="" className="size-full object-cover" />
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
          {song.mp3_title}
        </span>
        <span className="block truncate text-xs text-subtle">
          {song.mp3_artist || "Unknown artist"}
        </span>
      </span>

      {showAlbum && (
        <span className="hidden w-40 truncate text-xs text-subtle md:block">
          {song.category_name || "—"}
        </span>
      )}

      {showDuration && (
        <span className="hidden w-12 shrink-0 text-right text-xs tabular-nums text-subtle sm:block">
          {durationLabel}
        </span>
      )}

      <FavButton
        songId={song.id}
        className="text-subtle hover:text-foreground hover:scale-110"
        favedClassName="text-coral"
      />

      <RowKebab label={song.mp3_title} actions={kebabActions} />
    </div>
  );
}

/** Seconds → m:ss without importing the mapper's export cycle. */
function toTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
}
