"use client";

/**
 * PlayerBar — the fixed 72px bottom bar.
 *
 * Left: cover + title + artist + heart. Centre: prev / big circular play /
 * next with a thin coral progress line and times. Right: volume (icon +
 * slider), shuffle, repeat and the queue opener (→ /player).
 *
 * Phones: compact bar docked ABOVE the MobileTabBar (bottom-14).
 * Shuffle / repeat / heart all raise a toast so every control confirms.
 * Player logic itself is untouched — this is a view over useSitePlayer.
 */

import {
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Slider } from "@/components/ui/slider";
import { formatTime } from "@/lib/site/mappers";
import {
  favouriteToast,
  useIsFavourite,
  useToggleFavourite,
} from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

const GHOST_BTN =
  "flex size-9 items-center justify-center rounded-full text-muted-foreground transition-all duration-200 ease-house hover:bg-background/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none";

/** Volume lives on the singleton <audio> element — no store changes. */
function useVolume() {
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const audio = document.querySelector("audio");
    if (!audio) return;
    audio.volume = muted ? 0 : volume / 100;
  }, [volume, muted]);

  return {
    volume,
    muted,
    setVolume: (next: number) => {
      setVolume(next);
      if (muted && next > 0) setMuted(false);
    },
    toggleMute: () => setMuted((value) => !value),
  };
}

