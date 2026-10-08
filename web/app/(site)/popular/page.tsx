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

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none"
      >
        <ChevronLeft className="size-4" />
        Back to home
      </Link>

      <header className="space-y-1">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-subtle uppercase">
          Ranked by streams
        </p>
        <h1 className="text-3xl font-bold tracking-tight">Popular</h1>
        <p className="text-sm text-subtle">
          {songs.length > 0
            ? `${songs.length} tracks playing across Jambhakti`
            : "The most played tracks on Jambhakti"}
        </p>
      </header>

      <PopularTable songs={songs} loading={loading} />
    </div>
  );
}
