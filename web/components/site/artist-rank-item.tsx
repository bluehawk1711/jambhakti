"use client";

/**
 * ArtistRankItem — FAVOURITE ARTISTS entry: large outlined numeral, artist
 * photo, name + follower/meta line and a chevron.
 */

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

interface ArtistRankItemProps {
  rank: number;
  name: string;
  image?: string;
  href: string;
  meta?: string;
  className?: string;
}

export function ArtistRankItem({
  rank,
  name,
  image,
  href,
  meta,
  className,
}: ArtistRankItemProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex h-14 items-center gap-3 rounded-xl px-1 transition-colors duration-200 ease-house",
        "hover:bg-elevated focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
        className,
      )}
    >
      {/* Outlined rank numeral sitting behind/beside the photo. */}
      <span
        aria-hidden
        className="w-7 shrink-0 text-right text-3xl leading-none font-black tabular-nums text-transparent transition-colors duration-200 [-webkit-text-stroke:1.5px_var(--border)] group-hover:[-webkit-text-stroke:1.5px_var(--primary)]"
      >
        {rank}
      </span>

      <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-elevated ring-1 ring-hairline">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="size-full object-cover" />
        ) : (
          <span className="text-muted-foreground">♪</span>
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold transition-colors duration-200 group-hover:text-primary">
          {name}
        </span>
        <span className="block truncate text-xs text-subtle">
          {meta ?? "Artist"}
        </span>
      </span>

      <ChevronRight className="size-4 shrink-0 text-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}