export function PlayerBar({ aboveTabBar = true }: { aboveTabBar?: boolean }) {
  const queue = useSitePlayer((s) => s.queue);
  const index = useSitePlayer((s) => s.index);
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  const currentTime = useSitePlayer((s) => s.currentTime);
  const duration = useSitePlayer((s) => s.duration);
  const toggle = useSitePlayer((s) => s.toggle);
  const next = useSitePlayer((s) => s.next);
  const prev = useSitePlayer((s) => s.prev);
  const seekTo = useSitePlayer((s) => s.seekTo);
  const shuffle = useSitePlayer((s) => s.shuffle);
  const repeat = useSitePlayer((s) => s.repeat);
  const toggleShuffle = useSitePlayer((s) => s.toggleShuffle);
  const cycleRepeat = useSitePlayer((s) => s.cycleRepeat);

  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const toggleFavourite = useToggleFavourite();

  const volume = useVolume();

  const track = queue[index];
  const liked = useIsFavourite(track?.id);
  if (!track) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  const handleSeek = (value: number | readonly number[]) => {
    const raw = Array.isArray(value) ? value[0] : value;
    if (typeof raw === "number" && duration > 0) {
      seekTo((raw / 100) * duration);
    }
  };

  const handleFavourite = () => {
    if (!user) {
      openAuth();
      return;
    }
    toggleFavourite.mutate(track.id, {
      onSuccess: (result) => {
        const { kind, message } = favouriteToast(result);
        toast[kind](message);
      },
      onError: () => toast.error("Could not update favourites"),
    });
  };

  const handleShuffle = () => {
    toggleShuffle();
    toast.info(shuffle ? "Shuffle off" : "Shuffle on");
  };

  const handleRepeat = () => {
    const before = repeat;
    cycleRepeat();
    const after =
      before === "off" ? "all" : before === "all" ? "one" : "off";
    toast.info(
      after === "off"
        ? "Repeat off"
        : after === "all"
          ? "Repeat queue"
          : "Repeat one",
    );
  };

  return (
    <div
      role="region"
      aria-label="Now playing"
      className={cn(
        "fixed inset-x-0 z-40 border-t border-hairline bg-elevated/95 backdrop-blur supports-[backdrop-filter]:bg-elevated/90",
        aboveTabBar ? "bottom-14 md:bottom-0 md:h-[72px]" : "bottom-0 h-16 md:h-[72px]",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-screen-2xl items-center gap-3 px-3 sm:gap-4 sm:px-5 md:h-full">
        {/* ---- Left: cover + titles + heart ---- */}
        <div className="flex min-w-0 flex-1 items-center gap-3 md:w-64 md:flex-none">
          <Link
            href="/player"
            aria-label={`Open player for ${track.title}`}
            className="group relative shrink-0"
          >
            {track.artwork ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={track.artwork}
                alt=""
                className="size-11 rounded-lg object-cover ring-1 ring-hairline transition-transform duration-200 ease-house group-hover:scale-105"
              />
            ) : (
              <span className="flex size-11 items-center justify-center rounded-lg bg-background text-muted-foreground ring-1 ring-hairline">
                ♪
              </span>
            )}
            <span className="pointer-events-none absolute inset-0 hidden items-center justify-center rounded-lg bg-black/50 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 md:flex">
              <Play className="size-4 fill-current" />
            </span>
          </Link>

          <div className="min-w-0 flex-1">
            <Link
              href="/player"
              aria-label={`Open player for ${track.title}`}
              className="block truncate text-sm font-semibold hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
            >
              {track.title}
            </Link>
            <p className="truncate text-xs text-subtle">{track.artist}</p>
          </div>

          <button
            type="button"
            onClick={handleFavourite}
            aria-label={liked ? "Remove from favourites" : "Add to favourites"}
            aria-pressed={liked}
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full transition-all duration-200 ease-house",
              "focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
              liked ? "text-coral" : "text-muted-foreground hover:text-coral hover:scale-110",
              toggleFavourite.isPending && "opacity-60",
            )}
          >
            <Heart className={cn("size-4", liked && "fill-current")} />
          </button>
        </div>

        {/* ---- Centre: transport + progress ---- */}
        <div className="hidden flex-1 flex-col items-center gap-1 md:flex">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className={cn(GHOST_BTN, shuffle && "text-coral")}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              onClick={handleShuffle}
            >
              <Shuffle className="size-4" />
            </button>

            <button
              type="button"
              className={GHOST_BTN}
              aria-label="Previous track"
              onClick={prev}
            >
              <SkipBack className="size-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={toggle}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex size-10 items-center justify-center rounded-full bg-foreground text-background transition-all duration-200 ease-house hover:scale-105 active:scale-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              {isPlaying ? (
                <Pause className="size-4.5 fill-current" />
              ) : (
                <Play className="size-4.5 fill-current translate-x-px" />
              )}
            </button>

            <button
              type="button"
              className={GHOST_BTN}
              aria-label="Next track"
              onClick={next}
            >
              <SkipForward className="size-4 fill-current" />
            </button>

            <button
              type="button"
              className={cn(GHOST_BTN, repeat !== "off" && "text-coral")}
              aria-label={`Repeat ${repeat}`}
              onClick={handleRepeat}
            >
              {repeat === "one" ? (
                <Repeat1 className="size-4" />
              ) : (
                <Repeat className="size-4" />
              )}
            </button>
          </div>

          <div className="flex w-full max-w-xl items-center gap-2">
            <span className="w-9 text-right text-[0.65rem] tabular-nums text-subtle">
              {formatTime(currentTime)}
            </span>
            <Slider
              value={[progress]}
              min={0}
              max={100}
              step={0.1}
              aria-label="Seek"
              onValueChange={handleSeek}
              className="flex-1"
            />
            <span className="w-9 text-[0.65rem] tabular-nums text-subtle">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* ---- Right: volume + shuffle/repeat (mobile) + queue ---- */}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
          <button
            type="button"
            className={GHOST_BTN}
            aria-label={volume.muted ? "Unmute" : "Mute"}
            onClick={volume.toggleMute}
          >
            {volume.muted || volume.volume === 0 ? (
              <VolumeX className="size-4" />
            ) : (
              <Volume2 className="size-4" />
            )}
          </button>
          {/* Fixed-width wrapper: the Slider root's `data-horizontal:w-full`
              wins over a width utility, which collapses it inside a
              shrink-to-fit flex cluster. */}
          <div className="w-24 shrink-0">
            <Slider
              value={[volume.muted ? 0 : volume.volume]}
              min={0}
              max={100}
              step={1}
              aria-label="Volume"
              onValueChange={(value) => {
                const raw = Array.isArray(value) ? value[0] : value;
                if (typeof raw === "number") volume.setVolume(raw);
              }}
              className="w-full"
            />
          </div>
        </div>

        <Link
          href="/player"
          aria-label="Open queue"
          className={cn(GHOST_BTN, "hidden shrink-0 md:flex")}
          title="Queue"
        >
          <ListMusic className="size-4" />
        </Link>

        {toggleFavourite.isPending && (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-subtle md:hidden" />
        )}

        {/* ---- Phone transport (compact) ---- */}
        <div className="flex shrink-0 items-center gap-1 md:hidden">
          <button
            type="button"
            className="flex size-10 items-center justify-center rounded-full bg-foreground text-background transition-transform duration-200 active:scale-95"
            aria-label={isPlaying ? "Pause" : "Play"}
            onClick={toggle}
          >
            {isPlaying ? (
              <Pause className="size-5 fill-current" />
            ) : (
              <Play className="size-5 fill-current translate-x-px" />
            )}
          </button>
          <button
            type="button"
            className={GHOST_BTN}
            aria-label="Next track"
            onClick={next}
          >
            <SkipForward className="size-4.5 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
}
