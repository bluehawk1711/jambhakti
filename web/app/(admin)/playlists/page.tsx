"use client"

import { EntityCrudPage } from "@/components/admin/entity-crud-page"
import { PlaylistsDirectory } from "@/components/admin/playlists/playlists-directory"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useEntityList } from "@/lib/queries"
import type { Playlist } from "@/lib/types"
import { useAutoNew } from "@/lib/use-auto-new"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Playlists route with a persisted design switch: the stitch card directory is
 * the default view, and the original table stays one click away ("restore
 * easily", `admin:playlists:view` in localStorage).
 */
export default function PlaylistsPage() {
  const [view, setView] = useViewPref<"directory" | "classic">(
    "admin:playlists:view",
    "directory"
  )
  const list = useEntityList<Playlist>("playlists")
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
        <PlaylistsDirectory autoOpenNew={autoOpenNew} />
      ) : (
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
      )}
    </div>
  )
}
