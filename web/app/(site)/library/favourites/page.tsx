"use client";

/**
 * Favourites — auth-gated list: guests see a sign-in prompt (same modal as
 * playback), signed-in users get their favourite songs.
 */

import { Heart } from "lucide-react";
import { useState } from "react";

import { ListPage } from "@/components/site/list-page";
import { SongList } from "@/components/site/song-list";
import { Button } from "@/components/ui/button";
import { useFavourites } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

export default function FavouritesPage() {
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const [page, setPage] = useState(1);

  const favourites = useFavourites(page, user?.userId);
  const total = Number(favourites.data?.total ?? 0);
  const items = favourites.data?.items ?? [];

  if (!user) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-xl border border-dashed border-border/70 p-10 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Heart className="size-6" />
        </span>
        <h1 className="text-xl font-bold tracking-tight">Favourites are personal</h1>
        <p className="text-sm text-muted-foreground">
          Sign in to save the songs you love — they sync with the mobile app.
        </p>
        <Button className="mx-auto" onClick={() => openAuth()}>
          Sign in
        </Button>
      </div>
    );
  }

  return (
    <ListPage
      title="Favourites"
      total={total}
      page={page}
      totalPages={Math.max(1, Math.ceil(total / 10))}
      onPageChange={setPage}
      loading={favourites.isLoading}
      emptyTitle="No favourites yet"
      emptyHint="Tap the heart on any song to save it here."
    >
      <SongList songs={items} />
    </ListPage>
  );
}
