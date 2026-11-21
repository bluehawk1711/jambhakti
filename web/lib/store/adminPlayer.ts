import { create } from "zustand"

import type { Song } from "@/hooks/use-music-player"

interface AdminPlayerState {
  /** Currently auditioned track in the docked bottom player. */
  song: Song | null
  setSong: (song: Song) => void
}

export const useAdminPlayer = create<AdminPlayerState>()((set) => ({
  song: null,
  setSong: (song) => set({ song }),
}))

/** Parse `m:ss` / `h:mm:ss` durations from the API into seconds. */
export function durationToSeconds(duration?: string | null): number {
  if (!duration) return 0
  const parts = duration.split(":").map((part) => Number(part))
  if (parts.some((part) => Number.isNaN(part))) return 0
  return parts.reduce((total, part) => total * 60 + part, 0)
}

/**
 * Map an admin API song row to the music player's song shape.
 *
 * `url` is the playable link the admin API hands out for this row (a signed,
 * expiring stream URL for local files). It is fetched on demand when the
 * admin presses play — the catalogue list cannot carry it, because the link
 * expires.
 */
export function toPlayerSong(
  row: {
    id?: number
    mp3_title: string
    mp3_artist?: string | null
    thumbnail?: string | null
    mp3_duration?: string | null
  },
  url: string,
): Song {
  return {
    id: row.id,
    name: row.mp3_title,
    artists: row.mp3_artist ? [row.mp3_artist] : ["Unknown artist"],
    album: { name: "", image: row.thumbnail ?? "" },
    duration: durationToSeconds(row.mp3_duration),
    url,
  }
}
