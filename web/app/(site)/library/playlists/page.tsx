"use client";

/** Playlists directory — shared ListPage + MediaCard grid. */

import { useState } from "react";

import { MediaCard } from "@/components/site/media-card";
import { CardGrid, ListPage } from "@/components/site/list-page";
import { playlistToCard } from "@/lib/site/mappers";
import { usePlaylists } from "@/lib/site/queries";

export default function PlaylistsPage() {
  const [page, setPage] = useState(1);
  const playlists = usePlaylists(page);

  const total = Number(playlists.data?.total ?? 0);
  const items = playlists.data?.items ?? [];

  return (
    <ListPage
      title="All Playlists"
      total={total}
      page={page}
      totalPages={Math.max(1, Math.ceil(total / 10))}
      onPageChange={setPage}
      loading={playlists.isLoading}
      emptyTitle="No playlists yet"
      emptyHint="Playlists created in the admin panel appear here."
    >
      <CardGrid>
        {items.map((playlist) => (
          <MediaCard
            key={playlist.pid}
            card={playlistToCard(playlist)}
            href={`/playlist/${playlist.pid}`}
          />
        ))}
      </CardGrid>
    </ListPage>
  );
}
