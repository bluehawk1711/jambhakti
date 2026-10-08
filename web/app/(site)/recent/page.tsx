"use client";

/**
 * Recent Plays — web mirror of mobile's Recent screen (SQLite getRecentPlays
 * → useSiteRecent). History is local to the browser: push() runs on every
 * real play, so this list fills itself as you listen. Clear empties it.
 */

import { Clock, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/site/mappers";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteRecent } from "@/lib/site/store/useSiteRecent";
import type { PlayableTrack } from "@/lib/site/types";
import { cn } from "@/lib/utils";

function RecentRow({
  track,
  queue,
  index,
}: {
  track: PlayableTrack;
  queue: PlayableTrack[];
  index: number;
}) {
  const play = useSitePlayer((s) => s.play);
  const isCurrent = useSitePlayer((s) => s.queue[s.index]?.id === track.id);

  return (
    <div
      role="row"
      className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60"
    >
      <span className="flex w-6 shrink-0 justify-center text-xs tabular-nums text-muted-foreground">
        {index + 1}
      </span>

      <button
        type="button"
        onClick={() => play(track, queue, index)}
        aria-label={`Play ${track.title}`}
        className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md"
      >
        {track.artwork ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={track.artwork} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center bg-muted text-muted-foreground">
            ♪
          </span>
        )}
        <span className="absolute inset-0 hidden items-center justify-center bg-black/45 text-white group-hover:flex">
          <span aria-hidden>▶</span>
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-medium", isCurrent && "text-primary")}>
          {track.title}
        </p>
        <p className="truncate text-xs text-muted-foreground">{track.artist}</p>
      </div>

      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {track.duration > 0 ? formatTime(track.duration) : "—"}
      </span>
    </div>
  );
}

export default function RecentPage() {
  const tracks = useSiteRecent((s) => s.tracks);
  const clear = useSiteRecent((s) => s.clear);

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Recent Plays</h1>
          <p className="text-sm text-muted-foreground">
            {tracks.length > 0
              ? `${tracks.length} song${tracks.length === 1 ? "" : "s"} in your history`
              : "History"}
          </p>
        </div>

        {tracks.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="gap-2 text-destructive hover:text-destructive"
            onClick={() => clear()}
          >
            <Trash2 className="size-4" />
            Clear
          </Button>
        )}
      </header>

      {tracks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 px-6 py-16 text-center">
          <span className="flex size-20 items-center justify-center rounded-full border border-primary/40 bg-card text-primary">
            <Clock className="size-9" />
          </span>
          <p className="text-base font-semibold">No recent plays</p>
          <p className="max-w-xs text-sm text-muted-foreground">
            Songs you play will appear here.
          </p>
        </div>
      ) : (
        <div role="table" aria-label="Recent plays" className="space-y-0.5">
          {tracks.map((track, index) => (
            <RecentRow key={`${track.id}-${index}`} track={track} queue={tracks} index={index} />
          ))}
        </div>
      )}
    </div>
  );
}
