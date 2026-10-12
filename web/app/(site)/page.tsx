"use client";

/**
 * Home — the dashboard, laid out as a bento grid (owner request).
 *
 * Rows: hero (full-cover playlist of the day + wide featured banner — the
 * side rail no longer sits beside it, so the banner gets the full remaining
 * width) → ad slot → quick-access tiles → a 3-col bento where the browse
 * panel (Playlists / Artists / Albums / Streams previews) spans two columns
 * and the former side content (Listen more often / Favourite artists) sits
 * in the last column, aligned below the hero. The New Releases section was
 * removed.
 *
 * The Statistics block was removed here — likes/streams don't belong on a
 * listening home page (they were also the reason this page pulled two extra
 * queries).
 *
 * Sections live in components/site/home-sections.tsx; the popular table
 * moved to /popular.
 */

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { AdSlot } from "@/components/site/ad-slot";
import { FeaturedBannerSlider, PlaylistOfDayCard } from "@/components/site/hero-card";
import {
  AlbumPreview,
  ArtistPreview,
  PREVIEW_ROWS,
  QuickAccess,
  RowSkeletons,
  StreamsPreview,
  TABS,
  TabList,
  type TabKey,
} from "@/components/site/home-sections";
import { EmptyState } from "@/components/site/media-strip";
import { PlaylistRow } from "@/components/site/playlist-row";
import { RightRail } from "@/components/site/right-rail";
import {
  formatDurationLabel,
  toPlayableTrack,
  totalDuration,
} from "@/lib/site/mappers";
import {
  useCategories,
  useCategorySongs,
  useHome,
  usePlaylistSongs,
  usePlaylists,
} from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

function HomeSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      {/* Hero row — playlist of the day + featured banner. */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="min-h-[300px] animate-pulse rounded-2xl bg-elevated" />
        <div className="min-h-[300px] animate-pulse rounded-2xl bg-elevated" />
      </div>

      {/* Inline banner ad slot (h-16 min-h matches AdSlot "banner"). */}
      <div className="h-16 w-full animate-pulse rounded-xl border border-hairline bg-elevated" />

      {/* Quick access — 4 tiles, same grid as the real nav. */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-[68px] animate-pulse rounded-xl border border-hairline bg-elevated"
          />
        ))}
      </div>

      {/* Bento content — browse panel + side cards below the hero. */}
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          <div className="flex items-end gap-5 border-b border-hairline pb-3">
            {["w-20", "w-16", "w-16", "w-20", "w-28"].map((width, index) => (
              <span
                key={index}
                className={cn("h-4 animate-pulse rounded bg-elevated", width)}
              />
            ))}
          </div>
          <RowSkeletons count={5} />
        </div>
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-elevated" />
          <div className="h-52 animate-pulse rounded-2xl bg-elevated" />
        </div>
      </div>
    </div>
  );
}

