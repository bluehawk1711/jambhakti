import {
  AlbumSongsResponse,
  AllSongsResponse,
  AppDetailsResponse,
  ArtistAlbumsResponse,
  ArtistListResponse,
  ArtistSongsResponse,
  BannerSongsResponse,
  CategoryListResponse,
  CategorySongsResponse,
  DownloadResponse,
  FavoriteResponse,
  HomeNewResponse,
  HomeResponse,
  LatestResponse,
  PlaylistResponse,
  PlaylistSongsResponse,
  RecentSongsResponse,
  ReportResponse,
  SearchResponse,
  SingleSongResponse,
  SuggestResponse,
  UserProfileResponse,
  UserLoginResponse,
  UserRegisterResponse,
  RatingResponse,
} from "@/types/api";
import { apiRequest } from "./api";

export const api = {
  getHome: (userId?: number) =>
    apiRequest<HomeResponse>("home", {}, userId),

  getHomeNew: (userId?: number) =>
    apiRequest<HomeNewResponse>("home_new", {}, userId),

  getAppDetails: () =>
    apiRequest<AppDetailsResponse>("app_details"),

  getAllSongs: (userId?: number) =>
    apiRequest<AllSongsResponse>("all_songs", {}, userId),

  getLatest: (userId?: number) =>
    apiRequest<LatestResponse>("latest", {}, userId),

  getRecentSongs: (userId?: number) =>
    apiRequest<RecentSongsResponse>("get_recent_songs", {}, userId),

  getSingleSong: (songId: number, userId?: number) =>
    apiRequest<SingleSongResponse>("single_song", { song_id: songId }, userId),

  downloadSong: (songId: number, userId?: number) =>
    apiRequest<DownloadResponse>("song_download", { song_id: songId }, userId),

  searchSongs: (query: string, userId?: number) =>
    apiRequest<SearchResponse>("song_search", { search: query }, userId),

  getCategoryList: () =>
    apiRequest<CategoryListResponse>("cat_list"),

  getCategorySongs: (categoryId: number, userId?: number) =>
    apiRequest<CategorySongsResponse>("cat_songs", { cat_id: categoryId }, userId),

  getRecentArtists: () =>
    apiRequest<ArtistListResponse>("recent_artist_list"),

  getArtistList: () =>
    apiRequest<ArtistListResponse>("artist_list"),

  getArtistAlbums: (artistId: number) =>
    apiRequest<ArtistAlbumsResponse>("artist_album_list", { artist_id: artistId }),

  getArtistSongs: (artistId: number, userId?: number) =>
    apiRequest<ArtistSongsResponse>("artist_name_songs", { artist_id: artistId }, userId),

  getAlbumList: () =>
    apiRequest<ArtistListResponse>("album_list"),

  getAlbumSongs: (albumId: number, userId?: number) =>
    apiRequest<AlbumSongsResponse>("album_songs", { album_id: albumId }, userId),

  getBannerSongs: (bannerId: number, userId?: number) =>
    apiRequest<BannerSongsResponse>("banner_songs", { banner_id: bannerId }, userId),

  getPlaylistList: (userId?: number) =>
    apiRequest<PlaylistResponse>("playlist", {}, userId),

  getPlaylistSongs: (playlistId: number, userId?: number) =>
    apiRequest<PlaylistSongsResponse>("playlist_songs", { playlist_id: playlistId }, userId),

  register: (name: string, email: string, password: string) =>
    apiRequest<UserRegisterResponse>("user_register", {
      name,
      email,
      password,
    }),

  login: (email: string, password: string) =>
    apiRequest<UserLoginResponse>("user_login", {
      email,
      password,
    }),

  getProfile: (userId: number) =>
    apiRequest<UserProfileResponse>("user_profile", { user_id: userId }),

  updateProfile: (userId: number, name: string, email: string) =>
    apiRequest<UserProfileResponse>("user_profile_update", {
      user_id: userId,
      name,
      email,
    }),

  forgotPassword: (email: string) =>
    apiRequest<{ msg: string }>("forgot_pass", { email }),

  getFavorites: (userId: number) =>
    apiRequest<FavoriteResponse>("get_favourite_post", { user_id: userId }),

  addFavorite: (songId: number, userId: number) =>
    apiRequest<{ msg: string }>("favourite_post", {
      song_id: songId,
      user_id: userId,
    }),

  rateSong: (songId: number, rating: number, userId: number) =>
    apiRequest<RatingResponse>("song_rating", {
      song_id: songId,
      rating,
      user_id: userId,
    }),

  reportSong: (songId: number, reason: string, userId: number) =>
    apiRequest<ReportResponse>("song_report", {
      song_id: songId,
      reason,
      user_id: userId,
    }),

  suggestSong: (songName: string, artist: string, userId: number) =>
    apiRequest<SuggestResponse>("song_suggest", {
      song_name: songName,
      artist,
      user_id: userId,
    }),
};
