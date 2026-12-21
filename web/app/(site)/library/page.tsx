"use client";

/**
 * Library overview — entry cards to each library section + Browse categories
 * that now streams the picked category's songs DIRECTLY below the chips
 * (the standalone /radio route was removed with the redesign).
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Disc3, Heart, ListMusic, Mic, Music2, Clock, Play } from "lucide-react";

import { AdSlot } from "@/components/site/ad-slot";
import { Chip, SectionHeader } from "@/components/site/ab/ui";
import { EmptyState, ErrorState } from "@/components/site/ab/states";
import { SongList } from "@/components/site/song-list";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useAllSongs, useCategories, useCategorySongs } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

const SECTIONS = [
  { label: "Favourites", href: "/library/favourites", icon: Heart, hint: "Songs you loved" },
  { label: "Recent", href: "/recent", icon: Clock, hint: "Listening history" },
  { label: "Playlists", href: "/library/playlists", icon: ListMusic, hint: "Curated mixes" },
  { label: "Albums", href: "/library/albums", icon: Disc3, hint: "Full releases" },
  { label: "Artists", href: "/library/artists", icon: Mic, hint: "Browse by voice" },
  { label: "Songs", href: "/library/songs", icon: Music2, hint: "Every track" },
];

export default function LibraryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-screen-2xl space-y-6">
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
        </div>
      }
    >
      <LibraryContent />
    </Suspense>
  );
}

function LibraryContent() {
  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);
  const categories = useCategories(1);
  const searchParams = useSearchParams();
  const rawCategoryParam = searchParams.get("category");
  const categoryParam = Number(rawCategoryParam) || 0;

  // 0 = the "All" chip (deselecting a category also lands here).
  const [manualSelection, setManualSelection] = useState<{
    routeParam: string | null;
    categoryId: number;
  } | null>(null);
  const selected =
    manualSelection && manualSelection.routeParam === rawCategoryParam
      ? manualSelection.categoryId
      : categoryParam;
  const selectCategory = (categoryId: number) =>
    setManualSelection({ routeParam: rawCategoryParam, categoryId });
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
      {/* AuraBeats library banner */}
      <header className="blur-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink">
            Your library
          </h1>
          <p className="mt-1 text-xs text-ink3">
            Everything you listen to, in one place
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={handlePlayAll}
            className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-bold text-white shadow-[0_14px_34px_-18px_var(--c-accent)] transition hover:brightness-110 active:scale-[0.97]"
          >
            <Play className="size-3.5 fill-current" />
            Play all
          </button>
        )}
      </header>

      {/* Server-rendered intro: gives the page real body copy and a content
          link to About (the audit reads raw HTML, where list data is absent). */}
      <p className="max-w-3xl px-1 text-sm leading-relaxed text-ink2">
        Your library gathers everything you have saved on Jambh Bhakti: favourite
        bhajans, curated playlists, devotional albums, artists and the full song
        index. Pick a section below, or filter the catalogue by category to
        stream a set right here. Favourites and playlists are tied to your
        account, so the same collection opens on the web and in the app. New to
        Jambh Bhakti?{" "}
        <Link href="/about" className="font-semibold text-accent hover:underline">
          Read about the library
        </Link>{" "}
        and how it is organised.
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <Link
              key={section.href}
              href={section.href}
              className="group blur-panel flex items-center gap-3 p-4 transition-transform duration-200 hover:-translate-y-1 focus-ring"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent transition-colors group-hover:bg-accent group-hover:text-white">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-ink">
                  {section.label}
                </span>
                <span className="block truncate text-xs text-ink3">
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
        <SectionHeader
          title="Browse categories"
          subtitle="Pick a category — its songs load right here."
        />

        <div className="flex flex-wrap gap-2">
          <Chip active={selected === 0} aria-pressed={selected === 0} onClick={() => selectCategory(0)}>
            All
          </Chip>

          {(categories.data?.items ?? []).map((category) => {
            const cid = Number(category.cid);
            const isActive = selected === cid;
            return (
              <Chip
                key={category.cid}
                active={isActive}
                aria-pressed={isActive}
                onClick={() => selectCategory(isActive ? 0 : cid)}
              >
                {category.category_name}
              </Chip>
            );
          })}

          {categories.isLoading && (
            <span className="self-center text-xs text-ink3">Loading…</span>
          )}
        </div>

        {/* Inline results — the selected category, or every song on "All". */}
        {(selected > 0 || items.length > 0 || songs.isLoading || songs.isError) &&
          (songs.isError ? (
            <ErrorState
              title="These songs didn't load"
              message="Check your connection and try again."
              onRetry={() => void songs.refetch()}
            />
          ) : songs.isLoading ? (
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
            <div className="blur-panel p-1.5 sm:p-2">
              <p className="px-2 pt-1 pb-2 text-[11px] font-semibold tracking-[0.14em] text-ink3 uppercase">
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
