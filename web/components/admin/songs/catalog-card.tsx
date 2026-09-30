"use client"

import {
  ArrowRight,
  Headphones,
  Pencil,
  Play,
  Trash2,
  User,
  Volume2,
} from "lucide-react"

import { cn } from "@/lib/utils"
import type { Song } from "@/lib/types"

const fmtLabel = (type: string) => {
  const t = (type || "").toLowerCase()
  if (t.includes("flac")) return "FLAC"
  if (t.includes("wav")) return "WAV"
  if (t === "local") return "MP3 320K"
  return t ? t.toUpperCase() : "MP3 320K"
}

/** One track card in the "Songs & Audio Catalog" grid view. */
export function CatalogCard({
  song,
  active,
  onAudition,
  onEdit,
  onDelete,
  onInspect,
}: {
  song: Song
  active: boolean
  onAudition: () => void
  onEdit: () => void
  onDelete: () => void
  onInspect: () => void
}) {
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-lg bg-card shadow-sm ring-1 ring-foreground/10 transition-all hover:shadow-md">
      {active && (
        <div
          className="absolute top-0 right-0 left-0 z-20 h-1 bg-primary"
          aria-hidden="true"
        />
      )}

      {/* Thumbnail zone */}
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        {song.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={song.thumbnail}
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-4xl text-muted-foreground/40">
            ♪
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

        <span className="absolute top-2 left-2 rounded-md bg-background/90 px-2 py-0.5 text-[0.625rem] font-bold tracking-wider uppercase shadow-sm backdrop-blur-sm">
          {fmtLabel(song.mp3_type)}
        </span>

        <span
          className={cn(
            "absolute top-2 right-2 flex items-center gap-1.5 rounded-md bg-background/90 px-2 py-0.5 text-[0.625rem] font-bold uppercase backdrop-blur-sm",
            song.status === 1 ? "text-emerald-600" : "text-slate-500"
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              song.status === 1 ? "bg-emerald-500" : "bg-slate-400"
            )}
          />
          {song.status === 1 ? "Visible" : "Hidden"}
        </span>

        <span className="absolute right-2 bottom-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[0.65rem] font-medium text-white tabular-nums backdrop-blur-sm">
          {song.mp3_duration || "—"}
        </span>

        <button
          type="button"
          onClick={onAudition}
          aria-label={`Audition ${song.mp3_title}`}
          className={cn(
            "absolute inset-0 m-auto flex size-12 items-center justify-center justify-self-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all",
            active
              ? "opacity-100"
              : "scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100"
          )}
        >
          {active ? (
            <span className="flex size-3 items-end gap-0.5" aria-hidden="true">
              <span className="h-3 w-1 animate-pulse bg-current" />
              <span className="h-2 w-1 animate-pulse bg-current [animation-delay:150ms]" />
              <span className="h-2.5 w-1 animate-pulse bg-current [animation-delay:300ms]" />
            </span>
          ) : (
            <Play className="size-6 fill-current" />
          )}
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-muted px-2 py-0.5 text-[0.6875rem] font-semibold uppercase">
              {song.category_name || "Uncategorised"}
            </span>
            <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
              #{song.id}
            </span>
          </div>
          <h2
            className="line-clamp-2 text-sm font-semibold tracking-tight group-hover:text-primary"
            title={song.mp3_title}
          >
            {song.mp3_title}
          </h2>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <User className="size-4 shrink-0 text-primary" />
            <span className="truncate font-medium text-foreground">
              {song.mp3_artist || "Local file"}
            </span>
          </div>
        </div>

        {/* Status + plays */}
        <div className="flex items-center justify-between text-[0.6875rem] text-muted-foreground">
          <span
            className={cn(
              "flex items-center gap-1.5 font-semibold",
              active && "text-primary"
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                active ? "animate-pulse bg-primary" : "bg-primary/60"
              )}
            />
            {active ? "Auditioning" : "Studio Master"}
          </span>
          <span className="flex items-center gap-1 tabular-nums">
            <Headphones className="size-3.5" />
            {song.total_views.toLocaleString()} plays
          </span>
        </div>
      </div>

      {/* Action toolbar */}
      <div className="flex items-center justify-between border-t border-border/60 bg-muted/50 px-4 py-2">
        <div className="flex items-center gap-0.5 text-muted-foreground">
          <button
            type="button"
            title="Audio audition"
            aria-label="Audio audition"
            onClick={onAudition}
            className="rounded-md p-1.5 transition-colors hover:bg-muted hover:text-foreground"
          >
            <Volume2 className="size-4" />
          </button>
          <button
            type="button"
            title="Edit metadata"
            aria-label="Edit metadata"
            onClick={onEdit}
            className="rounded-md p-1.5 transition-colors hover:bg-muted hover:text-foreground"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            title="Delete track"
            aria-label="Delete track"
            onClick={onDelete}
            className="rounded-md p-1.5 transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={onInspect}
          className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          Inspect
          <ArrowRight className="size-3.5" />
        </button>
      </div>
    </div>
  )
}
