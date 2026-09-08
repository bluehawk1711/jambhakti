import { ApiSong } from "@/types/api";
import { Song } from "@/types/types";

export function apiSongToSong(apiSong: ApiSong): Song {
  return {
    uri: apiSong.mp3_url,
    localUri: undefined,
    filename: apiSong.mp3_title,
    title: apiSong.mp3_title,
    artist: apiSong.mp3_artist || "Unknown Artist",
    album: apiSong.category_name || "",
    coverArt: apiSong.mp3_thumbnail_b,
    index: 0,
    year: null,
    comment: null,
    date: Date.now(),
    duration: 0,
    id: `api_${apiSong.id}`,
    isFavorite: apiSong.is_favourite,
    lyrics: null,
    syncedLyrics: null,
    size: 0,
    playCount: 0,
    lastPlayedAt: 0,
    apiId: apiSong.id,
    streamUrl: apiSong.mp3_url,
    thumbnailUrl: apiSong.mp3_thumbnail_b,
    categoryName: apiSong.category_name,
    categoryId: apiSong.cid,
    totalRate: apiSong.total_rate,
    rateAvg: apiSong.rate_avg,
    totalViews: apiSong.total_views,
    totalDownloads: apiSong.total_download,
    description: apiSong.mp3_description,
    mp3Type: apiSong.mp3_type,
    isOnline: 1,
  };
}

export function apiSongsToSongs(apiSongs: ApiSong[]): Song[] {
  return apiSongs.map((song, index) => ({
    ...apiSongToSong(song),
    index,
  }));
}

export function songToApiParams(song: Song) {
  return {
    song_id: song.apiId || parseInt(song.id?.replace("api_", "") || "0"),
    mp3_title: song.title,
    mp3_url: song.uri,
    mp3_artist: song.artist,
    mp3_thumbnail_b: song.coverArt,
    cat_id: song.categoryId,
    category_name: song.categoryName,
  };
}
