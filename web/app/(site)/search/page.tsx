"use client";

/**
 * Search — AuraBeats SearchView port.
 *
 * Their layout: sticky glass search pill, recent-search chips + a grid of
 * gradient Browse tiles while empty, then a glass results panel with a count
 * pill. Dropped: their YT Music / Other Sources tabs and suggestion API —
 * this site has one catalog source and no suggestions endpoint.
 *
 * The term still lives in the URL (?q=…) so results are shareable and
 * cache-keyed; input stays mounted (pathname doesn't change on replace).
 */

import {
  BookMarked,
  BookOpen,
  Crown,
  Flame,
  Gem,
  Heart,
  History,
  Music2,
  ScrollText,
  Search,
  Shield,
  Sparkles,
  Star,
  Wind,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { ErrorState, EmptyState } from "@/components/site/ab/states";
import { Chip, SectionHeader, Spinner } from "@/components/site/ab/ui";
import { TrackRowSkeleton } from "@/components/site/ab/track-list";
import { SongList } from "@/components/site/song-list";
import { useSongSearch } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

/** Jain-devotional Browse tiles — their DISCOVER grid, our catalog terms. */
const BROWSE = [
  { label: "Bhajans", icon: Music2, query: "bhajan", gradient: "from-orange-500/80 to-red-600/80" },
  { label: "Stotras", icon: ScrollText, query: "stotra", gradient: "from-indigo-500/80 to-violet-700/80" },
  { label: "Aartis", icon: Flame, query: "aarti", gradient: "from-amber-500/80 to-orange-700/80" },
  { label: "Mantras", icon: Sparkles, query: "mantra", gradient: "from-cyan-500/80 to-blue-700/80" },
  { label: "Namokar", icon: Heart, query: "namokar", gradient: "from-rose-500/80 to-pink-700/80" },
  { label: "Shanti", icon: Wind, query: "shanti", gradient: "from-teal-500/80 to-emerald-700/80" },
  { label: "Ganesh", icon: Star, query: "ganesh", gradient: "from-pink-500/80 to-rose-700/80" },
  { label: "Mahavir", icon: Crown, query: "mahavir", gradient: "from-yellow-500/80 to-amber-700/80" },
  { label: "Parshwanath", icon: Shield, query: "parshwanath", gradient: "from-violet-500/80 to-purple-700/80" },
  { label: "Jain", icon: BookOpen, query: "jain", gradient: "from-blue-500/80 to-indigo-700/80" },
  { label: "Chalisa", icon: BookMarked, query: "chalisa", gradient: "from-lime-500/80 to-green-800" },
  { label: "Kavach", icon: Gem, query: "kavach", gradient: "from-fuchsia-500/80 to-purple-800" },
] as const;

const RECENT_KEY = "jambhakti_search_recent";

function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const userId = useSiteUser((s) => s.user?.userId);

  const initial = searchParams.get("q") ?? "";
  const [text, setText] = useState(initial);
  const [showRecent, setShowRecent] = useState(true);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate recent chips client-side only (localStorage is SSR-invisible).
  useEffect(() => {
    setRecent(readRecent());
    inputRef.current?.focus();
  }, []);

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
  const loading = results.isLoading || results.isFetching;

  const remember = (value: string) => {
    const term = value.trim();
    if (term.length < 2) return;
    const next = [term, ...recent].filter((s, i, a) => a.indexOf(s) === i).slice(0, 10);
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* private mode — chips just don't persist */
    }
  };

  const pick = (value: string) => {
    setText(value);
    setShowRecent(false);
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-6 pb-4">
      <section className="space-y-4">
        {/* Sticky glass search pill (their sticky -mx bleed keeps it full width) */}
        <div className="sticky top-0 z-20 -mx-4 px-4 py-3 sm:-mx-8 sm:px-8">
          <div className="relative mx-auto max-w-2xl">
            <div className="blur-panel glass-inset flex items-center gap-2 rounded-full p-1 pl-4 focus-within:ring-2 focus-within:ring-accent/50">
              <Search className="h-5 w-5 shrink-0 text-ink3" />
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onFocus={() => setShowRecent(true)}
                onBlur={() => {
                  if (text.trim().length > 2) remember(text);
                  setShowRecent(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") remember(text);
                  if (e.key === "Escape") {
                    inputRef.current?.blur();
                  }
                }}
                placeholder="Search bhajans, artists, stotras…"
                aria-label="Search music"
                className="min-w-0 flex-1 bg-transparent py-3 text-[15px] font-semibold text-ink outline-none placeholder:text-ink3"
              />
              {text && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setText("");
                    inputRef.current?.focus();
                  }}
                  className="mr-1 rounded-full p-2 text-ink3 transition hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
              {hasQuery && loading && <Spinner className="mx-2 h-4 w-4" />}
            </div>
          </div>
        </div>

        {/* Recent chips + Browse tiles (empty state) */}
        {!hasQuery && (
          <div className="animate-fade-in space-y-8 pt-2">
            {recent.length > 0 && showRecent && (
              <section>
                <SectionHeader
                  title="Recent searches"
                  icon={<History className="h-5 w-5 text-accent" />}
                />
                <div className="flex flex-wrap gap-2">
                  {recent.map((item) => (
                    <Chip key={item} onClick={() => pick(item)}>
                      {item}
                    </Chip>
                  ))}
                </div>
              </section>
            )}
            <section>
              <SectionHeader title="Browse" />
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                {BROWSE.map(({ label, icon: Icon, query, gradient }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => pick(query)}
                    className={cn(
                      "group relative h-20 overflow-hidden rounded-xl border border-white/10 shadow-lg transition-all sm:h-24",
                      "bg-gradient-to-br text-left hover:scale-[1.02] hover:brightness-110 active:scale-[0.97]",
                      gradient,
                    )}
                  >
                    <span className="absolute inset-0 bg-black/20 transition group-hover:bg-black/10" />
                    <span className="relative z-10 flex h-full flex-col justify-end gap-1.5 p-3">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 ring-1 ring-white/25">
                        <Icon className="h-3.5 w-3.5 text-white" strokeWidth={2.25} />
                      </span>
                      <span className="text-xs font-bold tracking-tight text-white drop-shadow">
                        {label}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </section>

      {/* Results */}
      {hasQuery && (
        <section className="animate-fade-in space-y-4">
          <div className="flex items-end justify-between">
            <h2 className="text-xl font-black tracking-tight sm:text-2xl">Results</h2>
            {!results.isError && items.length > 0 && (
              <span className="rounded-full border border-line bg-foreground/5 px-3 py-1 text-xs font-bold text-ink3">
                {items.length} found
              </span>
            )}
          </div>

          {results.isError && !items.length ? (
            <ErrorState
              message="Search could not load just now. Check your connection and try again."
              onRetry={() => void results.refetch()}
            />
          ) : results.isLoading && !items.length ? (
            <TrackRowSkeleton rows={8} />
          ) : items.length === 0 ? (
            <EmptyState
              title={`No results for “${initial.trim()}”`}
              hint="Try another keyword — bhajan, stotra, aarti or an artist name."
            />
          ) : (
            <div className="blur-panel glass-inset overflow-hidden rounded-2xl p-1.5 sm:p-2">
              <SongList songs={items} />
              {!loading && (
                <p className="py-4 text-center text-xs text-ink3">
                  {items.length} tracks loaded
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function SearchPage() {
  // H1 outside Suspense: useSearchParams makes the results tree client-only,
  // so a heading inside it would be missing from the server HTML (core/h1).
  return (
    <>
      <h1 className="sr-only">Search bhajans, artists and albums</h1>
      <Suspense
        fallback={
          <div className="blur-panel h-14 w-full max-w-2xl rounded-full" />
        }
      >
        <SearchContent />
      </Suspense>
    </>
  );
}
