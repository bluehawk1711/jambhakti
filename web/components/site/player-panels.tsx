"use client";

/**
 * Full-player panels — extracted from app/(site)/player/page.tsx (500-line
 * rule).
 *
 * - GLASS: the floating white/10 button treatment AuraBeats uses on the
 *   artwork-blur backdrop.
 * - MirrorBars: their Visualizer (variant="mirror") — decorative CSS bars
 *   bouncing around a centre line while playing.
 * - QueuePanel: their "Up next" list — full queue with the current track
 *   highlighted, click to jump; phone drawer passes onClose for the X.
 */

import { X } from "lucide-react";

import { Artwork, IconButton } from "@/components/site/ab/ui";
import { SortableTrack, TrackSort } from "@/components/site/sortable-track";
import { formatTime } from "@/lib/site/mappers";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { cn } from "@/lib/utils";

export const GLASS =
  "bg-white/10 text-white/80 backdrop-blur-xl hover:bg-white/20 hover:text-white";

export function MirrorBars({ active }: { active: boolean }) {
  return (
    <div
      className="flex h-10 w-full max-w-xl items-center justify-center gap-1"
      aria-hidden
    >
      {Array.from({ length: 32 }, (_, i) => (
        <span
          key={i}
          className={cn(
            "w-1 rounded-full bg-gradient-to-b from-accent to-accent2",
            active && "eq-bar",
          )}
          style={{
            height: `${18 + ((i * 37) % 66)}%`,
            transformOrigin: i % 2 ? "top" : "bottom",
            transform: active ? undefined : "scaleY(0.15)",
            animationDelay: `${(i % 8) * 0.09}s`,
            animationDuration: `${0.8 + (i % 5) * 0.12}s`,
          }}
        />
      ))}
    </div>
  );
}

export function QueuePanel({ onClose }: { onClose?: () => void }) {
  const queue = useSitePlayer((s) => s.queue);
  const index = useSitePlayer((s) => s.index);
  const isPlaying = useSitePlayer((s) => s.isPlaying);

  const upcoming = queue.slice(index + 1);
  const occurrences = new Map<number, number>();
  const ids = queue.map((track) => {
    const occurrence = (occurrences.get(track.id) ?? 0) + 1;
    occurrences.set(track.id, occurrence);
    return `${track.id}-${occurrence}`;
  });
  const move = (from: number, to: number) =>
    useSitePlayer.getState().moveQueueTrack(from, to, queue);

  return (
    <>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <p className="text-[10px] font-bold tracking-[0.18em] text-white/50 uppercase">
          Up next · {upcoming.length} queued
        </p>
        <div className="flex items-center gap-1">
          <span className="text-[11px] tabular-nums text-white/40">
            {queue.length} loaded
          </span>
          {onClose && (
            <IconButton
              size="sm"
              onClick={onClose}
              aria-label="Close queue"
              className={GLASS}
            >
              <X className="h-4 w-4" />
            </IconButton>
          )}
        </div>
      </div>

      <TrackSort ids={ids} titles={queue.map((track) => track.title)} move={move}>
        <ol className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2 scroll-area">
          {queue.map((item, itemIndex) => {
            const current = itemIndex === index;
            return (
              <SortableTrack as="li" key={ids[itemIndex]} id={ids[itemIndex]}
                title={item.title} index={itemIndex} count={queue.length} move={move}>
                <button
                  type="button"
                  onClick={() =>
                    useSitePlayer.getState().play(item, queue, itemIndex)
                  }
                  className={cn(
                    "focus-ring flex min-w-0 flex-1 items-center gap-2 rounded-xl p-1.5 text-left transition hover:bg-white/10",
                    current && "bg-accent/15",
                  )}
                >
                  <span className="w-5 shrink-0 text-center text-[11px] tabular-nums text-white/40">
                    {current && isPlaying ? "▶" : itemIndex + 1}
                  </span>
                  <Artwork
                    src={item.artwork}
                    alt={item.title}
                    className="h-9 w-9 shrink-0"
                    rounded="rounded-lg"
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block truncate text-xs font-semibold text-white/90",
                        current && "text-accent",
                      )}
                    >
                      {item.title}
                    </span>
                    <span className="block truncate text-[11px] text-white/45">
                      {item.artist}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-white/40">
                    {item.duration > 0 ? formatTime(item.duration) : ""}
                  </span>
                </button>
              </SortableTrack>
            );
          })}

          {queue.length === 0 && (
            <li className="p-6 text-center text-xs text-white/50">
              Queue is empty — press play on any list to start.
            </li>
          )}
        </ol>
      </TrackSort>
    </>
  );
}
