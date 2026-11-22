"use client";

/**
 * /popular — the full songs table (moved off the home page).
 *
 * Source: the home "trending" feed (top 50 streamed tracks in the last
 * month), re-ordered by lifetime streams so the ranking reads top-down.
 * Falls back to the newest catalogue page when there are no views yet.
 */

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { ErrorState } from "@/components/site/ab/states";
import { PopularTable } from "@/components/site/popular-table";
import { useAllSongs, useHome } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

export default function PopularPage() {
  const userId = useSiteUser((s) => s.user?.userId);
  const home = useHome(userId);
  const fallback = useAllSongs(1, userId);

  const trending = [...(home.data?.trending ?? [])].sort(
    (a, b) => (b.total_views || 0) - (a.total_views || 0),
  );
  const songs = trending.length > 0 ? trending : (fallback.data?.items ?? []);
  const loading = home.isLoading || (trending.length === 0 && fallback.isLoading);
  const failed = songs.length === 0 && (home.isError || fallback.isError);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-ink3 transition-colors duration-200 hover:text-accent focus-ring"
      >
        <ChevronLeft className="size-4" />
        Back to home
      </Link>

      {/* AuraBeats banner — glass panel */}
      <header className="blur-panel p-5">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-ink3 uppercase">
          Ranked by streams
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-ink">
          Popular
        </h1>
        <p className="mt-1 text-xs text-ink3">
          {songs.length > 0
            ? `${songs.length} tracks playing across Jambh Bhakti`
            : "The most played tracks on Jambh Bhakti"}
        </p>
      </header>

      {/* No overflow-hidden here: it became the sticky header's scrollport
          and pushed the header down onto row 1 (the reported overlap). */}
      <div className="blur-panel p-1.5 sm:p-3">
        {failed ? (
          <ErrorState
            title="Popular didn't load"
            message="Check your connection and try again."
            onRetry={() => {
              void home.refetch();
              void fallback.refetch();
            }}
          />
        ) : (
          <PopularTable songs={songs} loading={loading} />
        )}
      </div>
    </div>
  );
}
