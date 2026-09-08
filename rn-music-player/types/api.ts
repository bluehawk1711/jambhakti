export interface ApiSong {
  id: number;
  cat_id: number;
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
  category_image_thumb: string;
}

export interface ApiBanner {
  bid: number;
  banner_title: string;
  banner_sort_info: string;
  banner_image: string;
  banner_image_thumb: string;
  total_songs: number;
  songs_list: ApiSong[];
}

export interface ApiAlbum {
  aid: number;
  album_name: string;
  album_image: string;
  album_image_thumb: string;
}

export interface ApiArtist {
  id: number;
  artist_name: string;
  artist_image: string;
  artist_image_thumb: string;
}

export interface ApiCategory {
  cid: number;
  category_name: string;
  category_image: string;
  category_image_thumb: string;
  total_songs: number;
}

export interface ApiPlaylist {
  pid: number;
  playlist_name: string;
  playlist_image: string;
  playlist_image_thumb: string;
  user_id: number;
  total_songs: number;
}

export interface ApiResponse<T = any> {
  ONLINE_MP3: T;
  success?: number;
  msg?: string;
}

export interface HomeResponse {
  home_banner: ApiBanner[];
  latest_album: ApiAlbum[];
  latest_artist: ApiArtist[];
  trending_songs: ApiSong[];
}

export interface HomeNewResponse {
  home_banner: ApiBanner[];
  latest_album: ApiAlbum[];
  latest_artist: ApiArtist[];
  trending_songs: ApiSong[];
  latest_songs: ApiSong[];
  recent_artist: ApiArtist[];
  recent_category: ApiCategory[];
}

export interface AllSongsResponse {
  all_songs: ApiSong[];
}

export interface LatestResponse {
  latest_songs: ApiSong[];
}

export interface SingleSongResponse {
  song: ApiSong;
}

export interface SearchResponse {
  search_songs: ApiSong[];
}

export interface CategoryListResponse {
  categories: ApiCategory[];
}

export interface CategorySongsResponse {
  category_songs: ApiSong[];
}

export interface ArtistListResponse {
  artists: ApiArtist[];
}

export interface ArtistAlbumsResponse {
  artist_albums: ApiAlbum[];
}

export interface ArtistSongsResponse {
  artist_songs: ApiSong[];
}

export interface AlbumSongsResponse {
  album_songs: ApiSong[];
}

export interface PlaylistResponse {
  playlists: ApiPlaylist[];
}

export interface PlaylistSongsResponse {
  playlist_songs: ApiSong[];
}

export interface UserRegisterResponse {
  user_id: number;
  user_name: string;
  user_email: string;
  msg: string;
}

export interface UserLoginResponse {
  user_id: number;
  user_name: string;
  user_email: string;
  msg: string;
}

export interface UserProfileResponse {
  user_id: number;
  user_name: string;
  user_email: string;
  user_image: string;
}

export interface FavoriteResponse {
  favourites: ApiSong[];
}

export interface RatingResponse {
  msg: string;
  total_rate: number;
  rate_avg: number;
}

export interface DownloadResponse {
  download_url: string;
  msg: string;
}

export interface SuggestResponse {
  msg: string;
}

export interface ReportResponse {
  msg: string;
}

export interface BannerSongsResponse {
  banner_songs: ApiSong[];
}

export interface RecentSongsResponse {
  recent_songs: ApiSong[];
}

export interface AppDetailsResponse {
  app_name: string;
  app_logo: string;
  app_version: string;
  force_update: number;
  update_msg: string;
  privacy_policy: string;
  terms_conditions: string;
}

export interface ApiError {
  success: -1;
  msg: string;
}
