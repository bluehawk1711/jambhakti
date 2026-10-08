/**
 * Row → UI mappers shared by every page, card and the player.
 * Keeping duration parsing / image picking in one place means the Popular
 * table, the right rail and the mini player can never disagree on formatting.
 */

import type {
  ApiAlbum,
  ApiArtist,
  ApiCategory,
  ApiPlaylist,
  ApiSong,
  MediaCard,
  PlayableTrack,
} from "@/lib/site/types";

/** `m:ss` / `h:mm:ss` → seconds (0 when unparsable). */
export function durationToSeconds(duration?: string | null): number {
  if (!duration) return 0;
  const parts = duration.split(":").map(Number);
  if (parts.some((part) => Number.isNaN(part))) return 0;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/** Seconds → `m:ss` (mini player / table Time column). */
export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/**
 * Seconds → compact duration label for lists (1872 → "31m", 13020 → "3h 37m").
 * Returns "" when the catalog has no usable duration.
 */
export function formatDurationLabel(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${Math.max(1, minutes)}m`;
}

/** Sum a song list's catalog durations (playlist hero / rows). */
export function totalDuration(songs: { mp3_duration?: string }[]): number {
  return songs.reduce(
    (sum, song) => sum + durationToSeconds(song.mp3_duration),
    0,
  );
}

/** Compact listener/view counts — 2,055,677,543 → "2.0B". */
export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

/**
 * Song row → player track (artwork prefers the large thumbnail).
 * Duration defaults to the catalog `mp3_duration` when the caller has none;
 * the audio element's metadata still corrects it during playback.
 */
export function toPlayableTrack(
  song: ApiSong,
  options: { albumName?: string; duration?: string | number | null } = {},
): PlayableTrack {
  const { albumName = "", duration } = options;
  const seconds =
    typeof duration === "number"
      ? duration
      : typeof duration === "string"
        ? durationToSeconds(duration)
        : durationToSeconds(song.mp3_duration);
  return {
    id: song.id,
    title: song.mp3_title,
    artist: song.mp3_artist || "Unknown artist",
    album: albumName || song.category_name || "",
    artwork: song.mp3_thumbnail_b || song.mp3_thumbnail_s || "",
    url: song.mp3_url,
    duration: seconds,
  };
}

/** Song row → grid/table card model. */
export function songToCard(song: ApiSong): MediaCard {
  return {
    id: song.id,
    title: song.mp3_title,
    subtitle: song.mp3_artist || "Unknown artist",
    image: song.mp3_thumbnail_b || song.mp3_thumbnail_s || "",
  };
}

export function albumToCard(album: ApiAlbum): MediaCard {
  return {
    id: album.aid,
    title: album.album_name,
    subtitle: "",
    image: album.album_image || album.album_image_thumb || "",
  };
}

export function artistToCard(artist: ApiArtist): MediaCard {
  return {
    id: artist.id,
    title: artist.artist_name,
    subtitle: "",
    image: artist.artist_image || artist.artist_image_thumb || "",
  };
}

export function playlistToCard(playlist: ApiPlaylist): MediaCard {
  return {
    id: playlist.pid,
    title: playlist.playlist_name,
    subtitle: "",
    image: playlist.playlist_image || playlist.playlist_image_thumb || "",
  };
}

export function categoryToCard(category: ApiCategory): MediaCard {
  return {
    id: category.cid,
    title: category.category_name,
    subtitle: "",
    image: category.category_image || category.category_image_thumb || "",
  };
}
