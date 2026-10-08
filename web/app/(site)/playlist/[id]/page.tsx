"use client";

/**
 * Playlist detail — playlist_songs answers with ONE row wrapping songs_list,
 * so the shared usePlaylistSongs hook unwraps it. Play-all queues everything.
 */

import { ListMusic, Play } from "lucide-react";
import { Suspense, use } from "react";

import { AdSlot } from "@/components/site/ad-slot";
import { EmptyState } from "@/components/site/media-strip";
import { SongList } from "@/components/site/song-list";
import { Button } from "@/components/ui/button";
import { toPlayableTrack } from "@/lib/site/mappers";
import { usePlaylistSongs } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

export default function PlaylistPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // cacheComponents: awaiting dynamic params suspends — needs a boundary.
  return (
    <Suspense
      fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
    >
      <PlaylistContent params={params} />
    </Suspense>
  );
}

function PlaylistContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const pid = Number(id) || 0;

  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);
  const playlist = usePlaylistSongs(pid, 1, userId);

  const detail = playlist.data?.detail;
  const songs = playlist.data?.songs ?? [];
  const name = detail?.playlist_name ?? "Playlist";
  const artwork = detail?.playlist_image ?? "";

  const handlePlayAll = () => {
    if (songs.length === 0) return;
    const queue = songs.map((song) => toPlayableTrack(song, { albumName: name }));
    play(queue[0], queue, 0);
  };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6">
      <header className="flex flex-col items-start gap-5 sm:flex-row sm:items-end">
        <span className="size-40 shrink-0 overflow-hidden rounded-2xl bg-muted ring-1 ring-border/60 sm:size-48">
          {artwork ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={artwork} alt={name} className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center text-5xl text-muted-foreground">
              <ListMusic className="size-12" />
            </span>
          )}
        </span>

        <div className="space-y-2">
          <p className="text-[0.7rem] font-semibold tracking-widest text-muted-foreground uppercase">
            Playlist
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{name}</h1>
          <p className="text-sm text-muted-foreground">
            {songs.length} song{songs.length === 1 ? "" : "s"}
          </p>
          <Button
            className="h-10 gap-2 rounded-full px-5"
            onClick={handlePlayAll}
            disabled={songs.length === 0}
          >
            <Play className="size-4 fill-current" />
            Play all
          </Button>
        </div>
      </header>

      {playlist.isLoading ? (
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
          title="This playlist is empty"
          hint="Songs added to it in the admin panel will appear here."
        />
      )}

      <AdSlot variant="mobile" label="Sponsored" hint="Mobile feed slot." />
    </div>
  );
}
