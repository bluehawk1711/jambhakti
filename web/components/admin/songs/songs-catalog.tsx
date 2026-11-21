"use client"

import { useDeferredValue, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Info,
  Plus,
  Search,
  X,
} from "lucide-react"
import { toast } from "sonner"

import { CatalogCard } from "@/components/admin/songs/catalog-card"
import { ConfirmDialog } from "@/components/admin/confirm-dialog"
import { EditSongSheet } from "@/components/admin/songs/edit-song-sheet"
import { PaginationBar } from "@/components/admin/pagination-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import Combobox from "@/components/ui/smoothui/combobox"
import { ApiError } from "@/lib/api"
import { useAdminPlayer, toPlayerSong } from "@/lib/store/adminPlayer"
import {
  useFormOptions,
  useSongAudio,
  useSongDelete,
  useSongs,
} from "@/lib/queries"
import type { Song } from "@/lib/types"
import { useResetPageOnFilterChange, useUrlPage } from "@/lib/use-url-page"

type StatusTab = "" | "1" | "0"

/**
 * "Songs & Audio Catalog" — the stitch_ui card-grid view of the songs list.
 */
export function SongsCatalogPage() {
  const [search, setSearch] = useState("")
  const [catId, setCatId] = useState("")
  const [albumId, setAlbumId] = useState("")
  const [status, setStatus] = useState<StatusTab>("")
  const [page, setPage] = useUrlPage()
  const [editing, setEditing] = useState<Song | null>(null)
  const [deleting, setDeleting] = useState<Song | null>(null)

  const deferredSearch = useDeferredValue(search)
  const options = useFormOptions()
  const setSong = useAdminPlayer((s) => s.setSong)
  const playerSong = useAdminPlayer((s) => s.song)
  const songAudio = useSongAudio()

  /**
   * Audition a track.
   *
   * The playable URL is fetched on demand (local files are streamed through a
   * signed, expiring link), and a row that cannot be played says why instead
   * of opening a player that only pretends to play.
   */
  const audition = (song: Song) => {
    if (song.status !== 1) {
      toast.info("Not published yet", {
        description: "Publish this song before auditioning it.",
      })
      return
    }
    if (!song.audio_ok) {
      toast.error(song.audio_note || "This song has no playable audio file")
      return
    }

    songAudio.mutate(song.id, {
      onSuccess: (data) => {
        setSong(toPlayerSong(song, data.url))
        toast.info("Auditioning", { description: song.mp3_title })
      },
      onError: (error) => {
        toast.error(
          error instanceof ApiError
            ? error.message
            : "Could not open this audio file",
        )
      },
    })
  }

  // Deep links: /songs?search=… (from the global search modal),
  // /songs?cat=… (from the category cards' "Tracks" button) and
  // /songs?album=… (from the album cards' "Tracks" button).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const initial = params.get("search")
    if (initial) setSearch(initial)
    const cat = params.get("cat")
    if (cat) setCatId(cat)
    const album = params.get("album")
    if (album) setAlbumId(album)
  }, [])

  useResetPageOnFilterChange(setPage, [deferredSearch, catId, albumId, status])

  const query = useMemo(
    () => ({
      page,
      per_page: 12,
      search: deferredSearch.trim(),
      cat_id: catId ? Number(catId) : undefined,
      album_id: albumId ? Number(albumId) : undefined,
      status: status === "" ? undefined : Number(status),
    }),
    [page, deferredSearch, catId, albumId, status]
  )

  const songs = useSongs(query)
  const remove = useSongDelete()
  // Lightweight total-only queries that feed the status-tab counts.
  const allCount = useSongs({ page: 1, per_page: 1 })
  const visibleCount = useSongs({ page: 1, per_page: 1, status: 1 })
  const hiddenCount = useSongs({ page: 1, per_page: 1, status: 0 })

  const categoryOptions = useMemo(
    () =>
      (options.data?.categories ?? []).map((c) => ({
        label: c.name,
        value: String(c.id),
      })),
    [options.data]
  )

  // Resolved name for the album filter chip (deep link only carries the id).
  const albumName = useMemo(
    () =>
      albumId
        ? (options.data?.albums.find((a) => String(a.id) === albumId)?.name ??
          `#${albumId}`)
        : "",
    [albumId, options.data]
  )

  const rows = songs.data?.rows ?? []
  const total = songs.data?.total ?? 0
  const totalPages = songs.data?.total_pages ?? 1
  const start = total === 0 ? 0 : (page - 1) * 12 + 1
  const end = Math.min(page * 12, total)

  const handleDelete = () => {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.success("Song deleted")
        setDeleting(null)
      },
      onError: (error) =>
        toast.error(
          error instanceof ApiError ? error.message : "Delete failed"
        ),
    })
  }

  const tabs: {
    value: StatusTab
    label: string
    count: number | undefined
    dot?: string
  }[] = [
    { value: "", label: "All", count: allCount.data?.total },
    {
      value: "1",
      label: "Visible",
      count: visibleCount.data?.total,
      dot: "bg-emerald-500",
    },
    {
      value: "0",
      label: "Hidden",
      count: hiddenCount.data?.total,
      dot: "bg-slate-400",
    },
  ]

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="text-[0.65rem] font-semibold tracking-[0.18em] text-primary uppercase">
            Songs catalog
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Songs &amp; Audio Catalog
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage {allCount.data?.total.toLocaleString() ?? "—"} tracks,
            thumbnails, audio files and visibility.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button render={<Link href="/songs/new" />}>
            <Plus className="size-3.5" />
            New Song
          </Button>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col gap-4 rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search devotional hymns, artists, reciters…"
              className="h-10 pl-9"
              aria-label="Search songs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Combobox
              aria-label="Filter by category"
              placeholder="All Categories"
              searchPlaceholder="Search categories…"
              emptyText="No categories"
              value={catId}
              onValueChange={setCatId}
              options={[
                { label: "All Categories", value: "" },
                ...categoryOptions,
              ]}
              className="h-10 sm:w-56"
            />
            {albumId && (
              <button
                type="button"
                onClick={() => setAlbumId("")}
                title="Clear album filter"
                className="flex h-10 items-center gap-1.5 rounded-lg bg-primary/10 px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
              >
                Album: {albumName}
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatus(tab.value)}
                className={`flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                  status === tab.value
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.dot && (
                  <span className={`size-1.5 rounded-full ${tab.dot}`} />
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
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Info className="size-4" />
            Active catalog scope: public mobile application &amp; web streams
          </span>
        </div>
      </div>

      {/* Card grid */}
      {songs.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-card p-12 text-center shadow-sm ring-1 ring-foreground/10">
          <p className="text-sm text-muted-foreground">
            Could not load songs — is the backend running on :8000?
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void songs.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : songs.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-card p-12 text-center text-sm text-muted-foreground shadow-sm ring-1 ring-foreground/10">
          No songs match these filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((song) => (
            <CatalogCard
              key={song.id}
              song={song}
              active={playerSong?.id === song.id}
              onAudition={() => audition(song)}
              onEdit={() => setEditing(song)}
              onDelete={() => setDeleting(song)}
              onInspect={() => setEditing(song)}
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
          tracks
        </p>
        <PaginationBar
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          disabled={songs.isPending || songs.isError}
        />
      </div>

      <EditSongSheet
        song={editing}
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete song?"
        description={`“${deleting?.mp3_title ?? ""}” will be removed permanently.`}
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </div>
  )
}
