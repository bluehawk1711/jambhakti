"use client";

/**
 * Shared media card — albums, artists, playlists and discography grids all
 * render this (brief: shared UI). Clicking opens the entity detail page;
 * the overlay play button queues the collection (auth-gated in the store).
 *
 * `fluid` fills the parent grid cell (plan fix: artist cards had a fixed
 * w-36/w-44 inside grid cells → ragged, cramped spacing). Horizontal strips
 * keep the fixed width. The play button anchors to the image's bottom-right
 * via `bottom-12` so it works at any card width.
 */

import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";

import type { MediaCard as MediaCardData } from "@/lib/site/types";
import { cn } from "@/lib/utils";

interface MediaCardProps {
  card: MediaCardData;
  /** Detail route for the card. */
  href: string;
  /** Optional overlay play (entity has a known track queue). */
  onPlay?: () => void;
  /** Fill the parent grid cell instead of the strip width. */
  fluid?: boolean;
}

export function MediaCard({ card, href, onPlay, fluid = false }: MediaCardProps) {
  return (
    <div
      className={cn(
        "group relative min-w-0 shrink-0",
        fluid ? "w-full" : "w-36 sm:w-44",
      )}
    >
      <Link href={href} className="block space-y-2">
        <span className="relative block aspect-square overflow-hidden rounded-xl bg-elev ring-1 ring-line">
          {card.image ? (
            <Image
              src={card.image}
              alt={card.title}
              fill
              sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 200px"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-3xl text-ink3">
              ♪
            </span>
          )}
        </span>
        <span className="block space-y-0.5">
          <span className="block truncate text-sm font-bold text-ink">
            {card.title}
          </span>
          {card.subtitle && (
            <span className="block truncate text-xs text-ink3">
              {card.subtitle}
            </span>
          )}
        </span>
      </Link>

      {onPlay && (
        <button
          type="button"
          onClick={onPlay}
          aria-label={`Play ${card.title}`}
          className="absolute right-2 bottom-12 flex size-9 translate-y-1 items-center justify-center rounded-full bg-accent text-background opacity-0 shadow-[0_10px_24px_-10px_var(--c-accent)] transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 sm:size-10"
        >
          <Play className="size-4 fill-current" />
        </button>
      )}
    </div>
  );
}
