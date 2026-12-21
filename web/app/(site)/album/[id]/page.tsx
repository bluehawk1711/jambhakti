"use client";

/**
 * Album detail — artwork header + play-all + track list. Track queue becomes
 * the player context; play actions stay auth-gated in the store.
 */

import Image from "next/image";
import { Play } from "lucide-react";
import { Suspense, use } from "react";

import { EmptyState, ErrorState } from "@/components/site/ab/states";
import { AdSlot } from "@/components/site/ad-slot";
import { OpenInAppButton } from "@/components/site/open-in-app-button";
import { SongList } from "@/components/site/song-list";
import { Button } from "@/components/ui/button";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useAlbumSongs } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

export default function AlbumPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // cacheComponents: awaiting dynamic params suspends — needs a boundary.
  return (
    <Suspense
      fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
    >
      <AlbumContent params={params} />
    </Suspense>
  );
}

function AlbumContent({ params }: { params: Promise<{ id: string }> }) {
  // Next 16: dynamic params arrive as a Promise (unwrap with React.use()).
  const { id } = use(params);
  const albumId = Number(id) || 0;

  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);
  const album = useAlbumSongs(albumId, 1, userId);

  const songs = album.data?.items ?? [];
  const first = songs[0];
  const albumName = first?.album_name ?? first?.category_name ?? "Album";
  const artwork = first?.mp3_thumbnail_b || first?.category_image || "";

  const handlePlayAll = () => {
    if (songs.length === 0) return;
    const queue = songs.map((song) => toPlayableTrack(song, { albumName }));
    play(queue[0], queue, 0);
  };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6">
      {/* Header */}
      <header className="flex flex-col items-start gap-5 sm:flex-row sm:items-end">
        {/* fill needs a positioned box: without `relative`, the absolute image
            escaped this span and covered the whole page (prod-only layout
            shift). Keep the frame relative and let object-cover crop inside. */}
        <span className="relative block size-40 shrink-0 overflow-hidden rounded-2xl bg-muted ring-1 ring-border/60 sm:size-48">
          {artwork ? (
            <Image
              src={artwork}
              alt={albumName}
              fill
              sizes="(max-width: 640px) 160px, 192px"
              className="object-cover"
              priority
            />
          ) : (
            <span className="flex size-full items-center justify-center text-5xl text-muted-foreground">
              ♪
            </span>
          )}
        </span>

        <div className="space-y-2">
          <p className="text-[0.7rem] font-semibold tracking-widest text-muted-foreground uppercase">
            Album
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{albumName}</h1>
          <p className="text-sm text-muted-foreground">
            {songs.length} song{songs.length === 1 ? "" : "s"}
            {first?.mp3_artist ? ` · ${first.mp3_artist}` : ""}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              className="h-10 gap-2 rounded-full px-5"
              onClick={handlePlayAll}
              disabled={songs.length === 0}
            >
              <Play className="size-4 fill-current" />
              Play all
            </Button>
            <OpenInAppButton path={`/album/${albumId}`} />
          </div>
        </div>
      </header>

      {album.isError ? (
        <ErrorState
          title="This album didn't load"
          message="Check your connection and try again."
          onRetry={() => void album.refetch()}
        />
      ) : album.isLoading ? (
        <div className="space-y-2" aria-busy>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-3 rounded-lg px-2 py-2">
              <span className="size-10 animate-pulse rounded-md bg-muted" />
              <span className="h-4 w-1/3 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : songs.length > 0 ? (
        <SongList songs={songs} />
      ) : (
        <EmptyState
          title="This album is empty"
          hint="Songs from this album are on their way."
        />
      )}

      <AdSlot variant="banner" label="Sponsored" hint="Footer feed slot." />
    </div>
  );
}
