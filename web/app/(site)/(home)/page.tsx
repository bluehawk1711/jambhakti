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

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { ErrorState } from "@/components/site/ab/states";
import { AdSlot } from "@/components/site/ad-slot";
import { FeaturedBannerSlider, PlaylistOfDayCard } from "@/components/site/hero-card";
import {
  AllBhajansSection,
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
import { Skeleton } from "@/components/ui/skeleton";
import { MobileAppCard } from "@/components/site/mobile-app-card";
import { RightRail } from "@/components/site/right-rail";
import { ADSENSE_ACTIVE } from "@/lib/site/ads";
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

/**
 * Loading placeholder mirroring the real home structure: the two hero cards
 * (artwork card + banner), the ad rail, the four quick-access tiles, the
 * browse panel with its four tab pills and six preview rows, and the two rail
 * cards. It keeps the same grid tracks and block heights as the loaded page,
 * so content does not jump when data arrives.
 */
function HomeSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      {/* Hero row — 30% playlist card + 70% featured banner. */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]">
        <div className="flex min-h-[300px] flex-col justify-end rounded-2xl border border-hairline bg-elevated p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-6 w-3/4" />
          <Skeleton className="mt-2 h-3 w-1/2" />
          <Skeleton className="mt-4 h-10 w-32 rounded-full" />
        </div>
        <div className="flex min-h-[300px] flex-col justify-end rounded-2xl border border-hairline bg-elevated p-5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-3 h-7 w-2/5" />
          <Skeleton className="mt-2 h-3 w-1/4" />
          <div className="mt-4 flex gap-2.5">
            <Skeleton className="h-10 w-32 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
        </div>
      </div>

      {/* Inline feed ad — same footprint as AdSlot's banner unit. Skipped
          when no AdSense unit is configured: an empty white box is worse
          than a gap. */}
      {ADSENSE_ACTIVE && (
        <div className="h-16 w-full animate-pulse rounded-xl border border-hairline bg-elevated" />
      )}

      {/* Quick access — four tiles with an icon and two text lines. */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="blur-panel flex items-center gap-2.5 p-3">
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <span className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </span>
          </div>
        ))}
      </div>

      {/* All bhajans preview — header + the first rows of the catalogue. */}
      <section className="blur-panel p-4 sm:p-5">
        <div className="flex items-end justify-between gap-4 border-b border-hairline pb-2.5">
          <div className="space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-44" />
          </div>
          <Skeleton className="h-3 w-14" />
        </div>
        <div className="pt-4">
          <RowSkeletons count={4} />
        </div>
      </section>

      {/* Bento content — browse panel 70% + rail cards 30%. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <section className="blur-panel min-w-0 space-y-4 p-4 sm:p-5">
          <div className="flex items-end justify-between gap-4 border-b border-hairline pb-2.5">
            <div className="flex flex-wrap gap-2">
              {["w-24", "w-20", "w-20", "w-24"].map((width, index) => (
                <Skeleton
                  key={index}
                  className={cn("h-7 rounded-full", width)}
                />
              ))}
            </div>
            <Skeleton className="h-3 w-12" />
          </div>
          <RowSkeletons count={PREVIEW_ROWS} />
        </section>

        <aside className="flex min-w-0 flex-col gap-4">
          <section className="blur-panel space-y-2.5 p-4">
            <Skeleton className="mx-2 h-3 w-32" />
            <div className="space-y-1.5">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="flex h-14 items-center gap-3 px-2">
                  <Skeleton className="size-10 rounded-lg" />
                  <span className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section className="blur-panel space-y-2.5 p-4">
            <Skeleton className="mx-2 h-3 w-28" />
            <div className="space-y-1.5">
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="flex h-12 items-center gap-3 px-2">
                  <Skeleton className="size-9 rounded-full" />
                  <Skeleton className="h-3.5 flex-1" />
                </div>
              ))}
            </div>
          </section>
          {/* Sponsored rail card — the third block in RightRail. */}
          {ADSENSE_ACTIVE && (
            <div className="h-24 rounded-xl border border-hairline bg-elevated" />
          )}
        </aside>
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
      <ErrorState
        title="The bhajans could not load"
        message="Check your connection and try again — your saved music is still here."
        onRetry={() => void home.refetch()}
      />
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
            ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]"
            : "lg:grid-cols-[minmax(0,3fr)]",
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

        {/* Conditional: renders only when a store URL is configured. */}
        <MobileAppCard />

        {/* All bhajans — the complete library, previewed here; /bhajans
            appends the rest one page at a time as you scroll. */}
        <AllBhajansSection />

        {/* Bento content — browse panel (2/3) + side content below the hero. */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
          <section
            aria-label="Browse"
            className="blur-panel min-w-0 p-4 sm:p-5"
          >
            <TabList active={tab} onSelect={setTab} seeAllHref={seeAllHref} />

            <div className="space-y-4 pt-4">
          {tab === "playlists" &&
            (playlists.isLoading ? (
              <RowSkeletons count={5} />
            ) : playlistItems.length === 0 ? (
              <EmptyState
                title="No playlists yet"
                hint="Curated playlists will show up here."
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

        {/* Contextual link to the About page (not just site chrome). */}
        <p className="px-1 text-xs leading-relaxed text-ink3">
          Jambh Bhakti is a free devotional music library for bhajans, aartis,
          stotras and mantras.{" "}
          <Link href="/about" className="font-semibold text-accent hover:underline">
            Learn more about Jambh Bhakti
          </Link>
          .
        </p>
    </div>
  );
}

export default function SiteHomePage() {
  // useSearchParams needs a Suspense boundary under cacheComponents, so the
  // dashboard below it is client-rendered. The H1 sits OUTSIDE that boundary:
  // markup inside it never reaches the server HTML, which is all a crawler
  // reads (core/h1 reported the page as having no heading).
  return (
    <>
      <h1 className="sr-only">
        Jambh Bhakti — stream bhajans, aartis and devotional songs free
      </h1>
      <Suspense fallback={<HomeSkeleton />}>
        <HomeEntry />
      </Suspense>
    </>
  );
}

function HomeEntry() {
  const params = useSearchParams();
  const cat = Number(params.get("cat") ?? 0);
  return <HomeContent key={cat} initialCategory={cat} />;
}
