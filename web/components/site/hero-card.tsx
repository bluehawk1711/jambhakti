"use client";

/**
 * Hero cards.
 *
 * 1. PlaylistOfDayCard — full-cover artwork card (plan: left card full-cover
 *    image, play docked bottom-right) with a readability wash when art exists.
 * 2. FeaturedBannerCard — wide banner with a dark gradient overlay (never
 *    text over raw raster), centred round play, title + meta bottom-left,
 *    glowing "Play now" CTA pill + duration chip, heart + more top-right and
 *    a thin coral progress line on the bottom.
 * 3. FeaturedBannerSlider — rotates every home_banner entry with dots,
 *    arrow buttons, pointer swipe and arrow-key support. Auto-rotate pauses
 *    while the pointer or keyboard focus is inside the slider.
 */

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { toast } from "sonner";

import { FavButton } from "@/components/site/fav-button";
import { RowKebab, type KebabAction } from "@/components/site/list-row";
import { formatDurationLabel, toPlayableTrack, totalDuration } from "@/lib/site/mappers";
import { favouriteToast, useToggleFavourite } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import type { ApiBanner } from "@/lib/site/types";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------- playlist of day

export interface PlaylistOfDayData {
  title: string;
  image?: string;
  trackCount: number;
  durationLabel?: string;
  href: string;
  onPlay: () => void;
  playable: boolean;
  /** Toast copy when there is nothing to queue. */
  emptyMessage?: string;
}

export function PlaylistOfDayCard({ data }: { data: PlaylistOfDayData }) {
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  // With artwork the card is a photo (dark wash + white copy); without it the
  // light plum gradient keeps the normal ink colours.
  const cover = Boolean(data.image);

  const handlePlay = () => {
    if (!data.playable) {
      toast.info(data.emptyMessage ?? "Nothing to play yet");
      return;
    }
    data.onPlay();
  };

  return (
    <article
      aria-label={`Playlist of the day: ${data.title}`}
      className="group relative isolate flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-line bg-[image:var(--hero-plum)] p-5 transition-transform duration-200 ease-house hover:-translate-y-0.5"
    >
      {/* Full-cover artwork (plan: left card full-cover image). */}
      {cover && (
        <Image
          src={data.image!}
          alt=""
          aria-hidden
          fill
          sizes="(max-width: 1024px) 100vw, 340px"
          className="-z-20 object-cover transition-transform duration-500 ease-house group-hover:scale-105"
        />
      )}
      {/* Readability wash over raw raster; the maroon wash shows without art. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 -z-10 opacity-70",
          cover
            ? "bg-[linear-gradient(to_top,rgba(0,0,0,0.92)_0%,rgba(0,0,0,0.58)_45%,rgba(0,0,0,0.32)_100%)] opacity-100"
            : "bg-[image:var(--hero-maroon)]",
        )}
      />

      <header>
        <p
          className={cn(
            "text-[11px] font-semibold tracking-[0.16em] uppercase",
            cover ? "text-white/60" : "text-subtle",
          )}
        >
          Playlist of the day
        </p>
        <h2
          className={cn(
            "mt-1.5 line-clamp-1 text-xl font-black tracking-tight",
            cover && "text-white drop-shadow",
          )}
        >
          {data.title}
        </h2>
        <p
          className={cn(
            "mt-1 text-xs",
            cover ? "text-white/70" : "text-subtle",
          )}
        >
          {data.trackCount} tracks
          {data.durationLabel ? ` · ${data.durationLabel}` : ""}
        </p>
      </header>

      {/* Footer — open chip left, play docked bottom-right (plan). */}
      <div className="mt-auto flex items-end justify-between gap-3 pt-6">
        <Link
          href={data.href}
          className={cn(
            "inline-flex w-fit items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase backdrop-blur transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
            cover
              ? "bg-black/40 text-white/85 hover:bg-black/60"
              : "border border-line bg-foreground/5 text-ink2 hover:bg-foreground/10",
          )}
        >
          Open playlist
        </Link>

        <button
          type="button"
          onClick={handlePlay}
          aria-label={`Play ${data.title}`}
          aria-disabled={!data.playable}
          className="focus-ring flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-background shadow-[0_12px_32px_-10px_var(--c-accent)] transition-all duration-200 ease-house hover:scale-105 active:scale-95"
        >
          {isPlaying ? (
            <Pause className="size-5 fill-current" />
          ) : (
            <Play className="size-5 fill-current translate-x-0.5" />
          )}
        </button>
      </div>
    </article>
  );
}

