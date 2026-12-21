"use client";

/**
 * Artist detail — their songs via artist_name_songs (the API keys on the
 * name, so we resolve the id → name through artist_list when needed).
 */

import Image from "next/image";
import { Play } from "lucide-react";
import { Suspense, use } from "react";

import { EmptyState, ErrorState } from "@/components/site/ab/states";
import { OpenInAppButton } from "@/components/site/open-in-app-button";
import { SongList } from "@/components/site/song-list";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useArtistById, useArtistSongs } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

export default function ArtistPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // cacheComponents: awaiting dynamic params suspends — needs a boundary.
  return (
    <Suspense
      fallback={<div className="blur-panel h-56 w-full animate-pulse rounded-2xl" />}
    >
      <ArtistContent params={params} />
    </Suspense>
  );
}

function ArtistContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const artistId = /^[1-9][0-9]{0,9}$/.test(id) ? Number(id) : 0;

  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);

  // Resolve id → name (artist list is paginated; page 1 covers small sets).
  const artistQuery = useArtistById(artistId);
  const artist = artistQuery.data ?? undefined;

  const songs = useArtistSongs(artist?.artist_name ?? "", 1, userId);
  const items = songs.data?.items ?? [];

  const handlePlayAll = () => {
    if (items.length === 0) return;
    const queue = items.map((song) =>
      toPlayableTrack(song, { albumName: artist?.artist_name ?? "" }),
    );
    play(queue[0], queue, 0);
  };

  const loading = artistQuery.isLoading || songs.isLoading;

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6 pb-4">
      {/*hero — glass panel, round art, eyebrow/title/meta/Play. */}
      <header className="blur-panel flex flex-col gap-5 p-5 sm:flex-row sm:items-end">
        {/* `relative` contains next/image's fill layer. The old `static!`
            workaround disabled the positioning contract and let the image
            flow outside the circle on some builds. */}
        <span className="relative mx-auto block size-36 shrink-0 overflow-hidden rounded-full bg-elev shadow-xl ring-1 ring-black/10 sm:mx-0 sm:size-40">
          {artist?.artist_image ? (
            <Image
              src={artist.artist_image}
              alt={artist.artist_name}
              fill
              sizes="(max-width: 640px) 144px, 160px"
              className="object-cover"
              priority
            />
          ) : (
            <span className="flex size-full items-center justify-center text-5xl text-ink3">
              ♪
            </span>
          )}
        </span>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-[10px] font-bold tracking-[0.2em] text-ink3 uppercase">
            Artist
          </p>
          <h1 className="mt-1 truncate text-3xl font-black tracking-tight text-ink">
            {artist?.artist_name ?? (loading ? "Loading…" : "Artist")}
          </h1>
          <p className="mt-1 text-xs text-ink3">
            {items.length} song{items.length === 1 ? "" : "s"} on Jambh Bhakti
          </p>

          <button
            type="button"
            onClick={handlePlayAll}
            disabled={items.length === 0}
            className={cn(
              "focus-ring mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-background shadow-[0_14px_34px_-14px_var(--c-accent)] transition",
              "hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
            )}
          >
            <Play className="size-4 fill-current" /> Play all
          </button>
          <div className="mt-3">
            <OpenInAppButton path={`/artist/${artistId}`} />
          </div>
        </div>
      </header>

      {artistQuery.isError || songs.isError ? (
        <ErrorState
          title="This artist didn't load"
          message="Check your connection and try again."
          onRetry={() => {
            void artistQuery.refetch();
            void songs.refetch();
          }}
        />
      ) : loading ? (
        <div className="blur-panel space-y-3 p-4" aria-busy>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <span className="size-10 animate-pulse rounded-lg bg-elev2" />
              <span className="flex-1 space-y-2">
                <span className="block h-3.5 w-1/3 animate-pulse rounded bg-elev2" />
                <span className="block h-3 w-1/4 animate-pulse rounded bg-elev2" />
              </span>
            </div>
          ))}
        </div>
      ) : !artist ? (
        <EmptyState
          title="This artist is not available"
          hint="It may have been removed, or the link is no longer valid."
        />
      ) : items.length > 0 ? (
        <div className="blur-panel p-1.5 sm:p-2">
          <SongList songs={items} />
        </div>
      ) : (
        <EmptyState
          title="No songs from this artist"
          hint="New songs from this artist are on their way."
        />
      )}
    </div>
  );
}
