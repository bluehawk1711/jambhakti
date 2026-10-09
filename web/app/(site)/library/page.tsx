"use client";

/**
 * Library overview — entry cards to each library section + Browse categories
 * that now streams the picked category's songs DIRECTLY below the chips
 * (the standalone /radio route was removed with the redesign).
 */

import Link from "next/link";
import { useState } from "react";
import { Disc3, Heart, ListMusic, Mic, Music2, Clock, Play } from "lucide-react";

import { AdSlot } from "@/components/site/ad-slot";
import { EmptyState } from "@/components/site/media-strip";
import { SongList } from "@/components/site/song-list";
import { Button } from "@/components/ui/button";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useAllSongs, useCategories, useCategorySongs } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { label: "Favourites", href: "/library/favourites", icon: Heart, hint: "Songs you loved" },
  { label: "Recent", href: "/recent", icon: Clock, hint: "Listening history" },
  { label: "Playlists", href: "/library/playlists", icon: ListMusic, hint: "Curated mixes" },
  { label: "Albums", href: "/library/albums", icon: Disc3, hint: "Full releases" },
  { label: "Artists", href: "/library/artists", icon: Mic, hint: "Browse by voice" },
  { label: "Songs", href: "/library/songs", icon: Music2, hint: "Every track" },
];

export default function LibraryPage() {
  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);
  const categories = useCategories(1);

  // 0 = the "All" chip (deselecting a category also lands here).
  const [selected, setSelected] = useState(0);
  const categoryList = categories.data?.items ?? [];
  const active = categoryList.find((c) => Number(c.cid) === selected);

  // `useCategorySongs` is disabled at catId 0, so reading it straight for the
  // "All" chip rendered nothing — the empty state the bug report described.
  // Fall back to the full directory so "All" actually lists every song.
  const categorySongs = useCategorySongs(selected, 1, userId);
  const allSongs = useAllSongs(1, userId);
  const songs = selected > 0 ? categorySongs : allSongs;
  const items = songs.data?.items ?? [];

  const handlePlayAll = () => {
    if (items.length === 0) return;
    const queue = items.map((song) => toPlayableTrack(song));
    play(queue[0], queue, 0);
  };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Your Library</h1>
        <p className="text-sm text-subtle">
          Everything you listen to, in one place
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <Link
              key={section.href}
              href={section.href}
              className="group flex items-center gap-3 rounded-xl border border-hairline bg-elevated p-4 transition-all duration-200 ease-house hover:-translate-y-0.5 hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-white">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">
                  {section.label}
                </span>
                <span className="block truncate text-xs text-subtle">
                  {section.hint}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      <AdSlot
        variant="mobile"
        label="Your ad here"
        hint="Sponsored placement inside the library."
      />

      <section aria-label="Browse categories" className="space-y-4">
        <div className="flex items-end justify-between gap-3 border-b border-hairline pb-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              Browse categories
            </h2>
            <p className="text-xs text-subtle">
              Pick a category — its songs load right here.
            </p>
          </div>
          {items.length > 0 && (
            <Button
              size="sm"
              className="h-9 gap-2 rounded-full"
              onClick={handlePlayAll}
            >
              <Play className="size-3.5 fill-current" />
              Play all
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={selected === 0}
            onClick={() => setSelected(0)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-xs font-medium transition-all duration-200 ease-house",
              selected === 0
                ? "border-primary bg-primary text-white"
                : "border-hairline text-muted-foreground hover:border-primary/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none",
            )}
          >
            All
          </button>

          {(categories.data?.items ?? []).map((category) => {
            const cid = Number(category.cid);
            const isActive = selected === cid;
            return (
              <button
                key={category.cid}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelected(isActive ? 0 : cid)}
                className={cn(
                  "rounded-full border px-4 py-1.5 text-xs font-medium transition-all duration-200 ease-house",
                  isActive
                    ? "border-primary bg-primary text-white"
                    : "border-hairline text-muted-foreground hover:border-primary/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none",
                )}
              >
                {category.category_name}
              </button>
            );
          })}

          {categories.isLoading && (
            <span className="self-center text-xs text-subtle">Loading…</span>
          )}
        </div>

        {/* Inline results — the selected category, or every song on "All". */}
        {(selected > 0 || items.length > 0 || songs.isLoading) &&
          (songs.isLoading ? (
            <div className="space-y-1" aria-busy>
              {Array.from({ length: 6 }, (_, index) => (
                <div
                  key={index}
                  className="flex h-14 items-center gap-3 rounded-xl px-2"
                >
                  <span className="size-10 animate-pulse rounded-lg bg-elevated" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-3.5 w-1/3 animate-pulse rounded bg-elevated" />
                    <span className="block h-3 w-1/4 animate-pulse rounded bg-elevated" />
                  </span>
                </div>
              ))}
            </div>
          ) : items.length > 0 ? (
            <div>
              <p className="px-2 pb-2 text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">
                {(active ? active.category_name : "All songs")} · {items.length}{" "}
                songs
              </p>
              <SongList songs={items} />
            </div>
          ) : (
            <EmptyState
              title="This category is quiet"
              hint="No published songs here yet — try another category."
            />
          ))}
      </section>
    </div>
  );
}
