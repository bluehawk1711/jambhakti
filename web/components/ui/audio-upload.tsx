"use client"

import { useId, useState, type DragEvent } from "react"
import { AudioLines, Check, Music, Upload, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { MAX_AUDIO_UPLOAD_BYTES, fileSizeError } from "@/lib/upload-limits"
import { cn } from "@/lib/utils"

interface AudioUploadProps {
  /** Selected file (controlled). */
  file: File | null
  onFileChange: (file: File | null) => void
  /** Stored file name in edit mode — shown until a new pick replaces it. */
  currentFile?: string
  /** Extensions the picker and dropzone accept. */
  accept?: string
  /** Formats line under the dropzone prompt. */
  hint?: string
  /** Largest file this picker accepts. Over-sized files are refused here. */
  maxBytes?: number
  className?: string
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/**
 * Drag & drop audio picker: dashed dropzone with a Browse button, and a file
 * row (name, size, status, remove) once a track is selected — the audio
 * counterpart of the image dropzone.
 *
 * The size limit is enforced here, at pick time: the deployment rejects an
 * oversized upload with a bare 413 after the whole file has travelled over the
 * wire, so the admin is told before that happens.
 */
export function AudioUpload({
  file,
  onFileChange,
  currentFile,
  accept = ".mp3,.wav,.ogg,.m4a,.aac,.flac",
  hint = "MP3, WAV, OGG, M4A, AAC or FLAC.",
  maxBytes = MAX_AUDIO_UPLOAD_BYTES,
  className,
}: AudioUploadProps) {
  const inputId = useId()
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const extensions = accept
    .split(",")
    .map((ext) => ext.trim().toLowerCase().replace(/^\./, ""))

  const handlePick = (picked: File | undefined) => {
    if (!picked) return
    const ext = picked.name.split(".").pop()?.toLowerCase() ?? ""
    if (extensions.length > 0 && !extensions.includes(ext)) {
      setError(
        `Unsupported format — use ${extensions.join(", ").toUpperCase()}`
      )
      return
    }
    const tooLarge = fileSizeError(picked, maxBytes, "audio file")
    if (tooLarge) {
      setError(tooLarge)
      return
    }
    setError(null)
    onFileChange(picked)
  }

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    handlePick(e.dataTransfer.files?.[0])
  }

  return (
    <div className={cn("space-y-2", className)}>
      <input
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          handlePick(e.target.files?.[0])
          e.target.value = ""
        }}
      />

      {!file ? (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragActive(true)
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-8 text-center transition-all duration-200",
              dragActive
                ? "scale-[1.01] border-primary bg-primary/5"
                : "border-border hover:border-muted-foreground/40"
            )}
          >
            <div className="flex size-12 items-center justify-center rounded-full border border-dashed border-muted-foreground/40 bg-background">
              <AudioLines
                className={cn(
                  "size-5",
                  dragActive ? "text-primary" : "text-muted-foreground"
                )}
              />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {dragActive
                  ? "Drop it here"
                  : "Choose a file or drag & drop it here"}
              </p>
              <p className="text-xs text-muted-foreground">
                {hint} Up to {formatSize(maxBytes)}.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => document.getElementById(inputId)?.click()}
            >
              <Upload className="size-3.5" />
              Browse file
            </Button>
          </div>

          {currentFile ? (
            <p className="text-xs text-muted-foreground">
              Current file: {currentFile} — pick a new one to replace it.
            </p>
          ) : null}
        </>
      ) : (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Music className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" title={file.name}>
              {file.name}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="tabular-nums">{formatSize(file.size)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <Check className="size-3.5" />
                Ready to upload
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label={`Remove ${file.name}`}
            title="Remove file"
            onClick={() => {
              setError(null)
              onFileChange(null)
            }}
            className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
