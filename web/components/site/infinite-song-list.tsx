"use client";

/**
 * Infinite song list — appends the next page when a sentinel row scrolls
 * into view, so a catalogue page never hands the browser more rows (or
 * artwork requests) than the listener is looking at.
 *
 * The manual "Load more" button stays in the DOM on purpose: it is the
 * accessibility fallback for the observer, the retry target when a page
 * fetch fails, and the affordance if IntersectionObserver is unavailable.
 */

import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";

import { ErrorState } from "@/components/site/ab/states";
import { SongList } from "@/components/site/song-list";
import { Button } from "@/components/ui/button";
import type { ApiSong } from "@/lib/site/types";

interface InfiniteSongListProps {
  /** Every row loaded so far, in order. */
  songs: ApiSong[];
  /** True while the server has more pages to give. */
  hasMore: boolean;
  /** A page request is in flight. */
  loadingMore: boolean;
  /** The last page request failed — show the retry panel instead of stopping. */
  error: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
}

/** Start fetching a screen before the sentinel actually appears. */
const LOOKAHEAD = "600px 0px";

export function InfiniteSongList({
  songs,
  hasMore,
  loadingMore,
  error,
  onRetry,
  onLoadMore,
}: InfiniteSongListProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Keep the observer callback fresh without re-subscribing on every render
  // (callers normally pass an inline arrow).
  const loadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    loadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loadingMore || error) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMoreRef.current();
        }
      },
      { rootMargin: LOOKAHEAD },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, error]);

  return (
    <div>
      <SongList songs={songs} />

      {error && (
        <div className="pt-4">
          <ErrorState
            title="That batch didn't load"
            message="Check your connection — the bhajans already loaded are still here."
            onRetry={onRetry}
          />
        </div>
      )}

      {hasMore && !error && (
        <div
          ref={sentinelRef}
          className="flex items-center justify-center gap-3 pt-5"
        >
          {loadingMore ? (
            <>
              <Loader2 className="size-4 animate-spin text-accent" aria-hidden />
              <span className="text-xs text-ink3" role="status">
                Loading more bhajans…
              </span>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={onLoadMore}>
              Load more
            </Button>
          )}
        </div>
      )}

      {!hasMore && songs.length > 0 && !error && (
        <p className="pt-5 text-center text-xs text-subtle">
          That&apos;s all of them — {songs.length} bhajan
          {songs.length === 1 ? "" : "s"} loaded.
        </p>
      )}
    </div>
  );
}
