/**
 * Backend API types — matching api.md documentation.
 * Song JSON fields: mp3_title, mp3_url, mp3_artist, etc.
 */

export interface ApiResponse {
  ONLINE_MP3: unknown;
}

export interface ApiError {
  ONLINE_MP3: {
    success: number;
    msg: string;
  }[];
}

/** Raw song object from backend (tbl_mp3 + joins). */
export interface ApiSong {
  id: number;
  cat_id: number;
  album_id?: number;
  mp3_type: "local" | string;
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
  category_image_thumb?: string;
  user_rate?: number;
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
  total_songs?: number | string;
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
  playlist_image_thumb?: string;
  songs_list: ApiSong[];
}

/** A user-created playlist row (user_playlists / user_playlist_songs). */
export interface ApiUserPlaylist {
  playlist_id: number;
  playlist_name: string;
  total_songs?: number | string;
  total_records?: number | string;
  created_at?: number | string;
  updated_at?: number | string;
  songs_list: ApiSong[];
}

export interface ApiUser {
  user_id: string | number;
  name: string;
  email: string;
  phone?: string;
  /** Google profile photo URL; absent for password accounts. */
  avatar_url?: string;
  /**
   * Session token from user_login / user_register. Must be sent back on
   * every call that carries a user_id — the backend rejects a user_id with
   * no matching token (success = -3).
   */
  token?: string;
  /** Legacy alias for `token`; the backend sends both. */
  auth_id?: string;
  msg?: string;
  success?: string | number;
}

export interface ApiProfileChanges {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
}

export interface ApiProfileUpdateResult {
  success: string | number;
  msg: string;
  user_id?: string | number;
  name?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
  password_changed?: boolean;
  token?: string;
  auth_id?: string;
}

export interface ApiAppDetails {
  app_name: string;
  app_logo: string;
  app_version: string;
  app_author: string;
  app_contact: string;
  app_email: string;
  app_website: string;
  /** Public store links (migration 009); empty when not configured. */
  play_store_url?: string;
  app_store_url?: string;
  app_description: string;
  app_developed_by: string;
  app_privacy_policy: string;
  package_name: string;
  publisher_id: string;
  // Boolean-ish columns are varchars in tbl_settings ('true'/'false') but
  // also arrive as 1/'1'/0/'0' depending on the writer — parse with
  // isEnabledFlag() rather than comparing against 'true'/'false'.
  interstital_ad: string | number;
  interstital_ad_type: string;
  interstital_ad_id: string;
  interstital_ad_click: string | number;
  banner_ad: string | number;
  banner_ad_type: string;
  banner_ad_id: string;
  native_ad: string | number;
  native_ad_type: string;
  native_ad_id: string;
  native_position: string | number;
  song_download: string | number;
  app_update_status: string | number;
  app_new_version: string;
  /** off, a dismissible reminder, or a blocking update requirement. */
  app_update_mode?: string;
  /** Android versionCode users must install before continuing. */
  app_min_version_code?: string | number;
  app_update_desc: string;
  app_redirect_url: string;
  cancel_update_status: string | number;
}
