import { Song } from "@/types/song";

interface ApiSong {
  id?: number;
  title?: string;
  name?: string;
  artist?: string;
  singer?: string;
  album?: string;
  duration?: number;
  genre?: string;
  year?: string;
  cover?: string;
  coverArt?: string;
  image?: string;
  thumb?: string;
  url?: string;
  stream_url?: string;
  file?: string;
  path?: string;
  download_url?: string;
  download?: string;
  size?: number;
  category?: string;
  category_name?: string;
  is_favorite?: boolean;
  is_favourite?: boolean;
}

function resolveField(
  obj: ApiSong,
  ...keys: (keyof ApiSong)[]
): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (val !== undefined && val !== null && val !== "") {
      return String(val);
    }
  }
  return undefined;
}

export function adaptApiSong(apiSong: ApiSong, index?: number): Song {
  const title = resolveField(apiSong, "title", "name") || "Unknown Title";
  const artist =
    resolveField(apiSong, "artist", "singer") || "Unknown Artist";
  const coverArt = resolveField(apiSong, "cover", "coverArt", "image", "thumb");
  const streamUrl = resolveField(
    apiSong,
    "stream_url",
    "url",
    "file",
    "path"
  );
  const downloadUrl = resolveField(apiSong, "download_url", "download");

  return {
    id: apiSong.id?.toString(),
    apiId: apiSong.id,
    title,
    artist,
    album: resolveField(apiSong, "album") || "",
    duration: apiSong.duration || 0,
    genre: resolveField(apiSong, "genre") || "",
    year: resolveField(apiSong, "year") || "",
    coverArt,
    uri: streamUrl || "",
    streamUrl,
    thumbnailUrl: coverArt,
    downloadUrl,
    size: apiSong.size || 0,
    category: resolveField(apiSong, "category") || "",
    categoryName: resolveField(apiSong, "category_name") || "",
    isFavorite:
      apiSong.is_favorite === true || apiSong.is_favourite === true,
    index: index ?? 0,
  };
}

export function adaptApiSongs(apiSongs: ApiSong[]): Song[] {
  return apiSongs.map((song, index) => adaptApiSong(song, index));
}
