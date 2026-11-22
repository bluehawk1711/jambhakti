/**
 * AuraBeats track components — ported from their src/components/TrackList.tsx.
 *
 * Adapted to the Jambh Bhakti stack:
 *  - Track = our PlayableTrack (+ optional source/playCount metadata)
 *  - playNow → our auth-gated useSitePlayer.play
 *  - hearts → useIsFavourite / useToggleFavourite (server-synced)
 *  - TrackMenu keeps Play next / Add to queue / Save to favourites and now
 *    Add to playlist (user playlists are local — useSitePlaylists, the web
 *    twin of the app's SQLite playlists). Offline-download stays out (repo
 *    rules: no offline downloads).
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  ListEnd,
  ListMusic,
  ListPlus,
  MoreVertical,
  Play,
  Radio as RadioIcon,
} from "lucide-react";
import { toast } from "sonner";

import { FavButton } from "@/components/site/fav-button";
import {
  favouriteToast,
  useIsFavourite,
  useToggleFavourite,
} from "@/lib/site/queries";
import { openAddToPlaylist } from "@/lib/site/store/usePlaylistUi";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import type { PlayableTrack } from "@/lib/site/types";
import { cn } from "@/lib/utils";
import { formatCount, formatTime } from "@/components/site/ab/format";
import { Artwork, Equalizer, IconButton, Modal } from "@/components/site/ab/ui";

/** PlayableTrack + the optional display metadata AuraBeats rows show. */
export interface AbTrack extends PlayableTrack {
  sourceLabel?: string;
  playCount?: number;
  genre?: string;
  isLive?: boolean;
}

/* --------------------------- contextual helpers --------------------------- */

export function PlayOverlay({
  playing,
  onClick,
  size = "md",
}: {
  playing: boolean;
  onClick: (e: React.MouseEvent) => void;
  size?: "sm" | "md" | "lg";
}) {
  const dims = { sm: "h-7 w-7", md: "h-9 w-9", lg: "h-12 w-12" } as const;
  const icons = { sm: "h-3.5 w-3.5", md: "h-4 w-4", lg: "h-5 w-5" } as const;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={playing ? "Pause" : "Play"}
      className={cn(
        "focus-ring flex items-center justify-center rounded-full bg-accent text-white shadow-lg transition-all duration-200",
        "translate-y-1 opacity-0 scale-90 group-hover:translate-y-0 group-hover:opacity-100 group-hover:scale-100 hover:brightness-110 active:scale-90",
        playing && "translate-y-0 opacity-100 scale-100",
        dims[size],
      )}
    >
      {playing ? (
        <span className="h-3 w-3 rounded-[2px] bg-white" />
      ) : (
        <Play className={cn(icons[size], "translate-x-[1px] fill-current")} />
      )}
    </button>
  );
}

/* ------------------------------- Track menu -------------------------------- */

