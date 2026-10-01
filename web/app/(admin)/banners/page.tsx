"use client"

import { BannersDirectory } from "@/components/admin/banners/banners-directory"
import { EntityCrudPage } from "@/components/admin/entity-crud-page"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useEntityList } from "@/lib/queries"
import type { Banner } from "@/lib/types"
import { useAutoNew } from "@/lib/use-auto-new"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Banners route with a persisted design switch: the stitch card directory is
 * the default view, and the original table stays one click away ("restore
 * easily", `admin:banners:view` in localStorage).
 */
export default function BannersPage() {
  const [view, setView] = useViewPref<"directory" | "classic">(
    "admin:banners:view",
    "directory"
  )
  const list = useEntityList<Banner>("banners")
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
        <BannersDirectory autoOpenNew={autoOpenNew} />
      ) : (
        <EntityCrudPage
          title="Banners"
          subtitle="Home-screen carousel slides"
          table="banners"
          rows={list.query.data?.rows}
          isLoading={list.query.isPending}
          isError={list.query.isError}
          onRetry={() => void list.query.refetch()}
          nameKey="banner_title"
          fields={[
            {
              name: "banner_title",
              label: "Banner title",
              required: true,
              placeholder: "New Bhajan Pack",
            },
            {
              name: "banner_sort_info",
              label: "Subtitle",
              type: "textarea",
              placeholder: "Short line under the title",
            },
            {
              name: "banner_songs",
              label: "Songs",
              type: "songs",
            },
          ]}
          withStatus
          withImage
          autoOpenNew={autoOpenNew}
          renderMeta={(row) => row.banner_sort_info || "no subtitle"}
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
