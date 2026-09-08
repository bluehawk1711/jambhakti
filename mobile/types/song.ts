export interface Song {
  id?: string;
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  genre?: string;
  year?: string;
  coverArt?: string;
  uri: string;
  localUri?: string;
  size?: number;
  playCount?: number;
  lastPlayedAt?: number;
  lyrics?: string;
  syncedLyrics?: string;
  // Online fields
  apiId?: number;
  streamUrl?: string;
  thumbnailUrl?: string;
  downloadUrl?: string;
  category?: string;
  categoryName?: string;
  isFavorite?: boolean;
  isDownloaded?: boolean;
  index?: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  songIds: string[];
  createdAt: number;
  type?: "user" | "system";
}
