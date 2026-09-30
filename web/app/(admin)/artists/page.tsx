"use client";

import { EntityCrudPage } from "@/components/admin/entity-crud-page";
import { useEntityList } from "@/lib/queries";
import type { Artist } from "@/lib/types";
import { useAutoNew } from "@/lib/use-auto-new";

export default function ArtistsPage() {
  const list = useEntityList<Artist>("artists");
  const autoOpenNew = useAutoNew();

  return (
    <EntityCrudPage
      title="Artists"
      subtitle="Voices in the library"
      table="artists"
      rows={list.query.data?.rows}
      isLoading={list.query.isPending}
      isError={list.query.isError}
      onRetry={() => void list.query.refetch()}
      nameKey="artist_name"
      fields={[
        {
          name: "artist_name",
          label: "Artist name",
          required: true,
          placeholder: "Sundar Bishnoi",
        },
      ]}
      withImage
      autoOpenNew={autoOpenNew}
      page={list.page}
      totalPages={list.totalPages}
      total={list.total}
      onPageChange={list.setPage}
      search={list.search}
      onSearchChange={list.setSearch}
    />
  );
}