function TrackMenu({ track }: { track: AbTrack }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const { addToQueue, playNext } = useSitePlayer();
  const toggleFavourite = useToggleFavourite();
  const fav = useIsFavourite(track.id);
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (btnRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onScroll = () => setOpen(false);
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = 210;
      const left = Math.min(window.innerWidth - width - 12, Math.max(12, r.right - width));
      const flip = r.bottom + 200 > window.innerHeight;
      setPos({ top: flip ? Math.max(12, r.top - 190) : r.bottom + 6, left });
    };
    place();
    window.addEventListener("click", close);
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  const items: { label: string; icon: ReactNode; run: () => void }[] = [
    { label: "Play next", icon: <ListEnd className="h-4 w-4" />, run: () => playNext(track) },
    { label: "Add to queue", icon: <ListPlus className="h-4 w-4" />, run: () => addToQueue(track) },
    {
      label: "Add to playlist",
      icon: <ListMusic className="h-4 w-4" />,
      run: () => openAddToPlaylist([track]),
    },
    {
      label: fav ? "Remove from favourites" : "Save to favourites",
      icon: <Heart className={cn("h-4 w-4", fav && "fill-current text-accent")} />,
      run: () => {
        // Auth-gated like (the menu used to fire a dead guest request).
        if (!user) {
          openAuth();
          return;
        }
        toggleFavourite.mutate(track.id, {
          onSuccess: (result) => {
            const { kind, message } = favouriteToast(result);
            toast[kind](message);
          },
        });
      },
    },
  ];

  return (
    <>
      <IconButton
        ref={btnRef}
        size="sm"
        className="focus:opacity-100 group-hover/row:opacity-100 data-[open=true]:opacity-100 opacity-0"
        data-open={open}
        aria-label="Track options"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <MoreVertical className="h-4 w-4" />
      </IconButton>

      {open && (
        <div
          className="blur-panel fixed z-[80] w-[210px] animate-scale-in overflow-hidden p-1.5 shadow-2xl"
          style={{ top: pos.top, left: pos.left }}
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                it.run();
              }}
              className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-ink/10"
            >
              <div className="shrink-0 text-ink3 group-hover:text-ink">{it.icon}</div>
              <span className="truncate text-xs font-medium text-ink2 group-hover:text-ink">
                {it.label}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/* ------------------------------- Track row --------------------------------- */

export function TrackRow({
  track,
  context,
  index,
  showArtwork = true,
  meta,
}: {
  track: AbTrack;
  context?: AbTrack[];
  index?: number;
  showArtwork?: boolean;
  meta?: string;
}) {
  const { queue, index: currentIndex, isPlaying, play } = useSitePlayer();
  const current = queue[currentIndex];
  const isCurrent = current?.id === track.id;

  return (
    <div
      role="button"
      tabIndex={0}
      // whole row is tappable — artwork, gaps, duration, everything plays the track
      onClick={() => play(track, context)}
      onKeyDown={(e) => {
        if (e.key === "Enter") play(track, context);
      }}
      className={cn(
        "focus-ring group/row flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left select-none transition-colors duration-200",
        isCurrent ? "bg-accent/10" : "hover:bg-ink/[0.07] active:bg-ink/10",
      )}
    >
      {index !== undefined && (
        <span className="hidden w-6 shrink-0 justify-center text-xs tabular-nums text-ink3 sm:flex">
          {isCurrent && isPlaying ? <Equalizer active /> : index + 1}
        </span>
      )}

      {showArtwork && (
        <div className="group/art relative h-11 w-11 shrink-0 sm:h-12 sm:w-12">
          <Artwork
            src={track.artwork || undefined}
            alt={track.title}
            className={cn("h-full w-full", isCurrent && isPlaying && "ring-1 ring-accent/60")}
            rounded="rounded-lg"
          />
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45 opacity-0 transition group-hover/art:opacity-100">
            <PlayOverlay
              size="sm"
              playing={false}
              onClick={(e) => {
                e.stopPropagation();
                play(track, context);
              }}
            />
          </div>
        </div>
      )}

      {/* plain div — the row itself carries the play action (no nested buttons) */}
      <div className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <span
            className={cn("truncate text-sm font-semibold", isCurrent ? "text-accent" : "text-ink")}
          >
            {track.title}
          </span>
          {track.isLive && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-rose-400 uppercase">
              <RadioIcon className="h-2.5 w-2.5" /> live
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-ink3">
          <span className="truncate">{track.artist}</span>
          {track.sourceLabel && (
            <span
              className="hidden shrink-0 rounded px-1 py-px text-[9px] font-bold tracking-wide text-ink3 uppercase opacity-70 ring-1 ring-current sm:inline"
              title={track.sourceLabel}
            >
              {track.sourceLabel}
            </span>
          )}
          {track.genre && !track.isLive && (
            <span className="hidden shrink-0 opacity-60 md:inline">• {track.genre}</span>
          )}
          {meta && <span className="shrink-0 opacity-60">• {meta}</span>}
        </div>
      </div>

      <div className="hidden items-center gap-3 pr-1 text-[11px] text-ink3 md:flex">
        {track.playCount !== undefined && track.playCount > 0 && (
          <span>{formatCount(track.playCount)} plays</span>
        )}
      </div>

      <FavButton
        songId={track.id}
        className={cn(
          "transition",
          "opacity-0 group-hover/row:opacity-100 focus:opacity-100",
        )}
        favedClassName="text-accent opacity-100"
        iconClassName="h-4 w-4"
      />

      <span className="w-10 shrink-0 text-right text-xs tabular-nums text-ink3">
        {track.isLive ? "∞" : formatTime(track.duration)}
      </span>

      <TrackMenu track={track} />
    </div>
  );
}

/* ------------------------------- Track card -------------------------------- */

export function TrackCard({ track, context }: { track: AbTrack; context?: AbTrack[] }) {
  const { queue, index: currentIndex, isPlaying, play } = useSitePlayer();
  const current = queue[currentIndex];
  const isCurrent = current?.id === track.id;

  return (
    <div
      role="button"
      tabIndex={0}
      // whole card is tappable — artwork and text both start playback
      onClick={() => play(track, context)}
      onKeyDown={(e) => {
        if (e.key === "Enter") play(track, context);
      }}
      className="focus-ring blur-panel group/card relative w-[10rem] shrink-0 cursor-pointer select-none p-2.5 transition-transform duration-300 hover:-translate-y-1 active:scale-[0.97] sm:w-[11.5rem] sm:p-3"
    >
      <div className="relative mb-2.5 aspect-square w-full sm:mb-3">
        <Artwork src={track.artwork || undefined} alt={track.title} className="h-full w-full shadow-lg" />
        <div className="absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/65 via-transparent to-transparent p-2 opacity-0 transition-opacity duration-200 group-hover/card:opacity-100">
          <FavButton
            songId={track.id}
            className="bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
            favedClassName="text-accent"
            iconClassName="h-3.5 w-3.5 sm:h-4 sm:w-4"
          />
          <PlayOverlay
            playing={isCurrent && isPlaying}
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              play(track, context);
            }}
          />
        </div>
        {track.isLive && (
          <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-rose-600 px-1.5 py-0.5 text-[8px] font-bold tracking-wide text-white uppercase shadow sm:px-2 sm:text-[9px]">
            <RadioIcon className="h-2 w-2 sm:h-2.5 sm:w-2.5" /> live
          </span>
        )}
      </div>
      {/* plain div — the card itself carries the play action */}
      <div className="block w-full min-w-0 text-left">
        <p className={cn("truncate text-[13px] font-bold sm:text-sm", isCurrent ? "text-accent" : "text-ink")}>
          {track.title}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-ink3 sm:text-xs">{track.artist}</p>
      </div>
    </div>
  );
}

/* -------------------------------- Carousel --------------------------------- */

export function Carousel({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.8), behavior: "smooth" });
  };
  return (
    <div className="group/car relative -mx-1">
      <div ref={ref} className="no-scrollbar flex gap-3 overflow-x-auto scroll-smooth px-1 pb-1">
        {children}
      </div>
      {([-1, 1] as const).map((dir) => (
        <button
          key={dir}
          type="button"
          aria-label={dir === -1 ? "Scroll left" : "Scroll right"}
          onClick={() => scrollBy(dir)}
          className={cn(
            "blur-panel absolute top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center text-ink opacity-0 transition group-hover/car:opacity-100 md:flex",
            dir === -1 ? "left-0" : "right-0",
          )}
        >
          {dir === -1 ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Hero / feature ----------------------------- */

export function HeroCard({
  track,
  context,
  eager = false,
}: {
  track: AbTrack;
  context?: AbTrack[];
  eager?: boolean;
}) {
  const { queue, index: currentIndex, isPlaying, play } = useSitePlayer();
  const current = queue[currentIndex];
  const isCurrent = current?.id === track.id;
  return (
    <div className="blur-panel relative overflow-hidden p-5 sm:p-7">
      <div
        className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full opacity-40 blur-3xl gradient-drift"
        style={{
          backgroundImage:
            "linear-gradient(135deg, rgba(249,115,22,0.9), rgba(251,146,60,0.5))",
        }}
        aria-hidden
      />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <div
          className="relative mx-auto w-40 shrink-0 cursor-pointer select-none transition-transform duration-300 hover:scale-[1.02] active:scale-95 sm:mx-0 sm:w-44"
          role="button"
          tabIndex={0}
          aria-label={`Play ${track.title}`}
          onClick={() => play(track, context)}
          onKeyDown={(e) => {
            if (e.key === "Enter") play(track, context);
          }}
        >
          <Artwork
            src={track.artwork || undefined}
            alt={track.title}
            eager={eager}
            className={cn(
              "aspect-square w-full shadow-2xl",
              isCurrent && isPlaying && "animate-spin-slow glow-ring rounded-full",
            )}
            rounded={isCurrent && isPlaying ? "rounded-full" : "rounded-2xl"}
          />
        </div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-[11px] font-bold tracking-[0.18em] text-accent uppercase">
            Featured right now
          </p>
          <h2 className="mt-1.5 truncate text-2xl font-black tracking-tight text-ink text-glow sm:text-4xl">
            {track.title}
          </h2>
          <p className="mt-1 truncate text-sm text-ink2">
            {track.artist}
            {track.genre ? ` • ${track.genre}` : ""}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <button
              type="button"
              onClick={() => play(track, context)}
              className="focus-ring glow-soft inline-flex items-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-white shadow-[0_14px_34px_-18px_var(--c-accent)] transition-all duration-200 hover:brightness-110 active:scale-[0.97]"
            >
              {isCurrent && isPlaying ? "Playing" : "Play now"}
            </button>
            <span className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink3">
              {track.isLive ? "Live stream" : formatTime(track.duration)} • Jambh Bhakti
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- Section skeletons ---------------------------- */

export function TrackRowSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-1" aria-busy>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-2 py-2">
          <div className="skeleton h-12 w-12 rounded-lg" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3 w-1/3 rounded-full" />
            <div className="skeleton h-2.5 w-1/5 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="no-scrollbar flex gap-3 overflow-hidden" aria-busy>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="blur-panel w-[10.5rem] shrink-0 p-3 sm:w-[11.5rem]">
          <div className="skeleton mb-3 aspect-square w-full rounded-xl" />
          <div className="skeleton mb-2 h-3 w-4/5 rounded-full" />
          <div className="skeleton h-2.5 w-1/2 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Modal used by playlist pickers elsewhere (kept for API parity). */
export { Modal };
