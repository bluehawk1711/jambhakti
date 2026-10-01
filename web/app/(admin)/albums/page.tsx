"use client"

import { AlbumsDirectory } from "@/components/admin/albums/albums-directory"
import { EntityCrudPage } from "@/components/admin/entity-crud-page"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useEntityList } from "@/lib/queries"
import type { Album } from "@/lib/types"
import { useAutoNew } from "@/lib/use-auto-new"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Albums route with a persisted design switch: the stitch card directory is
 * the default view, and the original table stays one click away ("restore
 * easily", `admin:albums:view` in localStorage).
 */
export default function AlbumsPage() {
  const [view, setView] = useViewPref<"directory" | "classic">(
    "admin:albums:view",
    "directory"
  )
  const list = useEntityList<Album>("albums")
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
        <AlbumsDirectory autoOpenNew={autoOpenNew} />
      ) : (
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
            {
              name: "album_name",
              label: "Album name",
              required: true,
              placeholder: "Vol. 1",
            },
            {
              name: "artist_ids",
              label: "Artists",
              type: "artists",
            },
          ]}
          withStatus
          withImage
          autoOpenNew={autoOpenNew}
          renderMeta={(row) =>
            row.artist_ids ? `artists: ${row.artist_ids}` : "no artists"
          }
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
