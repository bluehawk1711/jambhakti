"use client";

/**
 * Artist detail — their songs via artist_name_songs (the API keys on the
 * name, so we resolve the id → name through artist_list when needed).
 */

import { Play } from "lucide-react";
import { Suspense, use } from "react";

import { EmptyState } from "@/components/site/media-strip";
import { SongList } from "@/components/site/song-list";
import { Button } from "@/components/ui/button";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useArtistSongs, useArtists } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

export default function ArtistPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // cacheComponents: awaiting dynamic params suspends — needs a boundary.
  return (
    <Suspense
      fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
    >
      <ArtistContent params={params} />
    </Suspense>
  );
}

function ArtistContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const artistId = Number(id) || 0;

  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);

  // Resolve id → name (artist list is paginated; page 1 covers small sets).
  const artists = useArtists(1);
  // Backend answers with string ids ("id":"1") — compare numerically.
  const artist = (artists.data?.items ?? []).find(
    (a) => Number(a.id) === artistId,
  );

  const songs = useArtistSongs(artist?.artist_name ?? "", 1, userId);
  const items = songs.data?.items ?? [];

  const handlePlayAll = () => {
    if (items.length === 0) return;
    const queue = items.map((song) =>
      toPlayableTrack(song, { albumName: artist?.artist_name ?? "" }),
    );
    play(queue[0], queue, 0);
  };

  const loading = artists.isLoading || songs.isLoading;

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6">
      <header className="flex flex-col items-start gap-5 sm:flex-row sm:items-end">
        <span className="size-40 shrink-0 overflow-hidden rounded-full bg-muted ring-1 ring-border/60 sm:size-44">
          {artist?.artist_image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={artist.artist_image}
              alt={artist.artist_name}
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-5xl text-muted-foreground">
              ♪
            </span>
          )}
        </span>

        <div className="space-y-2">
          <p className="text-[0.7rem] font-semibold tracking-widest text-muted-foreground uppercase">
            Artist
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {artist?.artist_name ?? (loading ? "Loading…" : "Artist")}
          </h1>
          <Button
            className="h-10 gap-2 rounded-full px-5"
            onClick={handlePlayAll}
            disabled={items.length === 0}
          >
            <Play className="size-4 fill-current" />
            Play all
          </Button>
        </div>
      </header>

      {loading ? (
        <div className="space-y-2" aria-busy>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-3 rounded-lg px-2 py-2">
              <span className="size-10 animate-pulse rounded-md bg-muted" />
              <span className="h-4 w-1/3 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : items.length > 0 ? (
        <SongList songs={items} />
      ) : (
        <EmptyState
          title="No songs from this artist"
          hint="Add tracks for them in the admin panel."
        />
      )}
    </div>
  );
}
