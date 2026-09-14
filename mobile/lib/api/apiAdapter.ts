import { Song } from "@/types/song";
import type { ApiSong } from "@/types/api";

/**
 * Convert backend ApiSong (mp3_title, mp3_url, ...) to app Song type.
 */
export function adaptApiSong(apiSong: ApiSong, index = 0): Song {
  return {
    id: apiSong.id?.toString() ?? `song_${index}`,
    apiId: apiSong.id,
    title: apiSong.mp3_title || "Unknown Title",
    artist: apiSong.mp3_artist || "Unknown Artist",
    album: apiSong.album_id?.toString() ?? "",
    duration: 0,
    coverArt: apiSong.mp3_thumbnail_b || apiSong.mp3_thumbnail_s || "",
    uri: apiSong.mp3_url || "",
    streamUrl: apiSong.mp3_url || "",
    thumbnailUrl: apiSong.mp3_thumbnail_s || apiSong.mp3_thumbnail_b || "",
    category: apiSong.cid?.toString() ?? "",
    categoryName: apiSong.category_name || "",
    isFavorite: apiSong.is_favourite === true,
    lyrics: apiSong.mp3_description || undefined,
    index,
  };
}

export function adaptApiSongs(apiSongs: ApiSong[]): Song[] {
  return (apiSongs || []).map((song, index) => adaptApiSong(song, index));
}
