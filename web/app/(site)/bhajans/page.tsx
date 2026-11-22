"use client";

/**
 * All Bhajans — the whole catalogue, loaded a page at a time.
 *
 * Layout: header (count + Play all) → Recently played strip → the list,
 * which appends pages through InfiniteSongList as the listener scrolls.
 * Nothing here fetches the full library up front: `all_songs` is paged on
 * the server, and the home page's preview shares this query's first page,
 * so opening the page from Discover costs no extra request.
 */

import { Music2, Play } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, ErrorState } from "@/components/site/ab/states";
import { InfiniteSongList } from "@/components/site/infinite-song-list";
import { RecentStrip } from "@/components/site/recent-strip";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useAllSongsInfinite } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

function ListSkeleton() {
  return (
    <div className="space-y-1.5" aria-busy>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex h-14 items-center gap-3 rounded-xl px-2">
          <Skeleton className="size-10 rounded-lg" />
          <span className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </span>
          <Skeleton className="h-3 w-10" />
        </div>
      ))}
    </div>
  );
}

export default function BhajansPage() {
  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);
  const query = useAllSongsInfinite(userId);

  const pages = query.data?.pages ?? [];
  const songs = pages.flatMap((page) => page.items);
  const total = pages[0]?.total ?? 0;

  const playAll = () => {
    if (songs.length === 0) return;
    const queue = songs.map((song) => toPlayableTrack(song));
    play(queue[0], queue, 0);
    toast.success(
      `Playing ${total || songs.length} bhajan${total === 1 ? "" : "s"}`,
    );
  };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <h1 className="sr-only">All bhajans</h1>

      {/* Banner — gradient hero tile, count, and a queue-everything action. */}
      <header className="blur-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex min-w-0 items-center gap-4">
          <span
            className="flex aspect-square w-16 shrink-0 items-center justify-center rounded-2xl shadow-xl sm:w-20"
            style={{
              backgroundImage:
                "linear-gradient(135deg, var(--c-accent), var(--c-accent2))",
            }}
          >
            <Music2 className="h-8 w-8 text-white" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-subtle uppercase">
              The whole library
            </p>
            <h2 className="text-2xl font-black tracking-tight text-ink">
              All bhajans
            </h2>
            <p className="mt-1 text-xs text-ink3">
              {query.isPending
                ? "Counting the library…"
                : total > 0
                  ? songs.length >= total
                    ? `${total.toLocaleString()} track${total === 1 ? "" : "s"} in one list`
                    : `${total.toLocaleString()} track${total === 1 ? "" : "s"} — more load as you scroll`
                  : "Bhajans, aartis, stotras and mantras in one place"}
            </p>
          </div>
        </div>

        <Button onClick={playAll} disabled={songs.length === 0}>
          <Play className="size-4" aria-hidden />
          Play all
        </Button>
      </header>

      {/* Recently played sits above the catalogue — one tap back into it. */}
      <RecentStrip />

      {query.isError ? (
        <ErrorState
          title="The library didn't load"
          message="Check your connection and try again."
          onRetry={() => void query.refetch()}
        />
      ) : query.isPending ? (
        <ListSkeleton />
      ) : songs.length === 0 ? (
        <EmptyState
          title="No bhajans yet"
          hint="The library fills up as tracks are published — check back soon."
        />
      ) : (
        <InfiniteSongList
          songs={songs}
          hasMore={query.hasNextPage}
          loadingMore={query.isFetchingNextPage}
          error={query.isFetchNextPageError}
          onRetry={() => void query.fetchNextPage()}
          onLoadMore={() => {
            if (!query.isFetchingNextPage) void query.fetchNextPage();
          }}
        />
      )}
    </div>
  );
}
