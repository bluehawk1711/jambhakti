"use client";

/** Artists directory — shared ListPage + MediaCard grid. */

import { useState } from "react";

import { MediaCard } from "@/components/site/media-card";
import { CardGrid, ListPage } from "@/components/site/list-page";
import { artistToCard } from "@/lib/site/mappers";
import { useArtists } from "@/lib/site/queries";

export default function ArtistsPage() {
  const [page, setPage] = useState(1);
  const artists = useArtists(page);

  const total = Number(artists.data?.total ?? 0);
  const items = artists.data?.items ?? [];

  return (
    <ListPage
      title="Artists"
      total={total}
      page={page}
      totalPages={Math.max(1, Math.ceil(total / 10))}
      onPageChange={setPage}
      loading={artists.isLoading}
      error={artists.isError}
      onRetry={() => void artists.refetch()}
      errorTitle="Artists didn't load"
      emptyTitle="No artists yet"
      emptyHint="Artists appear here as the catalogue grows."
    >
      <CardGrid>
        {items.map((artist) => (
          <MediaCard
            key={artist.id}
            card={artistToCard(artist)}
            href={`/artist/${artist.id}`}
            fluid
          />
        ))}
      </CardGrid>
    </ListPage>
  );
}
