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
import { useState } from "react";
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
} from "lucide-react";

import { Slider } from "@/components/ui/slider";
import { formatTime } from "@/lib/site/mappers";
import { useToggleFavourite } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { cn } from "@/lib/utils";

const GHOST =
  "flex size-10 items-center justify-center rounded-full text-muted-foreground transition-all duration-200 ease-house hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none";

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
  const [pendingHeart, setPendingHeart] = useState(false);

  const track = queue[index];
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
  };

  const handleFavourite = () => {
    if (!user) {
      openAuth();
      return;
    }
    setPendingHeart(true);
    toggleFavourite.mutate(track.id, {
      onSuccess: () => toast.success("Added to Favourites"),
      onError: () => toast.error("Could not update favourites"),
      onSettled: () => setPendingHeart(false),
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
    <div className="flex min-h-svh flex-col lg:flex-row">
      {/* ---------------------------------------------------------- player */}
      <section className="relative flex flex-1 flex-col px-5 py-5 lg:px-10">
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
          <span className="w-10" aria-hidden />
        </header>

        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 py-8">
          {/* Artwork disc */}
          <div className="flex justify-center">
            <div
              className={cn(
                "flex aspect-square w-full max-w-sm items-center justify-center rounded-full border border-hairline bg-elevated p-6 shadow-[0_40px_90px_-40px_rgba(255,107,0,0.55)]",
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
              aria-label="Add to favourites"
              aria-pressed={pendingHeart}
              onClick={handleFavourite}
              className={cn(
                "flex size-11 items-center justify-center rounded-full transition-all duration-200 ease-house",
                "focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
                pendingHeart
                  ? "text-coral"
                  : "text-muted-foreground hover:text-coral hover:scale-110",
                toggleFavourite.isPending && "opacity-60",
              )}
            >
              <Heart className={cn("size-5.5", pendingHeart && "fill-current")} />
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

      {/* ------------------------------------------------------ queue rail */}
      <aside
        aria-label="Queue"
        className="flex max-h-[45vh] w-full flex-col border-t border-hairline bg-elevated/50 lg:max-h-none lg:w-[360px] lg:border-t-0 lg:border-l"
      >
        <div className="flex items-center justify-between gap-2 border-b border-hairline px-5 py-4">
          <h2 className="text-[11px] font-semibold tracking-[0.16em] text-subtle uppercase">
            Queue
          </h2>
          <span className="text-xs tabular-nums text-subtle">
            {queue.length} track{queue.length === 1 ? "" : "s"}
          </span>
        </div>

        <ol className="flex-1 space-y-1.5 overflow-y-auto p-3">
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
      </aside>
    </div>
  );
}
