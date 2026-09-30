"use client"

import { ArtistsDirectory } from "@/components/admin/artists/artists-directory"
import { EntityCrudPage } from "@/components/admin/entity-crud-page"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useEntityList } from "@/lib/queries"
import type { Artist } from "@/lib/types"
import { useAutoNew } from "@/lib/use-auto-new"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Artists route with a persisted design switch: the stitch card directory is
 * the default view, and the original table stays one click away ("restore
 * easily", `admin:artists:view` in localStorage).
 */
export default function ArtistsPage() {
  const [view, setView] = useViewPref<"directory" | "classic">(
    "admin:artists:view",
    "directory"
  )
  const list = useEntityList<Artist>("artists")
  const autoOpenNew = useAutoNew()

  return (
    <div className="space-y-4">
      <ViewSwitch
        value={view}
        onChange={setView}
        options={[
          { value: "directory", label: "Card directory" },
          { value: "classic", label: "Classic table" },
        ]}
      />
      {view === "directory" ? (
        <ArtistsDirectory autoOpenNew={autoOpenNew} />
      ) : (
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
      )}
    </div>
  )
}
