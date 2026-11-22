"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { CloudUpload, History, Trash2 } from "lucide-react"
import { toast } from "sonner"

import {
  EMPTY_SONG_FORM,
  SongForm,
  type SongFormValues,
} from "@/components/admin/songs/song-form"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ApiError } from "@/lib/api"
import { useSongSave } from "@/lib/queries"
import {
  clearSongDraft,
  formatDraftTime,
  loadSongDraft,
  saveSongDraft,
} from "@/lib/song-draft"
import {
  MAX_IMAGE_UPLOAD_BYTES,
  fileSizeError,
} from "@/lib/upload-limits"

/**
 * Dedicated song-upload page with localStorage draft autosave:
 * fields persist (debounced 600ms) while typing, restore automatically on
 * reload, and clear on successful submit or explicit discard.
 * Binary picks (audio/cover) can't survive a reload — the banner says so.
 */
export default function NewSongPage() {
  const router = useRouter()
  const save = useSongSave()

  const [values, setValues] = useState<SongFormValues>(EMPTY_SONG_FORM)
  const [audio, setAudio] = useState<File | null>(null)
  const [thumbnail, setThumbnail] = useState<File | null>(null)
  const [restoredAt, setRestoredAt] = useState<number | null>(null)
  const hydrated = useRef(false)

  // Restore a previous draft once on mount.
  useEffect(() => {
    const stored = loadSongDraft()
    if (stored) {
      setValues((prev) => ({ ...prev, ...stored.draft }))
      setRestoredAt(stored.savedAt)
    }
    hydrated.current = true
  }, [])

  // Debounced autosave of the text fields.
  useEffect(() => {
    if (!hydrated.current) return
    const timer = setTimeout(() => {
      if (!values.mp3_title.trim()) return // nothing meaningful yet
      saveSongDraft(values)
    }, 600)
    return () => clearTimeout(timer)
  }, [values])

  const patch = (p: Partial<SongFormValues>) =>
    setValues((prev) => ({ ...prev, ...p }))

  const discardDraft = () => {
    clearSongDraft()
    setValues(EMPTY_SONG_FORM)
    setAudio(null)
    setThumbnail(null)
    setRestoredAt(null)
    toast.info("Draft discarded")
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!values.mp3_title.trim()) {
      toast.error("Title is required")
      return
    }
    if (!values.cat_id) {
      toast.error("Category is required")
      return
    }
    if (values.mp3_type === "local" && !audio) {
      toast.error("Pick an audio file for server-stored songs")
      return
    }
    // Second size gate (the picker refuses over-sized files too): the
    // deployment answers an oversized upload with a bare 413 after the whole
    // file has travelled over the wire.
    if (values.mp3_type === "local" && audio) {
      const tooLarge = fileSizeError(audio)
      if (tooLarge) {
        toast.error(tooLarge)
        return
      }
    }
    if (thumbnail) {
      const tooLarge = fileSizeError(thumbnail, MAX_IMAGE_UPLOAD_BYTES, "image")
      if (tooLarge) {
        toast.error(tooLarge)
        return
      }
    }
    if (values.mp3_type === "server_url" && !values.mp3_url.trim()) {
      toast.error("Audio URL is required")
      return
    }

    save.mutate(
      {
        fields: {
          mp3_title: values.mp3_title.trim(),
          cat_id: Number(values.cat_id),
          album_id: Number(values.album_id || 0),
          mp3_type: values.mp3_type,
          mp3_url: values.mp3_url,
          mp3_duration: values.mp3_duration,
          mp3_artist: values.mp3_artist,
          mp3_description: values.mp3_description,
          status: Number(values.status),
        },
        audio,
        thumbnail,
      },
      {
        onSuccess: () => {
          clearSongDraft()
          toast.success("Song added to the library")
          router.push("/songs")
        },
        onError: (error) => {
          toast.error(
            error instanceof ApiError ? error.message : "Upload failed"
          )
        },
      }
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="text-[0.65rem] font-semibold tracking-[0.18em] text-primary uppercase">
            Songs catalog
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Add a song</h1>
          <p className="text-sm text-muted-foreground">
            Upload audio or link a hosted file — drafts save automatically.
          </p>
        </div>
        <Button variant="outline" onClick={() => router.push("/songs")}>
          Back to songs
        </Button>
      </div>

      {restoredAt !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4 py-3">
          <p className="flex items-center gap-2 text-sm">
            <History className="size-4 text-primary" />
            Draft restored from {formatDraftTime(restoredAt)} — audio/cover
            picks need re-selecting.
          </p>
          <Button variant="ghost" size="sm" onClick={discardDraft}>
            <Trash2 className="size-4" />
            Discard draft
          </Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>
            Fields are saved to this browser as you type (last 7-day session
            safe).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <SongForm
              value={values}
              onChange={patch}
              audio={audio}
              thumbnail={thumbnail}
              onAudioChange={setAudio}
              onThumbnailChange={setThumbnail}
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/songs")}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={save.isPending}>
                <CloudUpload className="size-4" />
                {save.isPending ? "Uploading…" : "Add song"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
