"use client";

/**
 * PlayerBar — AuraBeats floating pill (their src/components/PlayerBar.tsx).
 *
 * A pointer-events-none viewport strip centres a max-w-[1200px] glass pill:
 * - phone: pinned above the tab bar, seek strip on the pill's top edge
 * - desktop (md+): bottom-5, three clusters — now playing (25%), transport
 *   with the seek row underneath, right cluster (queue + volume)
 *
 * The artwork stays in place while playback changes; shuffle/repeat/favourite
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

  const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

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
      <div className="pointer-events-auto relative w-full max-w-[1200px] rounded-2xl border border-line bg-elev px-3 pb-2.5 pt-2 shadow-lg md:px-5 md:py-3">
        <div className="absolute inset-x-3 -top-3 md:hidden">
          <Slider
            value={[progress]}
            min={0}
            max={100}
            step={0.1}
            thumbLabel="Seek"
            disabled={duration <= 0}
            onValueChange={handleSeek}
            className="[&_[data-slot=slider-control]]:h-6 [&_[data-slot=slider-track]]:h-0.5 [&_[data-slot=slider-thumb]]:opacity-0 focus-within:[&_[data-slot=slider-thumb]]:opacity-100"
          />
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          {/* ---- left: now playing + heart (heart is a sibling — a button
              inside the open-player button navigated away on like) ---- */}
          <div className="flex min-w-0 flex-1 items-center gap-1 md:w-[25%] md:flex-none md:gap-2">
            <button
              type="button"
              onClick={openPlayer}
              aria-label={`Open player for ${track.title}`}
              className="focus-ring group flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
            >
              <Artwork
                src={track.artwork}
                alt=""
                className="size-10 shrink-0 sm:size-12"
                rounded="rounded-lg"
              />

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
              className="hidden shrink-0 text-ink3 hover:text-ink sm:inline-flex"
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
                className="hidden sm:inline-flex"
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </IconButton>

              <button
                type="button"
                onClick={toggle}
                aria-label={isPlaying ? "Pause" : "Resume"}
                title={isPlaying ? "Pause" : "Resume"}
                className="focus-ring flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-background transition-opacity hover:opacity-90"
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
                className="hidden sm:inline-flex"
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
                thumbLabel="Seek"
                disabled={duration <= 0}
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
              <div className="hidden w-20 shrink-0 lg:block xl:w-28">
                <Slider
                  value={[volume.muted ? 0 : volume.volume]}
                  min={0}
                  max={100}
                  step={1}
                  thumbLabel="Volume"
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