// ------------------------------------------------------------- banner hero

const GLASS_BTN =
  "flex size-9 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur transition-all duration-200 ease-house hover:bg-black/70 hover:text-white focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none";

export function FeaturedBannerCard({ banner }: { banner: ApiBanner }) {
  const songs = banner.songs_list ?? [];
  const play = useSitePlayer((s) => s.play);
  const toggle = useSitePlayer((s) => s.toggle);
  const currentId = useSitePlayer((s) => s.queue[s.index]?.id ?? 0);
  const currentTime = useSitePlayer((s) => s.currentTime);
  const duration = useSitePlayer((s) => s.duration);

  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const toggleFavourite = useToggleFavourite();

  const queue = songs.map((song) =>
    toPlayableTrack(song, { albumName: banner.banner_title }),
  );
  const firstId = songs[0]?.id ?? 0;
  const isCurrent = currentId > 0 && songs.some((song) => song.id === currentId);
  /** Heart tracks the same target handleHeart toggles (current song, else first). */
  const heartTarget = isCurrent ? currentId : firstId;

  const progress =
    isCurrent && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bannerDuration = formatDurationLabel(totalDuration(songs));

  const handlePlay = () => {
    if (queue.length === 0) {
      toast.info("Nothing to play", {
        description: "This banner has no songs attached yet.",
      });
      return;
    }
    if (isCurrent) {
      toggle();
      return;
    }
    play(queue[0], queue, 0);
  };

  const handleHeart = () => {
    if (!user) {
      openAuth();
      return;
    }
    toggleFavourite.mutate(heartTarget, {
      onSuccess: (result) => {
        const { kind, message } = favouriteToast(result);
        toast[kind](message);
      },
    });
  };

  const actions: KebabAction[] = [
    { label: "Play now", onSelect: handlePlay },
    { label: "Save to favourites", onSelect: handleHeart },
  ];

  return (
    <article
      aria-label={banner.banner_title || "Featured"}
      className="relative isolate flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-hairline bg-elevated"
    >
      {banner.banner_image && (
        <Image
          src={banner.banner_image}
          alt=""
          aria-hidden
          fill
          sizes="(max-width: 1024px) 100vw, 1000px"
          className="-z-20 object-cover"
        />
      )}
      {/* Dark gradient overlay — keeps the title readable over any artwork. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.94)_0%,rgba(0,0,0,0.62)_38%,rgba(0,0,0,0.38)_70%,rgba(0,0,0,0.55)_100%)]"
      />

      {/* Top-right actions */}
      <div className="absolute top-4 right-4 z-20 flex gap-2">
        <FavButton
          songId={heartTarget > 0 ? heartTarget : undefined}
          className={GLASS_BTN}
          favedClassName="text-coral"
        />
        <RowKebab
          label={banner.banner_title || "Featured"}
          actions={actions}
          className="bg-black/45 backdrop-blur hover:bg-black/70 hover:text-white"
        />
      </div>

      {/* Bottom-left copy + glowing CTA (no floating centre play — on a
          300px-tall banner it landed on top of the title). */}
      <div className="relative mt-auto p-5">
        <p className="line-clamp-1 text-[11px] font-semibold tracking-[0.16em] text-white/60 uppercase">
          {banner.banner_sort_info || "Featured"}
        </p>
        <h2 className="mt-1.5 line-clamp-1 text-2xl font-black tracking-tight text-white">
          {banner.banner_title || "Featured"}
        </h2>
        <p className="mt-1 line-clamp-1 text-xs text-white/70">
          {songs.length} songs in this banner
        </p>

        {/* AuraBeats banner CTA — saffron pill with glow + duration chip. */}
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePlay}
            disabled={queue.length === 0}
            className="focus-ring inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-background shadow-[0_14px_34px_-14px_var(--c-accent)] transition hover:brightness-110 active:scale-[0.97] disabled:opacity-50"
          >
            <Play className="size-4 fill-current" /> Play now
          </button>
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/85 backdrop-blur">
            {bannerDuration ? `${bannerDuration} · ` : ""}
            {songs.length} songs
          </span>
        </div>
      </div>

      {/* Thin coral progress along the bottom edge */}
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/12">
        <div
          className="h-full bg-primary transition-[width] duration-300 ease-house"
          style={{ width: `${progress}%` }}
        />
      </div>
    </article>
  );
}

