"use client";

/**
 * Public song page — destination for shared song links when the app is not
 * installed. Shows the track and a Play button; never autoplays.
 */

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Music2, Play } from "lucide-react";
import { Suspense, use } from "react";

import { EmptyState, ErrorState } from "@/components/site/ab/states";
import { OpenInAppButton } from "@/components/site/open-in-app-button";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useSong } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

export default function SongPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
    >
      <SongContent params={params} />
    </Suspense>
  );
}

function SongContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const songId = /^[1-9]\d*$/.test(id) ? Number(id) : 0;
  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);
  const songQuery = useSong(songId, userId);

  const song = songQuery.data;
  const available = Boolean(song?.id && song?.mp3_url);
  const artwork = song?.mp3_thumbnail_b || song?.mp3_thumbnail_s || "";
  const title = song?.mp3_title || "Bhajan";
  const artist = song?.mp3_artist || "Unknown artist";

  const handlePlay = () => {
    if (!available || !song) return;
    const track = toPlayableTrack(song);
    play(track, [track], 0);
  };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6 pb-4">
      <Link
        href="/bhajans"
        className="focus-ring inline-flex items-center gap-1.5 text-xs font-bold text-ink3 transition-colors hover:text-accent"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All bhajans
      </Link>

      {songQuery.isError ? (
        <ErrorState
          title="This bhajan didn't load"
          message="Check your connection and try again."
          onRetry={() => void songQuery.refetch()}
        />
      ) : songQuery.isLoading ? (
        <div className="blur-panel flex flex-col gap-5 p-5 sm:flex-row sm:items-end" aria-busy>
          <span className="mx-auto block size-40 shrink-0 animate-pulse rounded-2xl bg-elev2 sm:mx-0 sm:size-48" />
          <div className="mx-auto w-full max-w-md space-y-3 sm:mx-0">
            <span className="block h-3 w-20 animate-pulse rounded bg-elev2" />
            <span className="block h-9 w-2/3 animate-pulse rounded bg-elev2" />
            <span className="block h-4 w-1/3 animate-pulse rounded bg-elev2" />
          </div>
        </div>
      ) : !available || songId === 0 ? (
        <EmptyState
          title="This bhajan is not available"
          hint="It may have been removed, or the link is no longer valid."
        />
      ) : (
        <>
          <header className="blur-panel flex flex-col items-start gap-5 p-5 sm:flex-row sm:items-end">
            <span className="relative block size-40 shrink-0 overflow-hidden rounded-2xl bg-muted ring-1 ring-border/60 sm:size-48">
              {artwork ? (
                <Image
                  src={artwork}
                  alt={title}
                  fill
                  sizes="(max-width: 640px) 160px, 192px"
                  className="object-cover"
                  priority
                />
              ) : (
                <span className="flex size-full items-center justify-center text-5xl text-muted-foreground">
                  <Music2 className="size-12" />
                </span>
              )}
            </span>

            <div className="min-w-0 space-y-2">
              <p className="text-[0.7rem] font-semibold tracking-widest text-muted-foreground uppercase">
                Bhajan
              </p>
              <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
              <p className="text-sm text-muted-foreground">
                {artist}
                {song?.category_name ? ` · ${song.category_name}` : ""}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handlePlay}
                  className="focus-ring inline-flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-sm font-bold text-background shadow-[0_14px_34px_-14px_var(--c-accent)] transition hover:brightness-110 active:scale-[0.97]"
                >
                  <Play className="size-4 fill-current" /> Play
                </button>
                <OpenInAppButton path={`/song/${songId}`} />
              </div>
            </div>
          </header>

          {song?.mp3_description ? (
            <section className="blur-panel p-5">
              <h2 className="text-sm font-black tracking-tight text-ink">About this bhajan</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink2">
                {song.mp3_description
                  .replace(/<br\s*\/?>/gi, "\n")
                  .replace(/<[^>]*>/g, "")
                  .replace(/&nbsp;/g, " ")
                  .replace(/&amp;/g, "&")
                  .trim()}
              </p>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
