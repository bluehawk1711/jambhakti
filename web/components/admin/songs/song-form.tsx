"use client";

import { useEffect } from "react";

import { AudioSourceTabs } from "@/components/admin/songs/audio-source-tabs";
import { AdvanceSelect } from "@/components/ui/advance-select";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

/** All fields as strings (form-friendly); converted on submit. */
export interface SongFormValues {
  mp3_title: string;
  cat_id: string;
  album_id: string;
  mp3_type: string; // "server_url" | "local"
  mp3_url: string;
  mp3_duration: string;
  mp3_artist: string;
  mp3_description: string;
  status: string; // "1" | "0"
}

/** Seconds → "m:ss" (the catalog duration format). */
export function secondsToDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}:${s.toString().padStart(2, "0")}`
}

/** Read duration from audio metadata (works for File blobs and URLs). */
function probeDuration(src: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio()
    const done = (result: number | null) => {
      audio.src = ""
      resolve(result)
    }
    audio.preload = "metadata"
    audio.onloadedmetadata = () =>
      done(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null)
    audio.onerror = () => done(null)
    audio.src = src
  })
}

export const EMPTY_SONG_FORM: SongFormValues = {
  mp3_title: "",
  cat_id: "",
  album_id: "",
  mp3_type: "server_url",
  mp3_url: "",
  mp3_duration: "",
  mp3_artist: "",
  mp3_description: "",
  status: "1",
};

export function songToFormValues(song: {
  mp3_title: string;
  cat_id: number;
  album_id: number;
  mp3_type: string;
  mp3_url: string;
  mp3_duration: string;
  mp3_artist: string;
  mp3_description: string;
  status: number;
}): SongFormValues {
  return {
    mp3_title: song.mp3_title,
    cat_id: String(song.cat_id || ""),
    album_id: String(song.album_id || ""),
    mp3_type: song.mp3_type || "server_url",
    // Local files store the bare filename — only show it as URL when remote.
    mp3_url: song.mp3_type === "server_url" ? song.mp3_url : "",
    mp3_duration: song.mp3_duration === "-" ? "" : song.mp3_duration,
    mp3_artist: song.mp3_artist,
    mp3_description: song.mp3_description,
    status: String(song.status),
  };
}

interface SongFormProps {
  value: SongFormValues;
  onChange: (patch: Partial<SongFormValues>) => void;
  audio?: File | null;
  thumbnail?: File | null;
  onAudioChange?: (file: File | null) => void;
  onThumbnailChange?: (file: File | null) => void;
  /** Stored file name (edit mode) — shown on the Upload tab until replaced. */
  currentAudioFile?: string;
  /** Existing cover image URL (edit mode) — preview until a new pick. */
  currentThumbnailUrl?: string;
}

export function SongForm({
  value,
  onChange,
  audio,
  thumbnail,
  onAudioChange,
  onThumbnailChange,
  currentAudioFile,
  currentThumbnailUrl,
}: SongFormProps) {
  const set = (patch: Partial<SongFormValues>) => onChange(patch);

  // Auto-fill duration from the picked file (or typed URL) via HTMLAudioElement
  // metadata — no more guessing m:ss by hand. URL probing is best-effort (CORS
  // can block it); a manual value is never overwritten.
  useEffect(() => {
    if (audio) {
      const objectUrl = URL.createObjectURL(audio)
      let cancelled = false
      probeDuration(objectUrl).then((seconds) => {
        if (!cancelled && seconds) set({ mp3_duration: secondsToDuration(seconds) })
        URL.revokeObjectURL(objectUrl)
      })
      return () => {
        cancelled = true
      }
    }
    if (value.mp3_type === "server_url" && value.mp3_url) {
      const timer = window.setTimeout(() => {
        probeDuration(value.mp3_url).then((seconds) => {
          if (seconds && !value.mp3_duration) {
            set({ mp3_duration: secondsToDuration(seconds) })
          }
        })
      }, 600)
      return () => window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio, value.mp3_url, value.mp3_type]);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="song-title">Title *</Label>
        <Input
          id="song-title"
          placeholder="Shyam Teri Bansi"
          value={value.mp3_title}
          onChange={(e) => set({ mp3_title: e.target.value })}
          required
        />
      </div>

      <div className="space-y-2">
        <Label>Category *</Label>
        <AdvanceSelect
          action="list_categories"
          rowToOption={(row) => ({
            id: Number(row.id),
            label: String(row.category_name),
          })}
          value={value.cat_id}
          onChange={(v) => set({ cat_id: v })}
          placeholder="Select category"
          searchPlaceholder="Search categories…"
          aria-label="Category"
        />
      </div>

      <div className="space-y-2">
        <Label>Album</Label>
        <AdvanceSelect
          action="list_albums"
          rowToOption={(row) => ({
            id: Number(row.id),
            label: String(row.album_name),
          })}
          value={value.album_id}
          onChange={(v) => set({ album_id: v })}
          placeholder="Select album (optional)"
          searchPlaceholder="Search albums…"
          aria-label="Album"
        />
      </div>

      <div className="space-y-2">
        <Label>Artists</Label>
        <AdvanceSelect
          action="list_artists"
          rowToOption={(row) => ({
            id: Number(row.id),
            label: String(row.artist_name),
          })}
          value={value.mp3_artist}
          onChange={(v) => set({ mp3_artist: v })}
          multiple
          valueMode="label"
          placeholder="Select artists…"
          searchPlaceholder="Search artists…"
          aria-label="Artists"
        />
      </div>

      <AudioSourceTabs
        value={value.mp3_type === "local" ? "local" : "server_url"}
        onChange={(next) => set({ mp3_type: next, mp3_url: "" })}
        url={value.mp3_url}
        onUrlChange={(next) => set({ mp3_url: next })}
        file={audio ?? null}
        onFileChange={(next) => onAudioChange?.(next)}
        currentFile={currentAudioFile}
      />

      <div className="space-y-2">
        <Label htmlFor="song-duration">Duration</Label>
        <Input
          id="song-duration"
          placeholder="Auto-filled from the audio file"
          value={value.mp3_duration}
          onChange={(e) => set({ mp3_duration: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <Label>Status</Label>          <Select value={value.status} onValueChange={(v) => set({ status: v ?? "1" })}>
            <SelectTrigger className="w-full" aria-label="Status">
              {/* Base UI SelectValue renders the raw value ("1") — show the label. */}
              {value.status === "0" ? "Hidden" : "Visible"}
            </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Visible</SelectItem>
            <SelectItem value="0">Hidden</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2 sm:col-span-2">
        <Label>Cover image</Label>
        <ImageUpload
          file={thumbnail ?? null}
          onChange={(next) => onThumbnailChange?.(next)}
          existingUrl={currentThumbnailUrl}
          hint="PNG or JPG — used as the song thumbnail"
        />
      </div>

      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="song-description">Description</Label>
        <Textarea
          id="song-description"
          rows={4}
          value={value.mp3_description}
          onChange={(e) => set({ mp3_description: e.target.value })}
          placeholder="Lyrics, credits, mood…"
        />
      </div>
    </div>
  );
}
