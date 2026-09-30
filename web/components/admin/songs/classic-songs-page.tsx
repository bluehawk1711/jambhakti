"use client"

import { useDeferredValue, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/admin/confirm-dialog"
import { PaginationBar } from "@/components/admin/pagination-bar"
import { EditSongSheet } from "@/components/admin/songs/edit-song-sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Combobox from "@/components/ui/smoothui/combobox"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ApiError } from "@/lib/api"
import { useFormOptions, useSongDelete, useSongs } from "@/lib/queries"
import type { Song } from "@/lib/types"
import { useResetPageOnFilterChange, useUrlPage } from "@/lib/use-url-page"

/**
 * The original table-based Songs page — kept as the restore path for the card
 * catalog redesign (page.tsx toggles between the two views).
 */
export function ClassicSongsPage() {
  const [search, setSearch] = useState("")
  const [catId, setCatId] = useState("")
  const [status, setStatus] = useState<"" | "1" | "0">("")
  const [page, setPage] = useUrlPage()
  const [editing, setEditing] = useState<Song | null>(null)
  const [deleting, setDeleting] = useState<Song | null>(null)

  const deferredSearch = useDeferredValue(search)
  const options = useFormOptions()

  // Deep links: /songs?search=… (from the global search modal)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const initial = params.get("search")
    if (initial) setSearch(initial)
  }, [])

  useResetPageOnFilterChange(setPage, [deferredSearch, catId, status])

  const query = useMemo(
    () => ({
      page,
      per_page: 12,
      search: deferredSearch.trim(),
      cat_id: catId ? Number(catId) : undefined,
      status: status === "" ? undefined : Number(status),
    }),
    [page, deferredSearch, catId, status]
  )

  const songs = useSongs(query)
  const remove = useSongDelete()

  const categoryOptions = useMemo(
    () =>
      (options.data?.categories ?? []).map((c) => ({
        label: c.name,
        value: String(c.id),
      })),
    [options.data]
  )

  const rows = songs.data?.rows ?? []
  const totalPages = songs.data?.total_pages ?? 1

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Songs</h1>
          <p className="text-sm text-muted-foreground">
            {songs.data
              ? `${songs.data.total.toLocaleString()} tracks`
              : songs.isError
                ? "Could not load songs"
                : "Loading…"}
          </p>
        </div>
        <Button render={<Link href="/songs/new" />}>
          <Plus className="size-4" />
          New song
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title, artist, category…"
          className="h-10 w-full max-w-xs"
          aria-label="Search songs"
        />
        <Combobox
          aria-label="Filter by category"
          placeholder="All categories"
          searchPlaceholder="Search categories…"
          emptyText="No categories"
          value={catId}
          onValueChange={setCatId}
          options={[{ label: "All categories", value: "" }, ...categoryOptions]}
          className="h-10 sm:w-56"
        />
        <div className="flex w-fit items-center gap-1 rounded-lg border border-border p-1">
          {(
            [
              ["", "All"],
              ["1", "Visible"],
              ["0", "Hidden"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => setStatus(value)}
              className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                status === value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-border">
        {songs.isError ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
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
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No songs match these filters.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Song</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead className="hidden lg:table-cell">Plays</TableHead>
                <TableHead>State</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((song) => (
                <TableRow key={song.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {song.thumbnail_thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={song.thumbnail_thumb}
                          alt=""
                          className="size-10 rounded-md object-cover"
                        />
                      ) : (
                        <div className="flex size-10 items-center justify-center rounded-md bg-primary/10 text-xs text-primary">
                          ♪
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="line-clamp-1 font-medium">
                          {song.mp3_title}
                        </div>
                        <div className="line-clamp-1 text-xs text-muted-foreground">
                          {song.mp3_artist || song.mp3_type === "local"
                            ? `${song.mp3_artist || "Local file"} · ${song.mp3_duration || "—"}`
                            : song.mp3_duration || "—"}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Badge variant="secondary">
                      {song.category_name || "—"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden tabular-nums lg:table-cell">
                    {song.total_views.toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={song.status === 1 ? "secondary" : "destructive"}
                    >
                      {song.status === 1 ? "Visible" : "Hidden"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit song"
                        onClick={() => setEditing(song)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete song"
                        className="text-destructive"
                        onClick={() => setDeleting(song)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Pagination */}
      <PaginationBar
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        disabled={songs.isPending || songs.isError}
      />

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
