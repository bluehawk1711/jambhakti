import type { Song } from "@/types/song";
import type { ApiSong } from "@/types/api";

/**
 * mp3_description is admin-entered HTML (e.g. "<p>...</p>"); the lyrics UI
 * renders plain text, so strip tags and entities before display.
 */
function stripHtml(input: string | undefined): string | undefined {
  if (!input) return undefined;
  const text = input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
  return text.length > 0 ? text : undefined;
}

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
    lyrics: stripHtml(apiSong.mp3_description),
    index,
  };
}

export function adaptApiSongs(apiSongs: ApiSong[]): Song[] {
  // Enforce unique ids: the backend can return duplicate/zero ids, which
  // breaks queue identity (shuffle play always "started" track 0 because
  // every item matched the first), FlatList keys and context menus.
  const seen = new Set<string>();
  return (apiSongs || []).map((song, index) => {
    const adapted = adaptApiSong(song, index);
    const id = adapted.id ?? '';
    if (seen.has(id)) {
      adapted.id = `${id}_${index}`;
    }
    seen.add(adapted.id ?? '');
    return adapted;
  });
}
