"use client";

/**
 * PlayerBar — AuraBeats floating pill (their src/components/PlayerBar.tsx).
 *
 * A pointer-events-none viewport strip centres a max-w-[1200px] glass pill:
 * - phone: pinned above the tab bar, seek strip on the pill's top edge
 * - desktop (md+): bottom-5, three clusters — now playing (25%), transport
 *   with the seek row underneath, right cluster (queue + volume)
 *
 * Artwork spins as a dashed ring while playing; shuffle/repeat/favourite
 * still raise toasts so every control confirms. Player logic itself is
 * untouched — this is a view over useSitePlayer.
 */

import {
  ListMusic,
  Maximize2,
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
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Artwork, IconButton } from "@/components/site/ab/ui";
import { FavButton } from "@/components/site/fav-button";
import { Slider } from "@/components/ui/slider";
import { formatTime } from "@/lib/site/mappers";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { cn } from "@/lib/utils";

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
  const router = useRouter();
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

  // Tab bar slides away on scroll-down — the pill drops with it.
  const tabHidden = useSiteUi((s) => s.tabHidden);

  const volume = useVolume();

  const track = queue[index];
  if (!track) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  const handleSeek = (value: number | readonly number[]) => {
    const raw = Array.isArray(value) ? value[0] : value;
    if (typeof raw === "number" && duration > 0) {
      seekTo((raw / 100) * duration);
    }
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

  const openPlayer = () => router.push("/player");

  return (
    <motion.div
      role="region"
      aria-label="Now playing"
      // Subtle entrance — the pill eases up the moment a track starts.
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "pointer-events-none fixed inset-x-0 z-[45] flex justify-center px-2 transition-[bottom] duration-300 ease-house md:px-5",
        aboveTabBar
          ? tabHidden
            ? "bottom-[calc(env(safe-area-inset-bottom)+1rem)] md:bottom-5"
            : "bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:bottom-5"
          : "bottom-[calc(env(safe-area-inset-bottom)+1rem)] md:bottom-5",
      )}
    >
      <div className="glass-inset pointer-events-auto relative w-full max-w-[1200px] rounded-[1.6rem] border border-line bg-elev/95 px-4 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+0.55rem)] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl md:rounded-[2rem] md:px-6 md:py-3">
        {/* phone: seek strip pinned to the pill's top edge (tap to seek) */}
        <div
          className="absolute top-0 right-0 left-0 h-[3px] overflow-hidden rounded-t-[1.6rem] md:hidden"
          onClick={(e) => {
            if (duration <= 0) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = Math.min(
              1,
              Math.max(0, (e.clientX - rect.left) / rect.width),
            );
            seekTo(pct * duration);
          }}
        >
          <div
            aria-hidden
            className="h-full bg-accent shadow-[0_0_10px_var(--c-accent)]"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2 flex items-center gap-3 md:mt-0 md:gap-4">
          {/* ---- left: now playing + heart (heart is a sibling — a button
              inside the open-player button navigated away on like) ---- */}
          <div className="flex min-w-0 flex-1 items-center gap-1 md:w-[25%] md:flex-none md:gap-2">
            <button
              type="button"
              onClick={openPlayer}
              className="focus-ring group flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
            >
            <div className="relative h-10 w-10 shrink-0 sm:h-12 sm:w-12">
              <span className="pointer-events-none absolute inset-0 rounded-full bg-white/[0.05] blur-[6px]" />
              <Artwork
                src={track.artwork}
                alt={track.title}
                className={cn(
                  "h-full w-full",
                  isPlaying && "shadow-[0_0_20px_-4px_var(--c-accent)]",
                )}
                rounded={isPlaying ? "rounded-full" : "rounded-lg"}
              />
              {isPlaying && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute -inset-[2px] animate-spin-med rounded-full border border-dashed border-accent/40"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-ink sm:text-sm">
                {track.title}
              </p>
              <p className="truncate text-[10px] text-ink3 sm:text-[11px]">
                {track.artist}
              </p>
            </div>
            </button>

            <FavButton
              songId={track.id}
              className="shrink-0 text-ink3 opacity-40 hover:opacity-100"
              favedClassName="text-accent opacity-100"
              iconClassName="h-3.5 w-3.5 sm:h-4 sm:w-4"
            />
          </div>

          {/* ---- centre: transport + (desktop) seek row ---- */}
          <div className="flex flex-col items-center gap-0.5 md:flex-1 md:max-w-xl">
            <div className="flex items-center gap-1 sm:gap-4">
              <IconButton
                size="sm"
                active={shuffle}
                onClick={handleShuffle}
                aria-label="Shuffle"
                tooltip="Shuffle"
                className="hidden sm:inline-flex"
              >
                <Shuffle className="h-4 w-4" />
              </IconButton>

              <IconButton
                size="sm"
                onClick={prev}
                aria-label="Previous track"
                tooltip="Previous"
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </IconButton>

              <button
                type="button"
                onClick={toggle}
                aria-label={isPlaying ? "Pause" : "Play"}
                className={cn(
                  "relative flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 hover:scale-105 active:scale-95 focus-ring sm:h-11 sm:w-11",
                  isPlaying
                    ? "bg-accent text-background shadow-[0_0_20px_-4px_var(--c-accent)]"
                    : "bg-foreground text-background",
                )}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current sm:h-5 sm:w-5" />
                ) : (
                  <Play className="h-4 w-4 translate-x-px fill-current sm:h-5 sm:w-5" />
                )}
              </button>

              <IconButton
                size="sm"
                onClick={next}
                aria-label="Next track"
                tooltip="Next"
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </IconButton>

              <IconButton
                size="sm"
                active={repeat === "one"}
                onClick={handleRepeat}
                aria-label={`Repeat ${repeat}`}
                tooltip={repeat === "one" ? "Repeat: On" : "Repeat: Off"}
                className={cn("hidden sm:inline-flex", repeat === "all" && "text-accent")}
              >
                {repeat === "one" ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </IconButton>
            </div>

            {/* desktop seek row */}
            <div className="hidden w-full items-center gap-2.5 md:flex">
              <span className="w-10 text-right text-[11px] tabular-nums text-ink3">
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
              <span className="w-10 text-[11px] tabular-nums text-ink3">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* ---- right: queue + volume + expand ---- */}
          <div className="flex items-center justify-end gap-1 md:w-[25%] md:gap-2">
            <IconButton
              size="sm"
              onClick={openPlayer}
              aria-label="Open queue"
              tooltip="Queue"
              className="relative"
            >
              <ListMusic className="h-4 w-4" />
              {queue.length > 1 && (
                <span className="absolute -top-0.5 -right-0.5 rounded-full bg-accent px-1 text-[9px] leading-[13px] font-bold text-background">
                  {queue.length > 99 ? "99" : queue.length}
                </span>
              )}
            </IconButton>

            <div className="hidden items-center gap-1.5 md:flex">
              <IconButton
                size="sm"
                onClick={volume.toggleMute}
                aria-label={volume.muted ? "Unmute" : "Mute"}
              >
                {volume.muted || volume.volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </IconButton>
              {/* Fixed-width wrapper: the Slider root's `data-horizontal:w-full`
                  wins over a width utility, which collapses it inside a
                  shrink-to-fit flex cluster. */}
              <div className="w-20 shrink-0 lg:w-28">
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

            <IconButton
              size="sm"
              onClick={openPlayer}
              aria-label="Expand player"
              tooltip="Expand"
              className="hidden md:inline-flex"
            >
              <Maximize2 className="h-4 w-4" />
            </IconButton>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
