"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Download,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Volume2,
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
import { downloadCsv } from "@/lib/csv"
import { useEntityList } from "@/lib/queries"
import type { Artist } from "@/lib/types"
import { cn, formatCompact } from "@/lib/utils"

/** Field definitions shared with the classic table view (page.tsx). */
export const ARTIST_FIELDS: EntityFieldDef[] = [
  {
    name: "artist_name",
    label: "Artist name",
    required: true,
    placeholder: "Sundar Bishnoi",
  },
  {
    // Attach contract (backend row_save → admin_attach_songs): picked songs
    // get this artist's name appended to mp3_artist on save.
    name: "song_ids",
    label: "Attach songs",
    type: "songs",
    placeholder: "Pick songs to credit this artist on…",
  },
]

/**
 * "Artists & Gurus Directory" — the stitch_ui card view of the artists list
 * (avatar cards with repertoire/audience metrics, no KPI stat cards).
 *
 * Owns its own list query: the same `[artists, …]` cache key is shared with
 * the classic view, so switching designs never refetches.
 */
export function ArtistsDirectory({
  autoOpenNew = false,
}: {
  autoOpenNew?: boolean
}) {
  const [editing, setEditing] = useState<Artist | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [deleting, setDeleting] = useState<Artist | null>(null)

  const list = useEntityList<Artist>("artists")

  const rows = list.query.data?.rows ?? []
  const total = list.total ?? 0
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

  const exportCsv = () => {
    const count = downloadCsv("artists-directory.csv", [
      ["ID", "Artist", "Tracks", "Audience plays", "Albums", "Latest track"],
      ...rows.map((artist) => [
        artist.id,
        artist.artist_name,
        artist.song_count ?? 0,
        artist.play_count ?? 0,
        artist.album_names ?? "",
        artist.latest_track ?? "",
      ]),
    ])
    toast.success(`Exported ${count} rows`, {
      description: "CSV covers the artists on the current page.",
    })
  }

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="text-[0.65rem] font-semibold tracking-[0.18em] text-primary uppercase">
            Artists &amp; Gurus
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Artists &amp; Gurus Directory
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage {total.toLocaleString()} artists, their albums and tracks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="size-3.5" />
            Export CSV
          </Button>
          <Button onClick={openCreate}>
            <Plus className="size-3.5" />
            Add New Artist
          </Button>
        </div>
      </div>

      {/* Search strip */}
      <div className="flex flex-col gap-3 rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
            placeholder="Search artist by name, tradition or language…"
            className="h-10 pl-9"
            aria-label="Search artists"
          />
        </div>
        <span className="text-xs text-muted-foreground">
          Showing tracks and plays from the mobile app
        </span>
      </div>

      {/* Card grid */}
      {list.query.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-card p-12 text-center shadow-sm ring-1 ring-foreground/10">
          <p className="text-sm text-muted-foreground">
            Could not load artists — is the backend running on :8000?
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
            <div key={i} className="h-64 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-card p-12 text-center text-sm text-muted-foreground shadow-sm ring-1 ring-foreground/10">
          {list.search
            ? "Nothing matches this search."
            : "No artists yet — use Add New Artist to create the first one."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((artist) => (
            <ArtistCard
              key={artist.id}
              artist={artist}
              onEdit={() => {
                setEditing(artist)
                setSheetOpen(true)
              }}
              onDelete={() => setDeleting(artist)}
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
          artists
        </p>
        <PaginationBar
          page={list.page}
          totalPages={list.totalPages}
          onPageChange={list.setPage}
          disabled={list.query.isPending || list.query.isError}
        />
      </div>

      <EntityEditSheet
        title="Artists"
        table="artists"
        fields={ARTIST_FIELDS}
        withImage
        editing={editing}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      />

      <EntityDeleteDialog
        row={deleting}
        nameKey="artist_name"
        table="artists"
        onDone={() => setDeleting(null)}
      />
    </div>
  )
}

/** One artist card: avatar, albums kicker, repertoire/audience metrics, actions. */
function ArtistCard({
  artist,
  onEdit,
  onDelete,
}: {
  artist: Artist
  onEdit: () => void
  onDelete: () => void
}) {
  const songCount = artist.song_count ?? 0
  const playCount = artist.play_count ?? 0
  const albums = (artist.album_names ?? "")
    .split("|")
    .map((name) => name.trim())
    .filter(Boolean)
  const latest = artist.latest_track ?? ""

  return (
    <div className="group flex flex-col justify-between rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 transition-all hover:shadow-md">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="relative shrink-0">
            {artist.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={artist.image}
                alt=""
                className="size-16 rounded-full bg-muted object-cover shadow-sm ring-2 ring-primary/30"
              />
            ) : (
              <div className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary ring-2 ring-primary/30">
                {artist.artist_name.trim().charAt(0).toUpperCase() || "?"}
              </div>
            )}
          </div>
          <span
            className={cn(
              "rounded-md px-2 py-0.5 text-[0.625rem] font-bold uppercase",
              playCount > 0
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
            )}
          >
            {playCount > 0
              ? `${formatCompact(playCount)} plays`
              : "No plays yet"}
          </span>
        </div>

        <div>
          <h2
            className="truncate text-base font-semibold tracking-tight transition-colors group-hover:text-primary"
            title={artist.artist_name}
          >
            {artist.artist_name}
          </h2>
          <p
            className="mt-0.5 truncate text-[0.65rem] font-semibold tracking-wider text-primary uppercase"
            title={albums.join(" · ")}
          >
            {albums.length > 0 ? albums.join(" · ") : "No albums linked"}
          </p>
        </div>

        {/* Metric bar */}
        <div className="grid grid-cols-2 gap-2 rounded-md bg-muted p-2 text-center">
          <div>
            <span className="block text-[0.625rem] font-semibold text-muted-foreground uppercase">
              Repertoire
            </span>
            <span className="text-sm font-semibold tabular-nums">
              {songCount} {songCount === 1 ? "Track" : "Tracks"}
            </span>
          </div>
          <div>
            <span className="block text-[0.625rem] font-semibold text-muted-foreground uppercase">
              Audience Plays
            </span>
            <span className="text-sm font-semibold text-primary tabular-nums">
              {formatCompact(playCount)}
            </span>
          </div>
        </div>

        {/* Latest release strip */}
        <Link
          href={
            latest ? `/songs?search=${encodeURIComponent(latest)}` : "/songs"
          }
          className="flex items-center justify-between gap-2 rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          title={
            latest
              ? "Open this track in the songs catalog"
              : "Open the songs catalog"
          }
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <Volume2 className="size-4 shrink-0 text-primary" />
            <span className="truncate">{latest || "No tracks yet"}</span>
          </span>
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Play className="size-3 fill-current" />
          </span>
        </Link>
      </div>

      {/* Footer actions */}
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
        <button
          type="button"
          onClick={onEdit}
          className="flex h-8 items-center gap-1.5 rounded-md bg-muted px-2.5 text-xs font-medium transition-colors hover:bg-background"
        >
          <Pencil className="size-3.5" />
          Edit Profile
        </button>
        <TooltipIconButton
          label={`Delete ${artist.artist_name}`}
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
