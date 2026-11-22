/**
 * Backend API types — mirrors mobile/types/api.ts (api.md contract) so both
 * clients stay in lock-step with the PHP backend.
 */

/** Unwrapped payload of the ONLINE_MP3 envelope. */
export type SiteApiData = Record<string, unknown>[] | Record<string, unknown>;

export interface SiteApiEnvelope {
  ONLINE_MP3: unknown;
}

/** Raw song row from tbl_mp3 (+ joins). */
export interface ApiSong {
  id: number;
  cat_id: number;
  album_id?: number;
  mp3_type: string;
  mp3_title: string;
  mp3_url: string;
  mp3_thumbnail_b: string;
  mp3_thumbnail_s: string;
  mp3_artist: string;
  mp3_description: string;
  total_rate: number;
  rate_avg: number;
  total_views: number;
  total_download: number;
  is_favourite: boolean;
  cid: number;
  category_name: string;
  category_image: string;
  /** `m:ss` catalog duration (exposed by every song-row builder in api.php). */
  mp3_duration?: string;
  /** Present on album_songs rows (backend album join — api.md §16). */
  album_name?: string;
  album_image?: string;
  aid?: number;
  /** First row of list responses carries the page total. */
  total_records?: string | number;
  total_songs?: string | number;
  total_data?: string | number;
}

export interface ApiCategory {
  cid: number;
  category_name: string;
  category_image: string;
  category_image_thumb?: string;
  total_records?: string | number;
}

export interface ApiArtist {
  id: number;
  artist_name: string;
  artist_image: string;
  artist_image_thumb?: string;
  total_records?: string | number;
}

export interface ApiAlbum {
  aid: number;
  artist_ids?: string;
  album_name: string;
  album_image: string;
  album_image_thumb?: string;
  total_records?: string | number;
}

export interface ApiBanner {
  bid: number;
  banner_title: string;
  banner_sort_info: string;
  banner_image: string;
  banner_image_thumb?: string;
  total_songs: number;
  songs_list?: ApiSong[];
}

export interface ApiPlaylist {
  pid: number;
  playlist_name: string;
  playlist_image: string;
  playlist_image_thumb?: string;
  total_records?: string | number;
}

export interface ApiPlaylistDetail {
  pid: number;
  playlist_name: string;
  playlist_image: string;
  songs_list: ApiSong[];
}

export interface ApiUser {
  user_id: string | number;
  name: string;
  email: string;
  phone?: string;
  /** Google profile photo URL; absent for password accounts. */
  avatar_url?: string;
  auth_id?: string;
  msg?: string;
  success?: string | number;
}

/** `home` response, normalized by useHome (raw section keys → UI names). */
export interface HomePayload {
  banners: ApiBanner[];
  trending: ApiSong[];
  albums: ApiAlbum[];
  artists: ApiArtist[];
}

// ------------------------------------------------------- UI-facing models

/** Normalized track handed to the player store. */
export interface PlayableTrack {
  id: number;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  url: string;
  duration: number; // seconds (0 when unknown)
}

/** Normalized card model shared by album/playlist/artist grids. */
export interface MediaCard {
  id: number;
  title: string;
  subtitle: string;
  image: string;
}
