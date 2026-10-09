"use client";

/**
 * Home — the dashboard.
 *
 * Layout: hero row (playlist of the day + featured banner) → ad slot →
 * quick access → tabs (Playlists / Artists / Albums / Streams / Friends'
 * playlists) with a 5-6 row preview + "See all", with the right rail (new
 * releases / listen more often / favourite artists) as a third column from
 * xl up.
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
import { FeaturedBannerCard, PlaylistOfDayCard } from "@/components/site/hero-card";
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
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-6" aria-busy>
        {/* Hero row — playlist of the day + featured banner. */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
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

        {/* Tab list + preview rows. */}
        <section className="space-y-4">
          <div className="flex items-end gap-5 border-b border-hairline pb-3">
            {["w-20", "w-16", "w-16", "w-20", "w-28"].map((width, index) => (
              <span
                key={index}
                className={cn("h-4 animate-pulse rounded bg-elevated", width)}
              />
            ))}
          </div>
          <RowSkeletons count={5} />
        </section>
      </div>
      <div className="hidden h-96 animate-pulse rounded-2xl bg-elevated xl:block" />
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
  const banner = banners[0];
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
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-6">
        {/* Hero row — one focus card, one banner. */}
        <div
          className={cn(
            "grid gap-5",
            banner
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
          ) : banner ? (
            <FeaturedBannerCard banner={banner} />
          ) : null}
        </div>

        {/* Inline feed ad (hidden instantly by the ads flag). */}
        <AdSlot
          variant="banner"
          label="Your ad here"
          hint="Sponsored slot between the hero and the lists."
        />

        <QuickAccess />

        {/* Tabs + 5-6 row preview + See all. */}
        <section aria-label="Browse" className="space-y-4">
          <TabList active={tab} onSelect={setTab} seeAllHref={seeAllHref} />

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

          {tab === "friends" && (
            <EmptyState
              title="No shared playlists yet"
              hint="Playlists your friends share with you will appear here."
            />
          )}
        </section>
      </div>

      {/* Right rail — stacks under the main column below xl. */}
      <div className="min-w-0">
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
