"use client";

/**
 * Recently played strip — a horizontal snap-scroll of the listener's local
 * history (useSiteRecent), used at the top of the All Bhajans page so the
 * tracks they were just enjoying stay one tap away above the full catalogue.
 *
 * Returns nothing when history is empty: a "Recently played" heading with no
 * tracks under it is dead weight on a first visit.
 */

import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Clock, Pause, Play } from "lucide-react";

import { SectionHeader } from "@/components/site/ab/ui";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteRecent } from "@/lib/site/store/useSiteRecent";
import { cn } from "@/lib/utils";

const CARD =
  "group relative w-32 shrink-0 snap-start overflow-hidden rounded-xl border border-line bg-elev/70 text-left transition-colors duration-200 hover:border-accent/60 focus-ring sm:w-36";

export function RecentStrip() {
  const tracks = useSiteRecent((s) => s.tracks);
  const play = useSitePlayer((s) => s.play);
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  const currentId = useSitePlayer((s) => s.queue[s.index]?.id ?? 0);

  if (tracks.length === 0) return null;

  const visible = tracks.slice(0, 12);

  return (
    <section aria-label="Recently played" className="space-y-1">
      <SectionHeader
        title="Recently played"
        subtitle={
          tracks.length > visible.length
            ? `Jump back into the last ${visible.length} of ${tracks.length}`
            : "Pick up where you left off"
        }
        icon={<Clock className="h-5 w-5 text-accent" />}
        action={
          <Link
            href="/recent"
            className="focus-ring flex shrink-0 items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-ink3 transition-colors duration-200 hover:border-accent hover:text-accent"
          >
            See all
            <ChevronRight className="size-3.5" />
          </Link>
        }
      />

      <div
        role="list"
        aria-label="Recently played tracks"
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {visible.map((track, index) => {
          const current = currentId === track.id;
          const playing = current && isPlaying;
          return (
            <button
              key={`${track.id}-${index}`}
              type="button"
              role="listitem"
              onClick={() => play(track, visible, index)}
              aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
              className={CARD}
            >
              <span className="relative block aspect-square overflow-hidden bg-elev2">
                {track.artwork ? (
                  <Image
                    src={track.artwork}
                    alt=""
                    fill
                    sizes="144px"
                    className="object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-2xl text-ink3">
                    ♪
                  </span>
                )}
                <span
                  className={cn(
                    "absolute inset-0 flex items-center justify-center bg-black/45 text-white transition-opacity duration-200",
                    playing ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                  )}
                >
                  {playing ? (
                    <Pause className="size-5" aria-hidden />
                  ) : (
                    <Play className="size-5" aria-hidden />
                  )}
                </span>
              </span>
              <span className="block truncate px-2 py-1.5 text-xs font-semibold text-ink">
                {track.title}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