function HomeContent({ initialCategory }: { initialCategory: number }) {
  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);

  const home = useHome(userId);
  const playlists = usePlaylists(1);
  const categories = useCategories(1);

  const [tab, setTab] = useState<TabKey>("playlists");
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);

  const categoryList = categories.data?.items ?? [];
  const categoryIndex =
    selectedCategory > 0
      ? categoryList.findIndex((c) => Number(c.cid) === selectedCategory) + 1
      : 0;
  const categorySongs = useCategorySongs(selectedCategory, 1, userId);

  const banners = home.data?.banners ?? [];
  const trending = home.data?.trending ?? [];
  const albums = home.data?.albums ?? [];
  const artists = home.data?.artists ?? [];
  const playlistItems = playlists.data?.items ?? [];

  // Playlist of the day — first playlist, falling back to the trending mix.
  const dayPlaylist = playlists.data?.items?.[0];
  const daySongsQuery = usePlaylistSongs(dayPlaylist?.pid ?? 0, 1, userId);
  const daySongs = dayPlaylist ? (daySongsQuery.data?.songs ?? []) : trending;

  const handleDayPlay = () => {
    if (daySongs.length === 0) return;
    const queue = daySongs.map((song) =>
      toPlayableTrack(song, {
        albumName: dayPlaylist?.playlist_name ?? "Daily mix",
      }),
    );
    play(queue[0], queue, 0);
  };

  const streamsSongs =
    selectedCategory === 0 ? trending : (categorySongs.data?.items ?? []);
  const streamsLoading =
    home.isLoading || (selectedCategory > 0 && categorySongs.isLoading);

  const seeAllHref = TABS.find((t) => t.key === tab)?.seeAll;

  if (home.isError) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-hairline bg-elevated p-8 text-center">
        <p className="text-sm font-semibold">Can&apos;t reach the music API</p>
        <p className="mt-1 text-xs text-subtle">
          Start the backend (
          <code className="rounded bg-muted px-1">
            php -S localhost:8000 -t backend
          </code>
          ) and this page fills itself in.
        </p>
      </div>
    );
  }

  return (
    // Bento grid — the hero spans full width (no rail beside it, so the
    // banner grows), tiles below, then browse panel + side content 2/3 · 1/3.
    <div className="space-y-4">
      {/* Hero row — one focus card, one wide banner slider. */}
      <div
        className={cn(
          "grid gap-4",
          banners.length > 0
            ? "lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]"
            : "lg:grid-cols-[minmax(0,340px)]",
        )}
      >
          {playlists.isLoading && !dayPlaylist ? (
            <div className="min-h-[300px] animate-pulse rounded-2xl bg-elevated" />
          ) : (
            <PlaylistOfDayCard
              data={{
                title: dayPlaylist?.playlist_name ?? "Daily devotional mix",
                image:
                  dayPlaylist?.playlist_image ||
                  dayPlaylist?.playlist_image_thumb ||
                  daySongs[0]?.mp3_thumbnail_b,
                trackCount: daySongs.length,
                durationLabel: formatDurationLabel(totalDuration(daySongs)),
                href: dayPlaylist ? `/playlist/${dayPlaylist.pid}` : "/popular",
                playable: daySongs.length > 0,
                onPlay: handleDayPlay,
                emptyMessage: dayPlaylist
                  ? "This playlist has no songs yet"
                  : "No songs to play yet",
              }}
            />
          )}

          {home.isLoading ? (
            <div className="min-h-[300px] animate-pulse rounded-2xl bg-elevated" />
          ) : banners.length > 0 ? (
            <FeaturedBannerSlider banners={banners} />
          ) : null}
        </div>

        {/* Inline feed ad (hidden instantly by the ads flag). */}
        <AdSlot
          variant="banner"
          label="Your ad here"
          hint="Sponsored slot between the hero and the lists."
        />

        <QuickAccess />

        {/* Bento content — browse panel (2/3) + side content below the hero. */}
        <div className="grid items-start gap-4 xl:grid-cols-3">
          <section
            aria-label="Browse"
            className="blur-panel min-w-0 p-4 sm:p-5 xl:col-span-2"
          >
            <TabList active={tab} onSelect={setTab} seeAllHref={seeAllHref} />

            <div className="space-y-4 pt-4">
          {tab === "playlists" &&
            (playlists.isLoading ? (
              <RowSkeletons count={5} />
            ) : playlistItems.length === 0 ? (
              <EmptyState
                title="No playlists yet"
                hint="Playlists published in the admin panel show up here."
              />
            ) : (
              <div className="space-y-1.5">
                {playlistItems.slice(0, PREVIEW_ROWS).map((playlist) => (
                  <PlaylistRow key={playlist.pid} playlist={playlist} />
                ))}
              </div>
            ))}

          {tab === "artists" && <ArtistPreview artists={artists} />}
          {tab === "albums" && <AlbumPreview albums={albums} />}

          {tab === "streams" && (
            <StreamsPreview
              songs={streamsSongs}
              loading={streamsLoading}
              categories={categoryList}
              selected={categoryIndex}
              onSelect={(cid) => setSelectedCategory(cid)}
            />
          )}
            </div>
          </section>

          {/* Side content — the old rail, now aligned below the hero. */}
          <RightRail artists={artists} />
        </div>
    </div>
  );
}

export default function SiteHomePage() {
  // useSearchParams needs a Suspense boundary under cacheComponents; the key
  // also remounts the page when a category link (?cat=3) arrives.
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeEntry />
    </Suspense>
  );
}

function HomeEntry() {
  const params = useSearchParams();
  const cat = Number(params.get("cat") ?? 0);
  return <HomeContent key={cat} initialCategory={cat} />;
}
