"use client";

/**
 * Hero cards.
 *
 * 1. PlaylistOfDayCard — square-ish plum/maroon gradient card: eyebrow label,
 *    real playlist title, "N tracks · duration", artwork with a soft glow.
 * 2. FeaturedBannerCard — wide banner with a dark gradient overlay (never
 *    text over raw raster), centred round play, title + meta bottom-left,
 *    heart + more top-right and a thin coral progress line on the bottom.
 */

import { useState } from "react";
import Link from "next/link";
import { Heart, Pause, Play } from "lucide-react";
import { toast } from "sonner";

import { RowKebab, type KebabAction } from "@/components/site/list-row";
import { toPlayableTrack } from "@/lib/site/mappers";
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
      className="group relative isolate flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-hairline bg-[image:var(--hero-plum)] p-5 transition-transform duration-200 ease-house hover:-translate-y-0.5"
    >
      {/* Soft maroon wash so the card reads as a feature, not a flat panel. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[image:var(--hero-maroon)] opacity-70"
      />

      <header>
        <p className="text-[11px] font-semibold tracking-[0.16em] text-subtle uppercase">
          Playlist of the day
        </p>
        <h2 className="mt-1.5 line-clamp-1 text-xl font-bold tracking-tight">
          {data.title}
        </h2>
        <p className="mt-1 text-xs text-subtle">
          {data.trackCount} tracks
          {data.durationLabel ? ` · ${data.durationLabel}` : ""}
        </p>
      </header>

      <div className="relative mt-5 flex flex-1 items-center justify-center">
        {/* Glow behind the artwork. */}
        <span
          aria-hidden
          className="absolute size-40 rounded-full bg-primary/35 blur-3xl"
        />
        <span className="relative block size-40 overflow-hidden rounded-2xl ring-1 ring-white/10 shadow-[0_28px_60px_-24px_rgba(255,107,0,0.75)] sm:size-44">
          {data.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.image}
              alt=""
              className="size-full object-cover transition-transform duration-300 ease-house group-hover:scale-105"
            />
          ) : (
            <span className="flex size-full items-center justify-center bg-black/30 text-4xl text-white/70">
              ♪
            </span>
          )}
        </span>

        <button
          type="button"
          onClick={handlePlay}
          aria-label={`Play ${data.title}`}
          aria-disabled={!data.playable}
          className="absolute right-2 bottom-2 flex size-11 items-center justify-center rounded-full bg-primary text-white shadow-[0_10px_30px_-8px_rgba(255,107,0,0.9)] transition-all duration-200 ease-house hover:scale-105 active:scale-95 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
        >
          {isPlaying ? (
            <Pause className="size-4.5 fill-current" />
          ) : (
            <Play className="size-4.5 fill-current" />
          )}
        </button>
      </div>

      <Link
        href={data.href}
        className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-black/25 px-3 py-1 text-[11px] font-semibold tracking-wide text-white/85 uppercase backdrop-blur transition-colors duration-200 hover:bg-black/40 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
      >
        Open playlist
      </Link>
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
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  const currentId = useSitePlayer((s) => s.queue[s.index]?.id ?? 0);
  const currentTime = useSitePlayer((s) => s.currentTime);
  const duration = useSitePlayer((s) => s.duration);

  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const toggleFavourite = useToggleFavourite();
  const [pendingHeart, setPendingHeart] = useState(false);

  const queue = songs.map((song) =>
    toPlayableTrack(song, { albumName: banner.banner_title }),
  );
  const firstId = songs[0]?.id ?? 0;
  const isCurrent = currentId > 0 && songs.some((song) => song.id === currentId);
  const faved = Boolean(songs.find((song) => song.id === currentId)?.is_favourite);

  const progress =
    isCurrent && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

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
    const target = isCurrent ? currentId : firstId;
    if (!target) {
      toast.info("Nothing to save yet", {
        description: "This banner has no songs attached yet.",
      });
      return;
    }
    setPendingHeart(true);
    toggleFavourite.mutate(target, {
      onSuccess: (result) => {
        const { kind, message } = favouriteToast(result);
        toast[kind](message);
      },
      onError: () => toast.error("Could not update favourites"),
      onSettled: () => setPendingHeart(false),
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
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={banner.banner_image}
          alt=""
          aria-hidden
          className="absolute inset-0 -z-20 size-full object-cover"
        />
      )}
      {/* Dark gradient overlay — keeps the title readable over any artwork. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.94)_0%,rgba(0,0,0,0.62)_38%,rgba(0,0,0,0.38)_70%,rgba(0,0,0,0.55)_100%)]"
      />

      {/* Top-right actions */}
      <div className="absolute top-4 right-4 flex gap-2">
        <button
          type="button"
          onClick={handleHeart}
          aria-label={faved ? "Remove from favourites" : "Add to favourites"}
          aria-pressed={faved}
          className={cn(
            GLASS_BTN,
            faved && "text-coral",
            pendingHeart && "opacity-60",
          )}
        >
          <Heart className={cn("size-4", faved && "fill-current")} />
        </button>
        <RowKebab
          label={banner.banner_title || "Featured"}
          actions={actions}
          className="bg-black/45 backdrop-blur hover:bg-black/70 hover:text-white"
        />
      </div>

      {/* Centred round play */}
      <button
        type="button"
        onClick={handlePlay}
        aria-label={`Play ${banner.banner_title || "featured banner"}`}
        aria-disabled={queue.length === 0}
        className="absolute inset-0 z-10 m-auto flex size-14 items-center justify-center rounded-full bg-white/95 text-black shadow-[0_18px_44px_-16px_rgba(0,0,0,0.9)] transition-all duration-200 ease-house hover:scale-110 hover:bg-white active:scale-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        {isCurrent && isPlaying ? (
          <Pause className="size-5 fill-current" />
        ) : (
          <Play className="size-5 fill-current translate-x-0.5" />
        )}
      </button>

      {/* Bottom-left copy */}
      <div className="relative mt-auto p-5">
        <p className="line-clamp-1 text-[11px] font-semibold tracking-[0.16em] text-white/60 uppercase">
          {banner.banner_sort_info || "Featured"}
        </p>
        <h2 className="mt-1.5 line-clamp-1 text-2xl font-bold tracking-tight text-white">
          {banner.banner_title || "Featured"}
        </h2>
        <p className="mt-1 line-clamp-1 text-xs text-white/70">
          {songs.length} songs in this banner
        </p>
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
