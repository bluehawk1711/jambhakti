"use client";

/**
 * Favourites — auth-gated list: guests see a sign-in prompt (same modal as
 * playback), signed-in users get their favourite songs.
 */

import { Heart, Play } from "lucide-react";
import { useState } from "react";

import { ListPage } from "@/components/site/list-page";
import { SongList } from "@/components/site/song-list";
import { Button } from "@/components/ui/button";
import { toPlayableTrack } from "@/lib/site/mappers";
import { useFavourites } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

export default function FavouritesPage() {
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const play = useSitePlayer((s) => s.play);
  const [page, setPage] = useState(1);

  const favourites = useFavourites(page, user?.userId);
  const total = Number(favourites.data?.total ?? 0);
  const items = favourites.data?.items ?? [];

  const handlePlayAll = () => {
    if (items.length === 0) return;
    const queue = items.map((song) => toPlayableTrack(song));
    play(queue[0], queue, 0);
  };

  if (!user) {
    return (
      <div className="blur-panel mx-auto flex max-w-md flex-col items-center gap-3 p-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <Heart className="size-6" />
        </span>
        <div>
          <p className="text-sm font-bold text-ink">Favourites are personal</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-ink3">
            Sign in to save the songs you love — they sync with the mobile app.
          </p>
        </div>
        <Button className="mt-1" onClick={() => openAuth()}>
          Sign in
        </Button>
      </div>
    );
  }

  return (
    <ListPage
      title="Favourites"
      subtitle={
        total > 0
          ? `${total} track${total === 1 ? "" : "s"} · synced with the mobile app`
          : "Saved on this account"
      }
      total={total}
      page={page}
      totalPages={Math.max(1, Math.ceil(total / 10))}
      onPageChange={setPage}
      loading={favourites.isLoading}
      emptyTitle="No favourites yet"
      emptyHint="Tap the heart on any song to save it here."
      hero={{
        icon: <Heart className="size-8 text-white drop-shadow" fill="currentColor" />,
      }}
      action={
        items.length > 0 ? (
          <Button onClick={handlePlayAll}>
            <Play className="size-4 fill-current" /> Play all
          </Button>
        ) : undefined
      }
    >
      {items.length > 0 && (
        <div className="blur-panel p-1.5 sm:p-2">
          <SongList songs={items} />
        </div>
      )}
    </ListPage>
  );
}
