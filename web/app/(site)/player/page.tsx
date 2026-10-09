"use client";

/**
 * Full player — full screen (the shell drops the sidebar, header, tabs and
 * the mini player for /player).
 *
 * Two panes: the player on the left (artwork disc, title, seek, transport)
 * and the queue as a right-hand sidebar, stacking below the player on
 * phones. Every control confirms with a toast.
 */

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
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
  X,
} from "lucide-react";

import { Slider } from "@/components/ui/slider";
import { formatTime } from "@/lib/site/mappers";
import {
  favouriteToast,
  useIsFavourite,
  useToggleFavourite,
} from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { cn } from "@/lib/utils";

const GHOST =
  "flex size-10 items-center justify-center rounded-full text-muted-foreground transition-all duration-200 ease-house hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none";

const WIDE_QUERY = "(min-width: 1024px)";

/** Viewport width as external state — no setState-in-effect flash. */
function subscribeWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const getWide = () => window.matchMedia(WIDE_QUERY).matches;

/**
 * Queue list — one implementation for both placements: the desktop right
 * rail and the mobile overlay drawer.
 */
function QueuePanel({ onClose }: { onClose?: () => void }) {
  const queue = useSitePlayer((s) => s.queue);
  const index = useSitePlayer((s) => s.index);
  const isPlaying = useSitePlayer((s) => s.isPlaying);

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-hairline px-5 py-4">
        <h2 className="text-[11px] font-semibold tracking-[0.16em] text-subtle uppercase">
          Queue
        </h2>
        <div className="flex items-center gap-3">
          <span className="text-xs tabular-nums text-subtle">
            {queue.length} track{queue.length === 1 ? "" : "s"}
          </span>
          {onClose && (
            <button
              type="button"
              aria-label="Close queue"
              onClick={onClose}
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 ease-house hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      <ol className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
        {queue.map((item, itemIndex) => {
          const current = itemIndex === index;
          return (
            <li key={`${item.id}-${itemIndex}`}>
              <button
                type="button"
                onClick={() =>
                  useSitePlayer.getState().play(item, queue, itemIndex)
                }
                className={cn(
                  "group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors duration-200 ease-house",
                  "hover:bg-elevated focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
                  current && "bg-background/70",
                )}
              >
                <span className="w-5 shrink-0 text-center text-xs tabular-nums text-subtle">
                  {current && isPlaying ? "▶" : itemIndex + 1}
                </span>
                {item.artwork ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.artwork}
                    alt=""
                    className="size-9 shrink-0 rounded-lg object-cover ring-1 ring-hairline"
                  />
                ) : (
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-subtle ring-1 ring-hairline">
                    ♪
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate text-sm font-semibold",
                      current && "text-primary",
                    )}
                  >
                    {item.title}
                  </span>
                  <span className="block truncate text-xs text-subtle">
                    {item.artist}
                  </span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-subtle">
                  {item.duration > 0 ? formatTime(item.duration) : ""}
                </span>
              </button>
            </li>
          );
        })}

        {queue.length === 0 && (
          <li className="px-3 py-8 text-center text-xs text-subtle">
            The queue is empty — press play on any list.
          </li>
        )}
      </ol>
    </>
  );
}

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

  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const toggleFavourite = useToggleFavourite();
  // Queue sidebar: static right rail on desktop, overlay drawer on phones.
  // `isDesktop` uses the server snapshot (true) during hydration so the
  // prerendered HTML matches, then flips without a setState-in-effect; the
  // queue follows the viewport until the user toggles it once.
  const isDesktop = useSyncExternalStore(subscribeWide, getWide, () => true);
  const [queueToggled, setQueueToggled] = useState<boolean | null>(null);
  const queueOpen = queueToggled ?? isDesktop;
  const setQueueOpen = (next: boolean | ((open: boolean) => boolean)) =>
    setQueueToggled(typeof next === "function" ? next(queueOpen) : next);

  const track = queue[index];
  const liked = useIsFavourite(track?.id);
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  const handleSeek = (value: number | readonly number[]) => {
    const raw = Array.isArray(value) ? value[0] : value;
    if (typeof raw === "number" && duration > 0) {
      seekTo((raw / 100) * duration);
    }
  };  const handleFavourite = () => {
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
          className="mt-2 h-11 rounded-full bg-primary px-6 text-sm font-semibold text-white transition-all duration-200 ease-house hover:brightness-110 active:scale-95"
        >
          Browse music
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-svh overflow-hidden lg:flex-row">
      {/* ---------------------------------------------------------- player */}
      <section className="relative flex min-h-0 min-w-0 flex-1 flex-col px-5 py-4 lg:px-10">
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className={GHOST}
          >
            <ArrowLeft className="size-5" />
          </button>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-subtle uppercase">
            Now playing
          </p>
          {/* Queue sidebar toggle — the only way into the queue on phones,
              and a real collapse control on desktop. */}
          <button
            type="button"
            onClick={() => setQueueOpen((open) => !open)}
            aria-label={queueOpen ? "Hide queue" : "Show queue"}
            aria-expanded={queueOpen}
            aria-controls="player-queue"
            className={cn(GHOST, queueOpen && "text-primary")}
          >
            <ListMusic className="size-5" />
          </button>
        </header>

        <div className="mx-auto flex w-full max-w-xl min-h-0 flex-1 flex-col justify-center gap-5 py-4">
          {/* Artwork disc — capped in vh so the whole layout fits the
              viewport without a page scrollbar. */}
          <div className="flex justify-center">
            <div
              className={cn(
                "flex aspect-square w-full max-w-[min(17rem,32vh)] items-center justify-center rounded-full border border-hairline bg-elevated p-5 shadow-[0_40px_90px_-40px_rgba(255,107,0,0.55)]",
                isPlaying && "animate-spin [animation-duration:18s]",
              )}
            >
              {track.artwork ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={track.artwork}
                  alt=""
                  className="size-full rounded-full object-cover"
                />
              ) : (
                <span className="flex size-full items-center justify-center rounded-full bg-primary/15 text-5xl text-primary">
                  ♪
                </span>
              )}
            </div>
          </div>

          {/* Title + favourite */}
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-bold tracking-tight">
                {track.title}
              </h1>
              <p className="truncate text-sm text-subtle">{track.artist}</p>
            </div>
            <button
              type="button"
              aria-label={liked ? "Remove from favourites" : "Add to favourites"}
              aria-pressed={liked}
              onClick={handleFavourite}
              className={cn(
                "flex size-11 items-center justify-center rounded-full transition-all duration-200 ease-house",
                "focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
                liked
                  ? "text-coral"
                  : "text-muted-foreground hover:text-coral hover:scale-110",
                toggleFavourite.isPending && "opacity-60",
              )}
            >
              <Heart
                className={cn("size-5.5", liked && "fill-current")}
              />
            </button>
            {toggleFavourite.isPending && (
              <Loader2 className="size-4 animate-spin text-subtle" />
            )}
          </div>

          {/* Seek */}
          <div className="space-y-2">
            <Slider
              value={[progress]}
              min={0}
              max={100}
              step={0.1}
              aria-label="Seek"
              onValueChange={handleSeek}
            />
            <div className="flex justify-between text-xs tabular-nums text-subtle">
              <span>{formatTime(currentTime)}</span>
              <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
            </div>
          </div>

          {/* Transport */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className={cn(GHOST, shuffle && "text-coral")}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              onClick={handleShuffle}
            >
              <Shuffle className="size-5" />
            </button>
            <button
              type="button"
              className={GHOST}
              aria-label="Previous track"
              onClick={prev}
            >
              <SkipBack className="size-6 fill-current" />
            </button>
            <button
              type="button"
              aria-label={isPlaying ? "Pause" : "Play"}
              onClick={toggle}
              className="flex size-14 items-center justify-center rounded-full bg-foreground text-background shadow-[0_18px_40px_-18px_rgba(255,255,255,0.6)] transition-all duration-200 ease-house hover:scale-105 active:scale-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              {isPlaying ? (
                <Pause className="size-6 fill-current" />
              ) : (
                <Play className="size-6 fill-current translate-x-0.5" />
              )}
            </button>
            <button
              type="button"
              className={GHOST}
              aria-label="Next track"
              onClick={next}
            >
              <SkipForward className="size-6 fill-current" />
            </button>
            <button
              type="button"
              className={cn(GHOST, repeat !== "off" && "text-coral")}
              aria-label={`Repeat ${repeat}`}
              onClick={handleRepeat}
            >
              {repeat === "one" ? (
                <Repeat1 className="size-5" />
              ) : (
                <Repeat className="size-5" />
              )}
            </button>
          </div>
        </div>
      </section>

      {/* ------------------------------------------- queue rail / drawer */}
      {/* Same panel in both placements: a static rail ≥ lg, an overlay
          drawer below it, opened by the header toggle. */}
      <aside
        id="player-queue"
        aria-label="Queue"
        className={cn(
          "min-h-0 w-[360px] shrink-0 flex-col border-l border-hairline bg-elevated/50",
          queueOpen ? "hidden lg:flex" : "hidden",
        )}
      >
        <QueuePanel />
      </aside>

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
            className="absolute inset-y-0 right-0 flex w-[86vw] max-w-sm flex-col border-l border-hairline bg-background"
          >
            <QueuePanel onClose={() => setQueueOpen(false)} />
          </aside>
        </div>
      )}
    </div>
  );
}
