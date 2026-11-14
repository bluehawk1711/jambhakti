"use client";

/**
 * Recent Plays — web mirror of mobile's Recent screen (SQLite getRecentPlays
 * → useSiteRecent). History is local to the browser: push() runs on every
 * real play, so this list fills itself as you listen. Clear empties it.
 *
 * Layout follows AuraBeats HistoryView: SectionHeader with a Replay-all pill
 * over a glass list panel; their "remembered locally" copy kept honest.
 */

import Image from "next/image";
import { Clock, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/site/media-strip";
import { SectionHeader } from "@/components/site/ab/ui";
import { formatTime } from "@/lib/site/mappers";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteRecent } from "@/lib/site/store/useSiteRecent";
import type { PlayableTrack } from "@/lib/site/types";
import { cn } from "@/lib/utils";

const PILL =
  "rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-ink3 transition hover:border-accent hover:text-accent focus-ring";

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
      role="listitem"
      className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-foreground/5"
    >
      <span className="flex w-6 shrink-0 justify-center text-xs tabular-nums text-ink3">
        {index + 1}
      </span>

      <button
        type="button"
        onClick={() => play(track, queue, index)}
        aria-label={`Play ${track.title}`}
        className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg ring-1 ring-line transition-all hover:ring-accent/40 focus-ring"
      >
        {track.artwork ? (
          <Image src={track.artwork} alt="" fill sizes="40px" className="object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center bg-elev2 text-ink3">
            ♪
          </span>
        )}
        <span className="absolute inset-0 hidden items-center justify-center bg-black/50 text-white group-hover:flex">
          <span aria-hidden>▶</span>
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-sm font-semibold",
            isCurrent && "text-accent",
          )}
        >
          {track.title}
        </p>
        <p className="truncate text-xs text-ink3">{track.artist}</p>
      </div>

      <span className="shrink-0 text-xs tabular-nums text-ink3">
        {track.duration > 0 ? formatTime(track.duration) : "—"}
      </span>
    </div>
  );
}

export default function RecentPage() {
  const tracks = useSiteRecent((s) => s.tracks);
  const clear = useSiteRecent((s) => s.clear);
  const play = useSitePlayer((s) => s.play);

  const replayAll = () => {
    if (tracks.length === 0) return;
    play(tracks[0], tracks, 0);
    toast.success("Replaying your history");
  };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <h1 className="sr-only">Recently played bhajans</h1>
      <SectionHeader
        title="Recently played"
        subtitle={
          tracks.length > 0
            ? `${tracks.length} track${tracks.length === 1 ? "" : "s"} remembered in this browser`
            : "Your listening history appears here automatically"
        }
        icon={<Clock className="h-5 w-5 text-accent" />}
        action={
          tracks.length > 0 ? (
            <div className="flex items-center gap-2">
              <button type="button" className={PILL} onClick={replayAll}>
                Replay all
              </button>
              <button
                type="button"
                className={cn(PILL, "hover:border-destructive hover:text-destructive")}
                onClick={() => clear()}
              >
                <Trash2 className="inline h-3.5 w-3.5" /> Clear
              </button>
            </div>
          ) : undefined
        }
      />

      {tracks.length === 0 ? (
        <EmptyState
          title="Nothing played yet"
          hint="Songs you play will appear here."
        />
      ) : (
        <div
          role="list"
          aria-label="Recent plays"
          className="blur-panel space-y-0.5 p-1.5 sm:p-2"
        >
          {tracks.map((track, index) => (
            <RecentRow
              key={`${track.id}-${index}`}
              track={track}
              queue={tracks}
              index={index}
            />
          ))}
        </div>
      )}
    </div>
  );
}
