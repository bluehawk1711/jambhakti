"use client"

import { CategoriesDirectory } from "@/components/admin/categories/categories-directory"
import { EntityCrudPage } from "@/components/admin/entity-crud-page"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useEntityList } from "@/lib/queries"
import type { Category } from "@/lib/types"
import { useAutoNew } from "@/lib/use-auto-new"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Categories route with a persisted design switch: the stitch card directory is
 * the default view, and the original table stays one click away ("restore
 * easily", `admin:categories:view` in localStorage).
 */
export default function CategoriesPage() {
  const [view, setView] = useViewPref<"directory" | "classic">(
    "admin:categories:view",
    "directory"
  )
  const list = useEntityList<Category>("categories")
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
        <CategoriesDirectory autoOpenNew={autoOpenNew} />
      ) : (
        <EntityCrudPage
          title="Categories"
          subtitle="Browse sections shown in the app"
          table="categories"
          rows={list.query.data?.rows}
          isLoading={list.query.isPending}
          isError={list.query.isError}
          onRetry={() => void list.query.refetch()}
          nameKey="category_name"
          fields={[
            {
              name: "category_name",
              label: "Category name",
              required: true,
              placeholder: "Devotional",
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
