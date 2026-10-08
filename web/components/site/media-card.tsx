"use client";

/**
 * Shared media card — albums, artists, playlists and discography grids all
 * render this (brief: shared UI). Clicking opens the entity detail page;
 * the overlay play button queues the collection (auth-gated in the store).
 */

import Link from "next/link";
import { Play } from "lucide-react";

import type { MediaCard as MediaCardData } from "@/lib/site/types";

interface MediaCardProps {
  card: MediaCardData;
  /** Detail route for the card. */
  href: string;
  /** Optional overlay play (entity has a known track queue). */
  onPlay?: () => void;
}

export function MediaCard({ card, href, onPlay }: MediaCardProps) {
  return (
    <div className="group relative w-36 shrink-0 sm:w-44">
      <Link href={href} className="block space-y-2">
        <span className="relative block aspect-square overflow-hidden rounded-xl bg-muted ring-1 ring-border/60">
          {card.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.image}
              alt={card.title}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-3xl text-muted-foreground">
              ♪
            </span>
          )}
        </span>
        <span className="block space-y-0.5">
          <span className="block truncate text-sm font-semibold">{card.title}</span>
          {card.subtitle && (
            <span className="block truncate text-xs text-muted-foreground">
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
          className="absolute top-20 right-2 flex size-9 translate-y-1 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 sm:top-24 sm:size-10"
        >
          <Play className="size-4 fill-current" />
        </button>
      )}
    </div>
  );
}
