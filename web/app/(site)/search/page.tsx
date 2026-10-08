"use client";

/**
 * Search — topbar/mobile-header destination (?q=…). Debounced input, shared
 * React Query cache, SongRow results (artists/albums fall back to song matches
 * since the backend search returns mixed shapes per search_type).
 */

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { EmptyState } from "@/components/site/media-strip";
import { SongList } from "@/components/site/song-list";
import { Input } from "@/components/ui/input";
import { useSongSearch } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const userId = useSiteUser((s) => s.user?.userId);

  const initial = searchParams.get("q") ?? "";
  const [text, setText] = useState(initial);

  // Debounce typing → URL (?q=) so results are shareable + cache-keyed.
  useEffect(() => {
    const term = text.trim();
    const timer = setTimeout(() => {
      const next = `/search${term ? `?q=${encodeURIComponent(term)}` : ""}`;
      if (next !== `${window.location.pathname}${window.location.search}`) {
        router.replace(next, { scroll: false });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [text, router]);

  const results = useSongSearch(initial, 1, "", userId);
  const items = results.data?.items ?? [];
  const hasQuery = initial.trim().length >= 2;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight">Search</h1>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Songs, artists, albums…"
            className="h-11 rounded-full pl-9"
            autoFocus
            aria-label="Search music"
          />
        </div>
      </header>

      {results.isLoading && hasQuery && (
        <div className="space-y-2" aria-busy>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3 rounded-lg px-2 py-2">
              <span className="size-10 animate-pulse rounded-md bg-muted" />
              <span className="h-4 w-1/3 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      )}

      {!hasQuery && (
        <EmptyState
          title="Find your next bhajan"
          hint="Type at least 2 characters — results update as you go."
        />
      )}

      {hasQuery && !results.isLoading && items.length === 0 && !results.isError && (
        <EmptyState
          title={`Nothing found for “${initial.trim()}”`}
          hint="Check the spelling or try an artist name."
        />
      )}

      {results.isError && (
        <EmptyState
          title="Search is unavailable"
          hint="The music API is not responding right now."
        />
      )}

      {items.length > 0 && <SongList songs={items} />}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
      <SearchContent />
    </Suspense>
  );
}
