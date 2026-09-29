"use client";

import { AudioSourceTabs } from "@/components/admin/songs/audio-source-tabs";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { FormOptions } from "@/lib/types";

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
  options: FormOptions | undefined;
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
  options,
  audio,
  thumbnail,
  onAudioChange,
  onThumbnailChange,
  currentAudioFile,
  currentThumbnailUrl,
}: SongFormProps) {
  const set = (patch: Partial<SongFormValues>) => onChange(patch);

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
        <Select value={value.cat_id} onValueChange={(v) => set({ cat_id: v ?? "" })}>
          <SelectTrigger className="w-full" aria-label="Category">
            <SelectValue placeholder="Select category" />
          </SelectTrigger>
          <SelectContent>
            {(options?.categories ?? []).map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Album</Label>
        <Select value={value.album_id} onValueChange={(v) => set({ album_id: v ?? "" })}>
          <SelectTrigger className="w-full" aria-label="Album">
            <SelectValue placeholder="Select album (optional)" />
          </SelectTrigger>
          <SelectContent>
            {(options?.albums ?? []).map((a) => (
              <SelectItem key={a.id} value={String(a.id)}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="song-artist">Artists</Label>
        <Input
          id="song-artist"
          placeholder="comma-separated names"
          value={value.mp3_artist}
          onChange={(e) => set({ mp3_artist: e.target.value })}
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
          placeholder="4:35 (optional)"
          value={value.mp3_duration}
          onChange={(e) => set({ mp3_duration: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <Label>Status</Label>
        <Select value={value.status} onValueChange={(v) => set({ status: v ?? "1" })}>
          <SelectTrigger className="w-full" aria-label="Status">
            <SelectValue />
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
