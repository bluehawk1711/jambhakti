"use client";

/**
 * Full player — AuraBeats FullScreenPlayer port (their src/components/
 * FullScreenPlayer.tsx).
 *
 * Their layout: artwork-blur backdrop filling the screen, floating glass
 * buttons (no header bar), spinning disc with glow rings + dashed ring,
 * mirror-bar visualiser, seek + white transport row, secondary row
 * (favourite / volume), and the "Up next" glass panel on lg.
 *
 * Dropped (features this project doesn't have): lyrics, sleep timer,
 * offline/download controls, romanisation. Kept ours: stop-playback close
 * (locked), queue rail + phone drawer, toasts on every control.
 */

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import {
  ChevronDown,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import { Artwork, IconButton } from "@/components/site/ab/ui";
import { gradientFrom as gradientFromDeco } from "@/components/site/ab/format";
import { FavButton } from "@/components/site/fav-button";
import { GLASS, MirrorBars, QueuePanel } from "@/components/site/player-panels";
import { Slider } from "@/components/ui/slider";
import { formatTime } from "@/lib/site/mappers";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { cn } from "@/lib/utils";

const WIDE_QUERY = "(min-width: 1024px)";

/** Viewport width as external state — no setState-in-effect flash. */
function subscribeWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const getWide = () => window.matchMedia(WIDE_QUERY).matches;

export default function PlayerPage() {
  const router = useRouter();

  const queue = useSitePlayer((s) => s.queue);
  const index = useSitePlayer((s) => s.index);
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  const currentTime = useSitePlayer((s) => s.currentTime);
  const duration = useSitePlayer((s) => s.duration);
  const shuffle = useSitePlayer((s) => s.shuffle);
  const repeat = useSitePlayer((s) => s.repeat);
  const toggle = useSitePlayer((s) => s.toggle);
  const next = useSitePlayer((s) => s.next);
  const prev = useSitePlayer((s) => s.prev);
  const seekTo = useSitePlayer((s) => s.seekTo);
  const toggleShuffle = useSitePlayer((s) => s.toggleShuffle);
  const cycleRepeat = useSitePlayer((s) => s.cycleRepeat);
  const stop = useSitePlayer((s) => s.stop);

  // Queue: static glass rail on lg, overlay drawer on phones.
  const isDesktop = useSyncExternalStore(subscribeWide, getWide, () => true);
  const [queueToggled, setQueueToggled] = useState<boolean | null>(null);
  const queueOpen = queueToggled ?? isDesktop;
  const setQueueOpen = (next: boolean | ((open: boolean) => boolean)) =>
    setQueueToggled(typeof next === "function" ? next(queueOpen) : next);

  const [volume, setVolumeState] = useState(100);
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    const audio = document.querySelector("audio");
    if (audio) audio.volume = muted ? 0 : volume / 100;
  }, [volume, muted]);

  const track = queue[index];
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const VolumeIcon =
    muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  // Esc closes the player (their floating close, keyboard parity).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") goBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const after = before === "off" ? "all" : before === "all" ? "one" : "off";
    toast.info(
      after === "off"
        ? "Repeat off"
        : after === "all"
          ? "Repeat queue"
          : "Repeat one",
    );
  };

  if (!track) {
    return (
      <div className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="flex size-20 items-center justify-center rounded-full border border-primary/40 bg-elevated text-primary">
          <ListMusic className="size-9" />
        </span>
        <h1 className="text-xl font-bold tracking-tight">No song playing</h1>
        <p className="text-sm text-subtle">
          Pick a track from the home page or your library and it will show up
          here.
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mt-2 h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-all duration-200 ease-house hover:brightness-110 active:scale-95"
        >
          Browse music
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex h-svh overflow-hidden">
      {/* backdrop — artwork glow fills the entire screen */}
      <div className="absolute inset-0 overflow-hidden bg-black">
        {track.artwork ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={track.artwork}
            alt=""
            className="absolute inset-0 h-full w-full scale-[1.8] object-cover opacity-50 blur-[120px] saturate-150"
          />
        ) : (
          <div
            className="absolute inset-0 scale-[1.8] opacity-50 blur-[120px]"
            style={{ backgroundImage: gradientFromDeco(track.title) }}
          />
        )}
        <div className="absolute inset-0 bg-black/25" />
      </div>

      {/* w-full flex-1 — as a bare flex item this column shrank to its
          content and the whole player sat left of centre. */}
      <div className="relative z-10 flex h-full w-full flex-1 flex-col">
        {/* floating buttons — no bar, no header */}
        <div className="absolute top-4 right-4 left-4 z-50 flex items-center justify-between sm:top-6 sm:right-6 sm:left-6">
          <div className="flex items-center gap-2">
            <IconButton onClick={goBack} aria-label="Close player" className={GLASS}>
              <ChevronDown className="h-5 w-5" />
            </IconButton>
            {/* Close: stop playback + clear the queue (locked decision). */}
            <IconButton
              onClick={() => {
                stop();
                toast.info("Playback stopped");
                goBack();
              }}
              aria-label="Stop playback"
              className={GLASS}
            >
              <X className="h-5 w-5" />
            </IconButton>
          </div>

          <IconButton
            onClick={() => setQueueOpen((open) => !open)}
            aria-label={queueOpen ? "Hide queue" : "Show queue"}
            aria-expanded={queueOpen}
            aria-controls="player-queue"
            className={cn(GLASS, queueOpen && "text-accent")}
          >
            <ListMusic className="h-5 w-5" />
          </IconButton>
        </div>

        <div className="flex min-h-0 flex-1 flex-col px-4 sm:px-8 lg:flex-row lg:items-stretch lg:gap-10">
          {/* ---- main: disc + title + controls ---- */}
          <div className="flex min-w-0 flex-1 flex-col items-center">
            <div className="flex w-full flex-1 flex-col items-center justify-center gap-5 pt-16">
              {/* artwork disc with glow + rings */}
              <div className="relative w-[min(60vw,17rem)] sm:w-[min(32vh,17rem)]">
                <div
                  className={cn(
                    "absolute -inset-8 -z-10 rounded-full blur-[60px] transition-opacity duration-1000",
                    isPlaying ? "opacity-60" : "opacity-20",
                  )}
                  style={{
                    backgroundImage: gradientFromDeco(track.title),
                  }}
                />
                <div
                  className={cn(
                    "absolute inset-0 flex items-center justify-center rounded-full transition-all duration-700",
                    isPlaying ? "opacity-100" : "opacity-0",
                  )}
                  aria-hidden
                >
                  <span className="pointer-events-none absolute inset-[-8px] rounded-full border-[3px] border-white/[0.08]" />
                  <span className="pointer-events-none absolute inset-[-16px] rounded-full border border-white/[0.04]" />
                  <span className="pointer-events-none absolute inset-[-12px] rounded-full border border-dashed border-white/15 animate-spin-slow" />
                </div>
                <div className={cn("transition-all duration-700", isPlaying && "animate-spin-slow")}>
                  <Artwork
                    src={track.artwork}
                    alt={track.title}
                    className="aspect-square w-full shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-[6px] ring-black/30"
                    rounded="rounded-full"
                    eager
                  />
                </div>
                <span
                  aria-hidden
                  className="absolute top-1/2 left-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/20 bg-black/60 shadow-inner sm:h-8 sm:w-8"
                />
              </div>

              <div className="w-full max-w-xl text-center">
                <h1 className="truncate text-2xl font-black tracking-tight text-white sm:text-4xl">
                  {track.title}
                </h1>
                <p className="mt-1.5 truncate text-sm text-white/70 sm:text-base">
                  {track.artist}
                </p>
              </div>

              <div className="w-full max-w-xl">
                <MirrorBars active={isPlaying} />
              </div>
            </div>

            {/* controls — always visible */}
            <div className="w-full max-w-xl shrink-0 space-y-3 pt-3 pb-6">
              <div className="w-full">
                <Slider
                  value={[progress]}
                  min={0}
                  max={100}
                  step={0.1}
                  aria-label="Seek"
                  onValueChange={handleSeek}
                />
                <div className="flex justify-between text-[11px] tabular-nums text-white/60">
                  <span>{formatTime(currentTime)}</span>
                  <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 sm:gap-5">
                <IconButton
                  active={shuffle}
                  onClick={handleShuffle}
                  aria-label="Shuffle"
                  className="text-white/70 hover:text-white"
                >
                  <Shuffle className="h-[18px] w-[18px]" />
                </IconButton>
                <IconButton
                  onClick={prev}
                  aria-label="Previous"
                  className="text-white hover:bg-white/10"
                >
                  <SkipBack className="h-7 w-7 fill-current" />
                </IconButton>
                <button
                  type="button"
                  onClick={toggle}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  className={cn(
                    "focus-ring flex h-16 w-16 items-center justify-center rounded-full bg-white text-black shadow-2xl transition-transform hover:scale-105 active:scale-95",
                    isPlaying && "shadow-[0_0_44px_-6px_var(--c-accent)]",
                  )}
                >
                  {isPlaying ? (
                    <Pause className="h-7 w-7 fill-current" />
                  ) : (
                    <Play className="h-7 w-7 translate-x-[2px] fill-current" />
                  )}
                </button>
                <IconButton
                  onClick={next}
                  aria-label="Next"
                  className="text-white hover:bg-white/10"
                >
                  <SkipForward className="h-7 w-7 fill-current" />
                </IconButton>
                <IconButton
                  active={repeat === "one"}
                  onClick={handleRepeat}
                  aria-label={`Repeat ${repeat}`}
                  className={cn(
                    "transition-colors",
                    repeat === "one"
                      ? "text-accent"
                      : repeat === "all"
                        ? "text-white"
                        : "text-white/40 hover:text-white",
                  )}
                >
                  {repeat === "one" ? (
                    <Repeat1 className="h-[18px] w-[18px]" />
                  ) : (
                    <Repeat className="h-[18px] w-[18px]" />
                  )}
                </IconButton>
              </div>

              <div className="flex items-center justify-center gap-3">
                <FavButton
                  songId={track.id}
                  className="text-white/70 hover:text-white"
                  favedClassName="text-accent"
                  iconClassName="h-5 w-5"
                />
                <IconButton
                  onClick={() => setMuted((v) => !v)}
                  aria-label={muted ? "Unmute" : "Mute"}
                  className="text-white/70 hover:text-white"
                >
                  <VolumeIcon className="h-5 w-5" />
                </IconButton>
                <div className="w-24 sm:w-36">
                  <Slider
                    value={[muted ? 0 : volume]}
                    min={0}
                    max={100}
                    step={1}
                    aria-label="Volume"
                    onValueChange={(value) => {
                      const raw = Array.isArray(value) ? value[0] : value;
                      if (typeof raw === "number") {
                        setVolumeState(raw);
                        if (muted && raw > 0) setMuted(false);
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ---- right: up next glass panel (lg rail / hidden) ---- */}
          <aside
            id="player-queue"
            aria-label="Queue"
            className={cn(
              "scroll-area blur-panel m-0 min-h-0 max-h-[38vh] shrink-0 overflow-y-auto rounded-2xl border border-white/10 bg-black/40 p-3 lg:m-4 lg:max-h-[calc(100vh-8rem)] lg:w-[23rem]",
              queueOpen ? "hidden lg:flex lg:flex-col" : "hidden",
            )}
          >
            <QueuePanel />
          </aside>
        </div>

        {/* ---- phone: queue as an overlay drawer ---- */}
        {queueOpen && !isDesktop && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Close queue"
              onClick={() => setQueueOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <aside
              aria-label="Queue"
              className="absolute inset-y-0 right-0 flex w-[86vw] max-w-sm flex-col border-l border-white/10 bg-black/85 backdrop-blur-xl"
            >
              <QueuePanel onClose={() => setQueueOpen(false)} />
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
