"use client";

import { EntityCrudPage } from "@/components/admin/entity-crud-page";
import { useEntityList } from "@/lib/queries";
import type { Album } from "@/lib/types";
import { useAutoNew } from "@/lib/use-auto-new";

export default function AlbumsPage() {
  const list = useEntityList<Album>("albums");
  const autoOpenNew = useAutoNew();

  return (
    <EntityCrudPage
      title="Albums"
      subtitle="Collections of songs"
      table="albums"
      rows={list.query.data?.rows}
      isLoading={list.query.isPending}
      isError={list.query.isError}
      onRetry={() => void list.query.refetch()}
      nameKey="album_name"
      fields={[
        { name: "album_name", label: "Album name", required: true, placeholder: "Vol. 1" },
        {
          name: "artist_ids",
          label: "Artists",
          type: "artists",
        },
      ]}
      withStatus
      withImage
      autoOpenNew={autoOpenNew}
      renderMeta={(row) => (row.artist_ids ? `artists: ${row.artist_ids}` : "no artists")}
      page={list.page}
      totalPages={list.totalPages}
      total={list.total}
      onPageChange={list.setPage}
      search={list.search}
      onSearchChange={list.setSearch}
    />
  );
}
