"use client";

import { useEffect, useId, useState } from "react";
import { ImagePlus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ImageUploadProps {
  /** Newly picked file (controlled). */
  file: File | null;
  onChange: (file: File | null) => void;
  /** Existing stored image, shown as the preview until a new file replaces it. */
  existingUrl?: string;
  /** Picker filter — default matches the backend (png/jpg/jpeg). */
  accept?: string;
  /** Small helper line under the control. */
  hint?: string;
  /** Extra classes on the control row. */
  className?: string;
}

function isValidImage(file: File): boolean {
  return /^image\/(png|jpe?g)$/i.test(file.type);
}

/**
 * File picker with a live preview and a clear/replace control — the one
 * image-upload affordance shared by song forms, entity sheets and push.
 */
export function ImageUpload({
  file,
  onChange,
  existingUrl,
  accept = ".png,.jpg,.jpeg",
  hint,
  className,
}: ImageUploadProps) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handlePick = (picked: File | undefined) => {
    if (!picked) return;
    if (!isValidImage(picked)) {
      setError("Only PNG or JPG images are allowed");
      return;
    }
    setError(null);
    onChange(picked);
  };

  const preview = previewUrl ?? existingUrl ?? null;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ImagePlus className="size-4" />
          {file ? file.name : existingUrl ? "Replace image" : "Choose image"}
        </label>
        <input
          id={inputId}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => {
            handlePick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt=""
            className="size-10 rounded-md border border-border bg-muted object-cover"
          />
        )}
        {file && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Remove selected image"
            onClick={() => {
              setError(null);
              onChange(null);
            }}
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