/**
 * Rotating banner slider (plan: right card → slider over the whole
 * home_banner list). Crossfades every 7s; dots jump between banners.
 */
export function FeaturedBannerSlider({ banners }: { banners: ApiBanner[] }) {
  const count = banners.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const dragStart = useRef<number | null>(null);

  const go = useCallback(
    (next: number) => {
      if (count === 0) return;
      setActive(((next % count) + count) % count);
    },
    [count],
  );

  // `active` in the deps restarts the timer after a manual move, so a click
  // is not immediately undone by a pending rotation tick.
  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => {
      setActive((i) => (i + 1) % count);
    }, 7000);
    return () => clearInterval(timer);
  }, [count, paused, active]);

  if (count === 0) return null;
  const index = Math.min(active, count - 1);

  const endDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (dragStart.current === null) return;
    const delta = event.clientX - dragStart.current;
    dragStart.current = null;
    if (Math.abs(delta) > 48) go(index + (delta < 0 ? 1 : -1));
  };

  return (
    <section
      aria-label="Featured banners"
      aria-roledescription="carousel"
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          go(index + 1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          go(index - 1);
        }
      }}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        // Card controls (play, heart, kebab, dots, arrows) handle their own clicks.
        if ((event.target as HTMLElement).closest("button, a")) return;
        dragStart.current = event.clientX;
      }}
      onPointerMove={(event) => {
        if (dragStart.current === null) return;
        if (Math.abs(event.clientX - dragStart.current) > 8) {
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }
      }}
      onPointerUp={endDrag}
      onPointerCancel={() => {
        dragStart.current = null;
      }}
      onDragStart={(event) => event.preventDefault()}
      className="group relative touch-pan-y select-none rounded-2xl focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
    >
      <div key={index} className="animate-fade-in">
        <FeaturedBannerCard banner={banners[index]} />
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous banner"
            onClick={() => go(index - 1)}
            className={cn(
              GLASS_BTN,
              "absolute top-1/2 left-3 z-20 size-10 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
            )}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Next banner"
            onClick={() => go(index + 1)}
            className={cn(
              GLASS_BTN,
              "absolute top-1/2 right-3 z-20 size-10 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
            )}
          >
            <ChevronRight className="size-5" />
          </button>

          <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/45 px-2 py-1 backdrop-blur">
            {banners.map((banner, i) => (
              <button
                key={banner.bid ?? i}
                type="button"
                aria-label={`Show banner ${i + 1}`}
                aria-current={i === index}
                onClick={() => go(i)}
                className={cn(
                  "rounded-full transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary/60",
                  "h-2 w-2",
                  i === index
                    ? "bg-white shadow-[0_0_10px_rgba(255,255,255,0.6)]"
                    : "bg-white/40 hover:bg-white/75",
                )}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
