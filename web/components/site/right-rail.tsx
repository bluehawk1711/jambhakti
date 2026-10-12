"use client";

/**
 * RightRail — the home page's side content, now rendered BELOW the hero as
 * part of the bento grid (owner: the New Releases section was removed so the
 * banner could grow).
 *
 * Sections: LISTEN MORE OFTEN · FAVOURITE ARTISTS (ranked) plus a small,
 * clearly-labelled Sponsored card (never full-bleed). Each block is its own
 * glass card so it lines up with the rest of the bento tiles.
 */

import Link from "next/link";
import { Heart } from "lucide-react";

import { AdSlot } from "@/components/site/ad-slot";
import { ArtistRankItem } from "@/components/site/artist-rank-item";
import { ListRow } from "@/components/site/list-row";
import { TrackRow } from "@/components/site/track-row";
import { Skeleton } from "@/components/ui/skeleton";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useFavourites } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteRecent } from "@/lib/site/store/useSiteRecent";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import type { ApiArtist } from "@/lib/site/types";

const RAIL_LIMIT = 4;

function SectionHeader({
  title,
  href,
  seeAllHref,
}: {
  title: string;
  href?: string;
  seeAllHref?: string;
}) {
  const heading = (
    <span className="text-[11px] font-semibold tracking-[0.16em] text-subtle uppercase">
      {title}
    </span>
  );

  return (
    <div className="flex items-center justify-between gap-2 px-2">
      {href ? (
        <Link
          href={href}
          className="transition-colors duration-200 hover:text-foreground"
        >
          {heading}
        </Link>
      ) : (
        heading
      )}
      {seeAllHref && (
        <Link
          href={seeAllHref}
          className="text-[11px] font-semibold text-primary transition-opacity duration-200 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
        >
          See all
        </Link>
      )}
    </div>
  );
}

/** Signed in → favourites; guest → locally played tracks. */
function ListenMoreOften() {
  const userId = useSiteUser((s) => s.user?.userId);
  const openAuth = useSiteUi((s) => s.openAuth);
  const favourites = useFavourites(1, userId);
  const recent = useSiteRecent((s) => s.tracks);
  const play = useSitePlayer((s) => s.play);
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  const currentId = useSitePlayer((s) => s.queue[s.index]?.id ?? 0);

  const signedIn = Boolean(userId);
  const songs = (favourites.data?.items ?? []).slice(0, RAIL_LIMIT);
  const tracks = recent.slice(0, RAIL_LIMIT);

  if (signedIn && favourites.isLoading) {
    return (
      <div className="space-y-2 px-2" aria-busy>
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex h-14 items-center gap-3">
            <Skeleton className="size-10 rounded-lg" />
            <span className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (signedIn && songs.length === 0) {
    return (
      <p className="px-2 py-3 text-xs text-subtle">
        Heart a song and it lands here.
      </p>
    );
  }

  if (!signedIn) {
    if (tracks.length === 0) {
      return (
        <p className="px-2 py-3 text-xs text-subtle">
          Songs you play show up here.
        </p>
      );
    }
    return (
      <div className="space-y-1.5">
        {tracks.map((track, index) => {
          const playing = currentId === track.id && isPlaying;
          return (
            <ListRow
              key={`${track.id}-${index}`}
              title={track.title}
              subtitle={track.artist}
              image={track.artwork}
              onPlay={() => {
                if (!useSiteUser.getState().user) {
                  openAuth();
                  return;
                }
                play(track, tracks, index);
              }}
              playing={playing}
              isCurrent={currentId === track.id}
              right={
                <span className="pr-1 text-coral" aria-hidden>
                  <Heart className="size-4 fill-current" />
                </span>
              }
            />
          );
        })}
      </div>
    );
  }

  const queue = songs.map((song) => toPlayableTrack(song));

  return (
    <div role="list" className="space-y-1.5">
      {songs.map((song, index) => (
        <TrackRow
          key={song.id}
          song={song}
          queue={queue}
          index={index}
          showDuration={false}
        />
      ))}
    </div>
  );
}

export function RightRail({ artists }: { artists: ApiArtist[] }) {
  const ranked = artists.slice(0, 5);

  return (
    <aside
      aria-label="Discover"
      className="flex min-w-0 flex-col gap-4"
    >
      {/* Each block is a bento card so it aligns with the browse panel. */}
      <section
        aria-label="Listen more often"
        className="blur-panel min-w-0 space-y-2.5 p-4"
      >
        <SectionHeader title="Listen more often" />
        <ListenMoreOften />
      </section>

      <section
        aria-label="Favourite artists"
        className="blur-panel min-w-0 space-y-2.5 p-4"
      >
        <SectionHeader
          title="Favourite artists"
          seeAllHref="/library/artists"
        />
        <div className="space-y-1.5">
          {ranked.length === 0 ? (
            <p className="px-2 py-3 text-xs text-subtle">
              Artists appear here once the catalogue fills up.
            </p>
          ) : (
            ranked.map((artist, index) => (
              <ArtistRankItem
                key={artist.id}
                rank={index + 1}
                name={artist.artist_name}
                image={artist.artist_image_thumb || artist.artist_image}
                href={`/artist/${artist.id}`}
              />
            ))
          )}
        </div>
      </section>

      {/* Small, labelled ad — same card treatment as everything else. */}
      <AdSlot
        variant="rail"
        label="Sponsored"
        hint="Reach thousands of devotional listeners."
      />
    </aside>
  );
}
