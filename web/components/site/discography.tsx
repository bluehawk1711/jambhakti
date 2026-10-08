"use client";

/**
 * Discography — Fomu's tabbed album row (Popular releases / Albums / Singles
 * and EPs / Compilations + SEE ALL). Tabs are cosmetic filters over the home
 * `latest_album` list (backend has one album feed); SEE ALL → /library/albums.
 */

import Link from "next/link";
import { useState } from "react";

import { MediaCard } from "@/components/site/media-card";
import { EmptyState, MediaStrip } from "@/components/site/media-strip";
import { albumToCard } from "@/lib/site/mappers";
import type { ApiAlbum } from "@/lib/site/types";

const TABS = [
  "Popular releases",
  "Albums",
  "Singles and EPs",
  "Compilations",
] as const;

interface DiscographyProps {
  albums: ApiAlbum[];
  loading?: boolean;
}

export function Discography({ albums, loading = false }: DiscographyProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Popular releases");

  return (
    <section aria-label="Discography" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight">Discography</h2>
        <Link
          href="/library/albums"
          className="rounded-full border border-border/70 px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          SEE ALL
        </Link>
      </div>

      <div
        role="tablist"
        aria-label="Discography filters"
        className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={
              tab === t
                ? "rounded-full bg-foreground px-3.5 py-1.5 text-xs font-semibold text-background"
                : "rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            }
          >
            {t}
          </button>
        ))}
      </div>

      <MediaStrip loading={loading} label={tab}>
        {albums.length === 0 ? (
          <div className="w-full">
            <EmptyState
              title="No releases yet"
              hint="Albums published by the admin panel will show up here."
            />
          </div>
        ) : (
          albums.map((album) => (
            <MediaCard
              key={album.aid}
              card={albumToCard(album)}
              href={`/album/${album.aid}`}
            />
          ))
        )}
      </MediaStrip>
    </section>
  );
}
