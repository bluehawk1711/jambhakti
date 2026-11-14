"use client";

/** Albums directory — shared ListPage + MediaCard grid. */

import { useState } from "react";

import { MediaCard } from "@/components/site/media-card";
import { CardGrid, ListPage } from "@/components/site/list-page";
import { albumToCard } from "@/lib/site/mappers";
import { useAlbums } from "@/lib/site/queries";

export default function AlbumsPage() {
  const [page, setPage] = useState(1);
  const albums = useAlbums(page);

  const total = Number(albums.data?.total ?? 0);
  const items = albums.data?.items ?? [];

  return (
    <ListPage
      title="Albums"
      total={total}
      page={page}
      totalPages={Math.max(1, Math.ceil(total / 10))}
      onPageChange={setPage}
      loading={albums.isLoading}
      error={albums.isError}
      onRetry={() => void albums.refetch()}
      errorTitle="Albums didn't load"
      emptyTitle="No albums yet"
      emptyHint="New album collections appear here as they're published."
    >
      <CardGrid>
        {items.map((album) => (
          <MediaCard
            key={album.aid}
            card={albumToCard(album)}
            href={`/album/${album.aid}`}
            fluid
          />
        ))}
      </CardGrid>
    </ListPage>
  );
}
