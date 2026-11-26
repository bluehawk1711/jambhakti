/** Shared types for the admin REST API (backend/admin_api.php). */

export interface Admin {
  id: number;
  username: string;
  email: string;
  image: string;
  token_expires_at?: number;
}

export interface LoginResponse {
  token: string;
  expires_at: number;
  admin: Admin;
}

export interface Paged<T> {
  rows: T[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface Song {
  id: number;
  cat_id: number;
  album_id: number;
  category_name: string;
  mp3_type: string;
  mp3_title: string;
  mp3_url: string;
  stream_url: string;
  /** Is there anything playable behind this row? (false = file missing) */
  audio_ok: boolean;
  /** Why the row cannot be played, when audio_ok is false. */
  audio_note: string;
  mp3_thumbnail: string;
  thumbnail: string;
  thumbnail_thumb: string;
  mp3_duration: string;
  mp3_artist: string;
  mp3_description: string;
  status: number;
  total_views: number;
  total_download: number;
  rate_avg: number;
}

export interface Category {
  id: number;
  category_name: string;
  category_image: string;
  image: string;
  status: number;
  song_count: number;
}

export interface Artist {
  id: number;
  artist_name: string;
  artist_image: string;
  image: string;
  /** Aggregated across the artist's albums (list_artists). */
  song_count?: number;
  play_count?: number;
  album_names?: string;
  latest_track?: string;
}

export interface Album {
  id: number;
  album_name: string;
  album_image: string;
  image: string;
  artist_ids: string;
  status: number;
  /** Aggregated across the album's songs (list_albums). */
  song_count?: number;
  play_count?: number;
  /** " | "-separated artist names resolved from artist_ids. */
  artist_names?: string;
  latest_track?: string;
}

export interface Playlist {
  id: number;
  playlist_name: string;
  playlist_image: string;
  image: string;
  playlist_songs: string;
  song_count: number;
  status: number;
  /** Aggregated across the playlist's songs (list_playlists). */
  play_count?: number;
  /** Up to three newest titles in the playlist (" | "-separated). */
  sample_tracks?: string;
}

export interface Banner {
  id: number;
  banner_title: string;
  banner_sort_info: string;
  banner_image: string;
  image: string;
  banner_songs: string;
  status: number;
  /** Aggregated across the banner's linked songs (list_banners). */
  song_count?: number;
  play_count?: number;
  /** Up to three newest linked titles (" | "-separated). */
  sample_tracks?: string;
}

export interface UserRow {
  id: number;
  user_type: string;
  name: string;
  email: string;
  phone: string;
  registered_on: number;
  status: number;
}

export interface ReportRow {
  id: number;
  song_id: number;
  user_id: number;
  report: string;
  mp3_title: string | null;
  user_name: string | null;
}

export interface SuggestionRow {
  id: number;
  user_id: number;
  song_title: string;
  song_image: string | null;
  message: string | null;
  user_name: string | null;
  user_email: string | null;
  image: string;
}

export interface FormOption {
  id: number;
  name: string;
}

export interface FormOptions {
  categories: FormOption[];
  albums: FormOption[];
  artists: FormOption[];
}

export interface RegistrationPoint {
  month: string;
  count: number;
}

export interface TopSong {
  id: number;
  title: string;
  thumbnail: string;
  views: number;
  downloads: number;
  rating: number;
}

export interface DashboardStats {
  total_plays: number;
  plays_today: number;
  plays_30d: number;
  plays_prev_30d: number;
  listeners_today: number;
  listeners_yesterday: number;
  avg_track_seconds: number;
  active_catalog_pct: number;
}

export interface TrendPoint {
  date: string;
  plays: number;
  listeners: number;
}

export interface GenreSlice {
  name: string;
  songs: number;
  plays: number;
}

export interface TopWeekSong {
  id: number;
  title: string;
  thumbnail: string;
  plays: number;
  prev: number;
}

export type FeedItemType = "suggestion" | "report" | "push" | "user";

export interface FeedItem {
  key: string;
  type: FeedItemType;
  target_id: number;
  title: string;
  detail: string;
  /** Unix seconds; 0 when the schema has no timestamp (reports/suggestions). */
  time: number;
  href: string;
}

export interface DashboardData {
  counts: Record<string, number>;
  stats: DashboardStats;
  trends: TrendPoint[];
  genres: GenreSlice[];
  top_week: TopWeekSong[];
  feed: FeedItem[];
  registrations: RegistrationPoint[];
  top_songs: TopSong[];
  recent_users: {
    id: number;
    name: string;
    email: string;
    registered_on: number;
    status: number;
  }[];
  moderation: { reports: number; suggestions: number };
  active_users: number;
  system: {
    database: string;
    php_version: string;
    smtp_configured: boolean;
    app_name: string;
    app_version: string;
    package_name: string;
  };
}

export interface PushSettings {
  fcm: {
    configured: boolean;
    project_id: string;
    client_email: string;
    source: "settings" | "env" | "";
    service_account_set: boolean;
  };
  apns: {
    configured: boolean;
    key_id: string;
    team_id: string;
    bundle_id: string;
    environment: "production" | "sandbox";
    source: "settings" | "env" | "";
    key_set: boolean;
  };
  devices: { total: number; android: number; ios: number };
}

export interface PushHistoryRow {
  id: number;
  title: string;
  message: string;
  image: string;
  target_type: "all" | "category" | "artist" | "album" | "song" | "link";
  target_id: number;
  target_label: string;
  external_link: string;
  recipients: number;
  failed: number;
  provider: string;
  status: "sent" | "failed";
  error: string;
  sent_at: number;
}

export interface PushSendResult {
  log_id: number;
  recipients: number;
  failed: number;
  target: { type: string; label: string };
}

export interface PushDryRunResult {
  dry_run: true;
  payload: Record<string, unknown>;
  devices: { total: number; android: boolean; ios: boolean };
  target: { type: string; label: string };
}

export interface SettingsSection {
  [key: string]: string;
}

export interface SettingsPayload {
  app: SettingsSection & { app_logo_url?: string };
  download: SettingsSection;
  admob: SettingsSection;
  api: SettingsSection;
  privacy: SettingsSection;
  update: SettingsSection;
  meta: { package_name: string; privacy_url: string };
  smtp: SmtpSettings;
}

export interface SmtpSettings {
  smtp_type: "server" | "gmail";
  smtp_host: string;
  smtp_email: string;
  smtp_password_set: boolean;
  smtp_password_preview: string;
  smtp_secure: string;
  port_no: string;
  smtp_ghost: string;
  smtp_gemail: string;
  smtp_gpassword_set: boolean;
  smtp_gpassword_preview: string;
  smtp_gsecure: string;
  gport_no: string;
  configured: boolean;
}

export interface GlobalSearchResult {
  songs: { id: number; title: string; thumbnail: string }[];
  users: { id: number; name: string; email: string }[];
  categories: { id: number; name: string }[];
}
