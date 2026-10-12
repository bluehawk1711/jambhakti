"use client"

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react"
import { Check, ImageUp, RotateCw, Upload, ZoomIn, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

interface ImageUploadProps {
  /** Newly picked (and cropped) file (controlled). */
  file: File | null
  onChange: (file: File | null) => void
  /** Existing stored image, shown as the preview until a new file replaces it. */
  existingUrl?: string
  /** Picker filter — default matches the backend (png/jpg/jpeg). */
  accept?: string
  /** Small helper line under the control. */
  hint?: string
  /** Extra classes on the control. */
  className?: string
}

const FRAME_SIZE = 208
const OUTPUT_SIZE = 512
const ENTRANCE_ANIMATION = "animate-in fade-in zoom-in-95 duration-300"

type Stage = "idle" | "editing" | "done"

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

function isValidImage(file: File): boolean {
  return /^image\/(png|jpe?g)$/i.test(file.type)
}

/** Canvas data URL → File the multipart uploaders expect. */
function dataUrlToFile(dataUrl: string, name: string): File {
  const [head, body] = dataUrl.split(",")
  const mime = head.match(/data:(.*?);/)?.[1] ?? "image/png"
  const binary = atob(body)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new File([bytes], name, { type: mime })
}

/**
 * Image upload with a drag & drop dropzone and a crop editor: zoom, pan and
 * rotate before the file is handed to the form (square output, PNG).
 */
export function ImageUpload({
  file,
  onChange,
  existingUrl,
  accept = ".png,.jpg,.jpeg",
  hint,
  className,
}: ImageUploadProps) {
  const inputId = useId()
  const [stage, setStage] = useState<Stage>("idle")
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [resultUrl, setResultUrl] = useState<string | null>(null)
  const [sourceName, setSourceName] = useState("image.png")
  const [zoom, setZoom] = useState<number[]>([1])
  const [rotation, setRotation] = useState(0)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 })
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dragState = useRef<{
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const resetEditor = () => {
    setZoom([1])
    setRotation(0)
    setOffset({ x: 0, y: 0 })
  }

  const loadFile = useCallback((picked: File | undefined) => {
    if (!picked) return
    if (!isValidImage(picked)) {
      setError("Only PNG or JPG images are allowed")
      return
    }
    setError(null)
    const url = URL.createObjectURL(picked)
    loadImage(url)
      .then((img) => {
        setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight })
        setSourceName(picked.name.replace(/\.[^.]+$/, "") + ".png")
        setImageUrl(url)
        setResultUrl(null)
        resetEditor()
        setStage("editing")
      })
      .catch(() => setError("Could not read that image"))
  }, [])

  // A picked `file` (e.g. restored from a form draft) shows as "done".
  useEffect(() => {
    if (file && stage === "idle") setStage("done")
    if (!file && stage === "done") setStage("idle")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file])

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    if (stage !== "idle") return
    loadFile(e.dataTransfer.files?.[0])
  }

  const handlePick = (picked: File | undefined) => {
    loadFile(picked)
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragState.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    }
    setIsDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return
    setOffset({
      x: dragState.current.originX + (e.clientX - dragState.current.startX),
      y: dragState.current.originY + (e.clientY - dragState.current.startY),
    })
  }

  const onPointerUp = () => {
    dragState.current = null
    setIsDragging(false)
  }

  const displayScale = useMemo(() => {
    const { width, height } = naturalSize
    if (!width || !height) return 1
    return FRAME_SIZE / Math.min(width, height)
  }, [naturalSize])

  const displaySize = useMemo(
    () => ({
      width: naturalSize.width * displayScale * zoom[0],
      height: naturalSize.height * displayScale * zoom[0],
    }),
    [naturalSize, displayScale, zoom]
  )

  const confirmCrop = () => {
    if (!imageUrl) return
    loadImage(imageUrl).then((img) => {
      const canvas = document.createElement("canvas")
      canvas.width = OUTPUT_SIZE
      canvas.height = OUTPUT_SIZE
      const ctx = canvas.getContext("2d")
      if (!ctx) return

      const outputScale = OUTPUT_SIZE / FRAME_SIZE
      ctx.save()
      ctx.translate(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2)
      ctx.rotate((rotation * Math.PI) / 180)
      ctx.translate(offset.x * outputScale, offset.y * outputScale)
      const scale = displayScale * zoom[0] * outputScale
      ctx.scale(scale, scale)
      ctx.drawImage(img, -naturalSize.width / 2, -naturalSize.height / 2)
      ctx.restore()

      const dataUrl = canvas.toDataURL("image/png")
      setResultUrl(dataUrl)
      onChange(dataUrlToFile(dataUrl, sourceName))
      setStage("done")
    })
  }

  const startOver = () => {
    setStage("idle")
    setImageUrl(null)
    setResultUrl(null)
    setError(null)
    resetEditor()
    onChange(null)
  }

  const preview = existingUrl ?? null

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

      {stage === "idle" && (
        <div className="space-y-2">
          <label
            htmlFor={inputId}
            onDragOver={(e) => {
              e.preventDefault()
              setDragActive(true)
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={cn(
              "flex w-fit cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-5 text-center transition-all duration-200",
              dragActive
                ? "scale-[1.02] border-primary bg-primary/5"
                : "border-border hover:border-muted-foreground/40"
            )}
            style={{ width: FRAME_SIZE, height: FRAME_SIZE }}
          >
            <div className="flex size-10 items-center justify-center rounded-full border border-dashed border-muted-foreground/40 bg-background">
              <ImageUp className="size-4 text-muted-foreground" />
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              {dragActive ? "Drop it here" : "Drag & drop an image"}
            </p>
            <p className="max-w-40 text-[0.7rem] text-subtle">
              You&apos;ll be able to zoom, pan and rotate before uploading.
            </p>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => document.getElementById(inputId)?.click()}
            >
              Browse image
            </Button>
            {preview && (
              <div className="flex items-center gap-2">
                {/* Existing cover — click opens the full image (new tab). */}
                <a
                  href={preview}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open full image"
                  className="group/preview relative block"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt="Current cover"
                    className="size-10 rounded-md border border-border bg-muted object-cover transition-opacity group-hover/preview:opacity-80"
                  />
                  <span className="absolute inset-0 flex items-center justify-center rounded-md bg-black/40 opacity-0 transition-opacity group-hover/preview:opacity-100">
                    <ZoomIn className="size-3.5 text-white" />
                  </span>
                </a>
                <span className="text-xs text-muted-foreground">
                  {file ? file.name : "Current image — click to open"}
                </span>
                {file && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove selected image"
                    onClick={() => {
                      setError(null)
                      onChange(null)
                    }}
                  >
                    <X className="size-4" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {stage === "editing" && imageUrl && (
        <div className={cn(ENTRANCE_ANIMATION, "space-y-4")}>
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            className={cn(
              "relative touch-none overflow-hidden rounded-lg border-2 border-dashed border-primary/40 bg-muted select-none",
              isDragging ? "cursor-grabbing" : "cursor-grab"
            )}
            style={{ width: FRAME_SIZE, height: FRAME_SIZE }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt="Crop preview"
              draggable={false}
              className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
              style={{
                width: displaySize.width,
                height: displaySize.height,
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg)`,
                transition: isDragging ? "none" : "transform 150ms ease-out",
              }}
            />
            <div className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-white/40 ring-inset" />
          </div>

          <div className="flex w-full items-center gap-3">
            <ZoomIn className="size-3.5 shrink-0 text-muted-foreground" />
            <Slider
              value={zoom}
              onValueChange={(val) => setZoom(Array.isArray(val) ? val : [val])}
              min={1}
              max={3}
              step={0.01}
              aria-label="Zoom"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRotation((r) => (r + 90) % 360)}
            >
              <RotateCw className="size-3.5 transition-transform duration-300" />
              Rotate
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={startOver}
              >
                Cancel
              </Button>
              <Button type="button" size="sm" onClick={confirmCrop}>
                <Upload className="size-3.5" />
                Use image
              </Button>
            </div>
          </div>
        </div>
      )}

      {stage === "done" && (
        <div className={cn(ENTRANCE_ANIMATION, "space-y-2")}>
          <div className="relative w-fit">
            {/* Ready cover — click opens the full image (new tab). */}
            <a
              href={resultUrl ?? existingUrl ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              title="Open full image"
              className="group/preview relative block"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resultUrl ?? existingUrl ?? undefined}
                alt=""
                className="rounded-lg border border-border bg-muted object-cover transition-opacity group-hover/preview:opacity-80"
                style={{ width: FRAME_SIZE * 0.7, height: FRAME_SIZE * 0.7 }}
              />
              <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/40 opacity-0 transition-opacity group-hover/preview:opacity-100">
                <ZoomIn className="size-5 text-white" />
              </span>
            </a>
            <span className="absolute right-1 bottom-1 flex size-7 animate-in items-center justify-center rounded-full bg-emerald-500 text-white duration-300 zoom-in">
              <Check className="size-4" />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Image ready</p>
              <p className="truncate text-xs text-muted-foreground">
                {file ? `${file.name} · cropped` : (hint ?? "")}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => document.getElementById(inputId)?.click()}
            >
              Choose another
            </Button>
            {file && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={startOver}
              >
                Remove
              </Button>
            )}
          </div>
        </div>
      )}

      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : stage === "idle" && hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}
