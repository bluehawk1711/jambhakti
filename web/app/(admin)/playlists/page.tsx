"use client";

import { EntityCrudPage } from "@/components/admin/entity-crud-page";
import { useEntityList } from "@/lib/queries";
import type { Playlist } from "@/lib/types";
import { useAutoNew } from "@/lib/use-auto-new";

export default function PlaylistsPage() {
  const list = useEntityList<Playlist>("playlists");
  const autoOpenNew = useAutoNew();

  return (
    <EntityCrudPage
      title="Playlists"
      subtitle="Curated song collections"
      table="playlists"
      rows={list.query.data?.rows}
      isLoading={list.query.isPending}
      isError={list.query.isError}
      onRetry={() => void list.query.refetch()}
      nameKey="playlist_name"
      fields={[
        {
          name: "playlist_name",
          label: "Playlist name",
          required: true,
          placeholder: "Morning Bhajans",
        },
        {
          name: "playlist_songs",
          label: "Songs",
          type: "songs",
        },
      ]}
      withStatus
      withImage
      autoOpenNew={autoOpenNew}
      renderMeta={(row) => `${row.song_count} songs`}
      page={list.page}
      totalPages={list.totalPages}
      total={list.total}
      onPageChange={list.setPage}
      search={list.search}
      onSearchChange={list.setSearch}
    />
  );
}
