"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  AudioLines,
  Headphones,
  ListMusic,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"

import {
  EntityDeleteDialog,
  EntityEditSheet,
  type EntityFieldDef,
} from "@/components/admin/entity-edit-sheet"
import { PaginationBar } from "@/components/admin/pagination-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TooltipIconButton } from "@/components/ui/tooltip-icon-button"
import { ApiError } from "@/lib/api"
import { useEntityList, useRowStatus } from "@/lib/queries"
import type { Category } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Field definitions shared with the classic table view (page.tsx). */
export const CATEGORY_FIELDS: EntityFieldDef[] = [
  {
    name: "category_name",
    label: "Category name",
    required: true,
    placeholder: "Devotional",
  },
  {
    // Attach contract (backend row_save → admin_attach_songs): picked songs
    // get cat_id = this category on save.
    name: "song_ids",
    label: "Attach songs",
    type: "songs",
    placeholder: "Pick songs to move into this category…",
  },
]

type StatusTab = "" | "1" | "0"

/**
 * "Categories & Genres Directory" — the stitch_ui card-grid view of the
 * categories list (image headers, feed toggles, no KPI stat cards).
 *
 * Owns its own list query: the same `[categories, …]` cache key is shared with
 * the classic view, so switching designs never refetches.
 */
export function CategoriesDirectory({
  autoOpenNew = false,
}: {
  autoOpenNew?: boolean
}) {
  const [status, setStatus] = useState<StatusTab>("")
  const [editing, setEditing] = useState<Category | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [deleting, setDeleting] = useState<Category | null>(null)

  const list = useEntityList<Category>(
    "categories",
    20,
    status === "" ? undefined : { status: Number(status) }
  )
  // Total-only queries that feed the status chips.
  const visibleCount = useEntityList<Category>("categories", 1, { status: 1 })
  const hiddenCount = useEntityList<Category>("categories", 1, { status: 0 })
  const statusMutation = useRowStatus()

  const rows = list.query.data?.rows ?? []
  const total = list.total ?? 0
  const totalPages = list.totalPages
  const start = total === 0 ? 0 : (list.page - 1) * 20 + 1
  const end = Math.min(list.page * 20, total)

  useEffect(() => {
    if (autoOpenNew) {
      setEditing(null)
      setSheetOpen(true)
    }
  }, [autoOpenNew])

  const openCreate = () => {
    setEditing(null)
    setSheetOpen(true)
  }

  const toggleStatus = (row: Category) => {
    const next = (row.status ?? 1) === 1 ? 0 : 1
    statusMutation.mutate(
      { table: "categories", id: row.id, status: next },
      {
        onSuccess: () =>
          toast.success(
            `${row.category_name} is now ${next === 1 ? "visible" : "hidden"}`
          ),
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Update failed"
          ),
      }
    )
  }

  const tabs: {
    value: StatusTab
    label: string
    count: number | undefined
    dot?: string
  }[] = [
    { value: "", label: "All", count: total },
    {
      value: "1",
      label: "Visible",
      count: visibleCount.total,
      dot: "bg-emerald-500",
    },
    {
      value: "0",
      label: "Hidden",
      count: hiddenCount.total,
      dot: "bg-slate-400",
    },
  ]

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="text-[0.65rem] font-semibold tracking-[0.18em] text-primary uppercase">
            Categories
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Categories &amp; Genres Directory
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage {total.toLocaleString()} categories, their tracks and app
            visibility.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={openCreate}>
            <Plus className="size-3.5" />
            New Category
          </Button>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
            placeholder="Search categories by name or keyword…"
            className="h-10 pl-9"
            aria-label="Search categories"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                setStatus(tab.value)
                list.setPage(1)
              }}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
                status === tab.value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.dot && (
                <span className={cn("size-1.5 rounded-full", tab.dot)} />
              )}
              {tab.label}
              {tab.count !== undefined && (
                <span className="tabular-nums">
                  ({tab.count.toLocaleString()})
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Card grid */}
      {list.query.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-card p-12 text-center shadow-sm ring-1 ring-foreground/10">
          <p className="text-sm text-muted-foreground">
            Could not load categories — is the backend running on :8000?
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void list.query.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : list.query.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-card p-12 text-center text-sm text-muted-foreground shadow-sm ring-1 ring-foreground/10">
          {list.search
            ? "Nothing matches this search."
            : "No categories yet — use New Category to create the first one."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((cat) => (
            <CategoryCard
              key={cat.id}
              cat={cat}
              onEdit={() => {
                setEditing(cat)
                setSheetOpen(true)
              }}
              onDelete={() => setDeleting(cat)}
              onToggle={() => toggleStatus(cat)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:flex-row">
        <p className="text-sm text-muted-foreground">
          Showing{" "}
          <span className="font-semibold text-foreground">
            {start}–{end}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-foreground">
            {total.toLocaleString()}
          </span>{" "}
          categories
        </p>
        <PaginationBar
          page={list.page}
          totalPages={totalPages}
          onPageChange={list.setPage}
          disabled={list.query.isPending || list.query.isError}
        />
      </div>

      <EntityEditSheet
        title="Categories"
        table="categories"
        fields={CATEGORY_FIELDS}
        withImage
        withStatus
        editing={editing}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      />

      <EntityDeleteDialog
        row={deleting}
        nameKey="category_name"
        table="categories"
        onDone={() => setDeleting(null)}
      />
    </div>
  )
}

/** One category card: image header, track count, app-feed toggle, footer actions. */
function CategoryCard({
  cat,
  onEdit,
  onDelete,
  onToggle,
}: {
  cat: Category
  onEdit: () => void
  onDelete: () => void
  onToggle: () => void
}) {
  const visible = (cat.status ?? 1) === 1
  const songCount = cat.song_count ?? 0

  return (
    <div className="group flex flex-col overflow-hidden rounded-lg bg-card shadow-sm ring-1 ring-foreground/10 transition-all hover:shadow-md">
      {/* Image header */}
      <div className="relative h-40 overflow-hidden bg-muted">
        {cat.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cat.image}
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 via-primary/5 to-transparent">
            <AudioLines className="size-10 text-primary/50" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

        <span
          className={cn(
            "absolute top-2 right-2 flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.625rem] font-bold uppercase backdrop-blur-sm",
            visible
              ? "bg-emerald-950/80 text-emerald-300"
              : "bg-black/60 text-slate-300"
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              visible ? "bg-emerald-400" : "bg-slate-400"
            )}
          />
          {visible ? "Visible" : "Hidden"}
        </span>

        <div className="absolute right-3 bottom-2.5 left-3 text-white">
          <span className="block text-[0.625rem] font-semibold tracking-wider text-amber-200 uppercase drop-shadow-sm">
            {songCount > 0 ? "Active in app catalog" : "No tracks yet"}
          </span>
          <h2
            className="truncate text-lg leading-tight font-bold drop-shadow-sm"
            title={cat.category_name}
          >
            {cat.category_name}
          </h2>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <AudioLines className="size-4 text-primary" />
            <span className="tabular-nums">{songCount}</span> Tracks
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
            <Headphones className="size-3.5" />#{cat.id}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">App Mobile Feed</span>
          <button
            type="button"
            role="switch"
            aria-checked={visible}
            aria-label={`Toggle app feed for ${cat.category_name}`}
            onClick={onToggle}
            className={cn(
              "relative h-5 w-9 rounded-full transition-colors",
              visible ? "bg-primary" : "bg-muted-foreground/30"
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform",
                visible && "translate-x-4"
              )}
            />
          </button>
        </div>
      </div>

      {/* Footer actions */}
      <div className="flex items-center justify-between border-t border-border/60 bg-muted/50 px-4 py-2">
        <div className="flex items-center gap-1">
          <Link
            href={`/songs?cat=${cat.id}`}
            className="flex h-8 items-center gap-1 rounded-md bg-background px-2.5 text-xs font-medium shadow-sm ring-1 ring-foreground/10 transition-colors hover:text-primary"
            title="Manage track listings"
          >
            <ListMusic className="size-3.5 text-primary" />
            Tracks
          </Link>
          <TooltipIconButton
            label={`Edit ${cat.category_name}`}
            variant="ghost"
            size="icon-sm"
            onClick={onEdit}
            className="text-muted-foreground hover:bg-background hover:text-foreground"
          >
            <Pencil className="size-4" />
          </TooltipIconButton>
        </div>
        <TooltipIconButton
          label={`Delete ${cat.category_name}`}
          variant="ghost"
          size="icon-sm"
          onClick={onDelete}
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </TooltipIconButton>
      </div>
    </div>
  )
}
