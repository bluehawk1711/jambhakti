import {
  apiRequest,
  extractList,
  extractObject,
  extractSection,
} from "./api";
import type {
  ApiAlbum,
  ApiAppDetails,
  ApiArtist,
  ApiBanner,
  ApiCategory,
  ApiPlaylist,
  ApiPlaylistDetail,
  ApiSong,
  ApiUser,
  ApiUserPlaylist,
  ApiProfileChanges,
  ApiProfileUpdateResult,
} from "@/types/api";

/** All 32 backend API methods (api.md). */
export const api = {
  // ---------- Home & Content ----------
  /**
   * ONE request for the whole home payload. Replaces the previous 4 calls
   * (getHome / getHomeTrending / getHomeLatestAlbums / getHomeLatestArtists)
   * that each re-downloaded the identical `home` response.
   */
  getHomeAll: async (
    userId?: string
  ): Promise<{
    banners: ApiBanner[];
    trending: ApiSong[];
    albums: ApiAlbum[];
    artists: ApiArtist[];
  }> => {
    const data = await apiRequest("home", { user_id: userId ?? 0 });
    return {
      banners: extractSection(data, "home_banner") as unknown as ApiBanner[],
      trending: extractSection(data, "trending_songs") as unknown as ApiSong[],
      albums: extractSection(data, "latest_album") as unknown as ApiAlbum[],
      artists: extractSection(data, "latest_artist") as unknown as ApiArtist[],
    };
  },

  getHome: async (userId?: string): Promise<ApiBanner[]> => {
    const data = await apiRequest("home", { user_id: userId ?? 0 });
    return extractSection(data, "home_banner") as unknown as ApiBanner[];
  },

  getHomeTrending: async (userId?: string): Promise<ApiSong[]> => {
    const data = await apiRequest("home", { user_id: userId ?? 0 });
    return extractSection(data, "trending_songs") as unknown as ApiSong[];
  },

  getHomeLatestAlbums: async (userId?: string): Promise<ApiAlbum[]> => {
    const data = await apiRequest("home", { user_id: userId ?? 0 });
    return extractSection(data, "latest_album") as unknown as ApiAlbum[];
  },

  getHomeLatestArtists: async (userId?: string): Promise<ApiArtist[]> => {
    const data = await apiRequest("home", { user_id: userId ?? 0 });
    return extractSection(data, "latest_artist") as unknown as ApiArtist[];
  },

  /** Lightweight home (no banner song lists). */
  getHomeNew: async (userId?: string): Promise<ApiBanner[]> => {
    const data = await apiRequest("home_new", { user_id: userId ?? 0 });
    return extractSection(data, "home_banner") as unknown as ApiBanner[];
  },

  getAppDetails: async (): Promise<ApiAppDetails> => {
    const data = await apiRequest("app_details");
    return extractObject(data) as unknown as ApiAppDetails;
  },

  // ---------- Songs ----------
  getAllSongs: async (page: number, userId?: string): Promise<ApiSong[]> => {
    const data = await apiRequest("all_songs", { page, user_id: userId ?? 0 });
    return extractList(data) as unknown as ApiSong[];
  },

  getLatestSongs: async (page: number, userId?: string): Promise<ApiSong[]> => {
    const data = await apiRequest("latest", { page, user_id: userId ?? 0 });
    return extractList(data) as unknown as ApiSong[];
  },

  getSong: async (songId: number, userId?: string): Promise<ApiSong> => {
    const data = await apiRequest("single_song", {
      song_id: songId,
      user_id: userId ?? 0,
    });
    return extractObject(data) as unknown as ApiSong;
  },

  trackDownload: async (songId: number): Promise<number> => {
    const data = await apiRequest("song_download", { song_id: songId });
    const obj = extractObject(data);
    return Number(obj.total_download ?? 0);
  },

  getRecentSongs: async (
    songIds: string,
    userId?: string,
    page = 1
  ): Promise<ApiSong[]> => {
    const data = await apiRequest("get_recent_songs", {
      songs_ids: songIds,
      user_id: userId ?? 0,
      page,
    });
    return extractList(data) as unknown as ApiSong[];
  },

  // ---------- Categories ----------
  getCategories: async (page = 1): Promise<ApiCategory[]> => {
    const data = await apiRequest("cat_list", { page });
    return extractList(data) as unknown as ApiCategory[];
  },

  getCategorySongs: async (
    catId: number,
    page: number,
    userId?: string
  ): Promise<ApiSong[]> => {
    const data = await apiRequest("cat_songs", {
      cat_id: catId,
      page,
      user_id: userId ?? 0,
    });
    return extractList(data) as unknown as ApiSong[];
  },

  // ---------- Artists ----------
  getRecentArtists: async (): Promise<ApiArtist[]> => {
    const data = await apiRequest("recent_artist_list");
    return extractList(data) as unknown as ApiArtist[];
  },

  getArtists: async (page = 1): Promise<ApiArtist[]> => {
    const data = await apiRequest("artist_list", { page });
    return extractList(data) as unknown as ApiArtist[];
  },

  getArtistById: async (artistId: number): Promise<ApiArtist | undefined> => {
    const data = await apiRequest("artist_list", { artist_id: artistId });
    return extractList(data)[0] as unknown as ApiArtist | undefined;
  },

  getArtistAlbums: async (
    artistId: number,
    page = 1
  ): Promise<ApiAlbum[]> => {
    const data = await apiRequest("artist_album_list", {
      artist_id: artistId,
      page,
    });
    return extractList(data) as unknown as ApiAlbum[];
  },

  getArtistSongs: async (
    artistName: string,
    page: number,
    userId?: string
  ): Promise<ApiSong[]> => {
    const data = await apiRequest("artist_name_songs", {
      artist_name: artistName,
      page,
      user_id: userId ?? 0,
    });
    return extractList(data) as unknown as ApiSong[];
  },

  // ---------- Albums ----------
  getAlbums: async (page = 1): Promise<ApiAlbum[]> => {
    const data = await apiRequest("album_list", { page });
    return extractList(data) as unknown as ApiAlbum[];
  },

  getAlbumSongs: async (
    albumId: number,
    page: number,
    userId?: string
  ): Promise<ApiSong[]> => {
    const data = await apiRequest("album_songs", {
      album_id: albumId,
      page,
      user_id: userId ?? 0,
    });
    return extractList(data) as unknown as ApiSong[];
  },

  getBannerSongs: async (
    bannerId: number,
    page: number,
    userId?: string
  ): Promise<ApiSong[]> => {
    const data = await apiRequest("banner_songs", {
      banner_id: bannerId,
      page,
      user_id: userId ?? 0,
    });
    return extractList(data) as unknown as ApiSong[];
  },

  // ---------- Playlists ----------
  getPlaylists: async (page = 1): Promise<ApiPlaylist[]> => {
    const data = await apiRequest("playlist", { page });
    return extractList(data) as unknown as ApiPlaylist[];
  },

  getPlaylistSongs: async (
    playlistId: number,
    page: number,
    userId?: string
  ): Promise<ApiPlaylistDetail> => {
    const data = await apiRequest("playlist_songs", {
      playlist_id: playlistId,
      page,
      user_id: userId ?? 0,
    });
    return extractObject(data) as unknown as ApiPlaylistDetail;
  },

  // ---------- User ----------
  register: async (
    name: string,
    email: string,
    password: string,
    authId = ""
  ): Promise<ApiUser> => {
    const data = await apiRequest("user_register", {
      name,
      email,
      password,
      auth_id: authId,
      type: "Normal",
      phone: "",
    });
    return extractObject(data) as unknown as ApiUser;
  },

  login: async (
    email: string,
    password: string
  ): Promise<ApiUser> => {
    const data = await apiRequest("user_login", {
      email,
      password,
      type: "Normal",
    });
    return extractObject(data) as unknown as ApiUser;
  },

  /**
   * Exchange a Google ID token for an app session.
   *
   * The token is verified server-side (signature, audience, issuer, expiry,
   * verified email) — this call sends no email or name, because the backend
   * only trusts identity Google signed.
   */
  googleLogin: async (idToken: string): Promise<ApiUser> => {
    const data = await apiRequest("user_google_login", { id_token: idToken });
    return extractObject(data) as unknown as ApiUser;
  },

  /**
   * Revoke the session token server-side.
   *
   * Clearing the local store alone leaves the token valid for its full
   * 30-day TTL, so a token lifted off the device after "Log out" still
   * works — the exact case the revoke endpoint exists for.
   */
  logout: async (token: string): Promise<void> => {
    if (!token) return;
    await apiRequest("user_logout", { token });
  },

  getProfile: async (userId: string): Promise<ApiUser> => {
    const data = await apiRequest("user_profile", { user_id: userId });
    const result = extractObject(data) as unknown as ApiUser;
    if (Number(result.success) !== 1) throw new Error(result.msg || "Could not load your profile");
    return result;
  },

  updateProfile: async (
    userId: string,
    changes: ApiProfileChanges
  ): Promise<ApiProfileUpdateResult> => {
    const { password, ...fields } = changes;
    const data = await apiRequest("user_profile_update", {
      user_id: userId,
      ...fields,
      ...(password !== undefined && password !== "" ? { password } : {}),
    });
    return extractObject(data) as unknown as ApiProfileUpdateResult;
  },

  /**
   * Step 1 of the password reset — the backend emails a short reset code.
   *
   * The password is NOT changed here (it used to be replaced with a random
   * value and emailed in clear text); it only changes in resetPassword()
   * once the emailed code is verified.
   *
   * The reply is deliberately generic — it never says whether the address is
   * registered.
   */
  forgotPassword: async (email: string): Promise<{ msg: string; success: string }> => {
    const data = await apiRequest("forgot_pass", { user_email: email });
    return extractObject(data) as unknown as { msg: string; success: string };
  },

  /**
   * Step 2 of the password reset — present the emailed code and set the new
   * password. Only here does the password change, and the server revokes
   * every existing session of that account.
   */
  resetPassword: async (
    email: string,
    code: string,
    newPassword: string
  ): Promise<{ msg: string; success: string }> => {
    const data = await apiRequest("reset_password", {
      user_email: email,
      code,
      new_password: newPassword,
    });
    return extractObject(data) as unknown as { msg: string; success: string };
  },

  // ---------- Search ----------
  search: async (
    searchText: string,
    page = 1,
    userId?: string,
    searchType?: "songs" | "artist" | "album"
  ): Promise<Record<string, unknown>> => {
    const data = await apiRequest("song_search", {
      search_text: searchText,
      search_type: searchType ?? "",
      page,
      user_id: userId ?? 0,
    });
    return data.ONLINE_MP3 as Record<string, unknown>;
  },

  searchSongs: async (
    searchText: string,
    page = 1,
    userId?: string
  ): Promise<ApiSong[]> => {
    const data = await apiRequest("song_search", {
      search_text: searchText,
      search_type: "songs",
      page,
      user_id: userId ?? 0,
    });
    return extractList(data) as unknown as ApiSong[];
  },

  /** Server-side artist search (replaces client-side filtering of all artists). */
  searchArtists: async (searchText: string, page = 1): Promise<ApiArtist[]> => {
    const data = await apiRequest("song_search", {
      search_text: searchText,
      search_type: "artist",
      page,
    });
    return extractList(data) as unknown as ApiArtist[];
  },

  /** Server-side album search (replaces client-side filtering of all albums). */
  searchAlbums: async (searchText: string, page = 1): Promise<ApiAlbum[]> => {
    const data = await apiRequest("song_search", {
      search_text: searchText,
      search_type: "album",
      page,
    });
    return extractList(data) as unknown as ApiAlbum[];
  },

  // ---------- Favorites ----------
  toggleFavorite: async (
    postId: number,
    userId: string,
    type = "song"
  ): Promise<{ msg: string; success: string }> => {
    const data = await apiRequest("favourite_post", {
      post_id: postId,
      user_id: userId,
      type,
    });
    return extractObject(data) as unknown as { msg: string; success: string };
  },

  getFavorites: async (
    userId: string,
    page = 1
  ): Promise<ApiSong[]> => {
    const data = await apiRequest("get_favourite_post", {
      user_id: userId,
      page,
      type: "song",
    });
    return extractList(data) as unknown as ApiSong[];
  },

  // ---------- User playlists (server-side — shared with the web player) ----------

  getUserPlaylists: async (userId: string): Promise<ApiUserPlaylist[]> => {
    const data = await apiRequest("user_playlists", { user_id: userId });
    return extractList(data) as unknown as ApiUserPlaylist[];
  },

  getUserPlaylistSongs: async (
    userId: string,
    playlistId: number
  ): Promise<ApiUserPlaylist> => {
    const data = await apiRequest("user_playlist_songs", {
      user_id: userId,
      playlist_id: playlistId,
    });
    return extractObject(data) as unknown as ApiUserPlaylist;
  },

  createUserPlaylist: async (
    userId: string,
    name: string
  ): Promise<{ msg: string; success: string | number; playlist_id: number }> => {
    const data = await apiRequest("create_user_playlist", {
      user_id: userId,
      name,
    });
    return extractObject(data) as unknown as {
      msg: string;
      success: string | number;
      playlist_id: number;
    };
  },

  renameUserPlaylist: async (
    userId: string,
    playlistId: number,
    name: string
  ): Promise<{ msg: string; success: string | number }> => {
    const data = await apiRequest("rename_user_playlist", {
      user_id: userId,
      playlist_id: playlistId,
      name,
    });
    return extractObject(data) as unknown as { msg: string; success: string | number };
  },

  deleteUserPlaylist: async (
    userId: string,
    playlistId: number
  ): Promise<{ msg: string; success: string | number }> => {
    const data = await apiRequest("delete_user_playlist", {
      user_id: userId,
      playlist_id: playlistId,
    });
    return extractObject(data) as unknown as { msg: string; success: string | number };
  },

  addUserPlaylistSongs: async (
    userId: string,
    playlistId: number,
    songIds: number[]
  ): Promise<{ msg: string; success: string | number; added?: number }> => {
    const data = await apiRequest("add_user_playlist_songs", {
      user_id: userId,
      playlist_id: playlistId,
      song_ids: songIds,
    });
    return extractObject(data) as unknown as {
      msg: string;
      success: string | number;
      added?: number;
    };
  },

  removeUserPlaylistSong: async (
    userId: string,
    playlistId: number,
    songId: number
  ): Promise<{ msg: string; success: string | number }> => {
    const data = await apiRequest("remove_user_playlist_song", {
      user_id: userId,
      playlist_id: playlistId,
      song_id: songId,
    });
    return extractObject(data) as unknown as { msg: string; success: string | number };
  },

  reorderUserPlaylist: async (
    userId: string,
    playlistId: number,
    order: number[]
  ): Promise<{ msg: string; success: string | number }> => {
    const data = await apiRequest("reorder_user_playlist", {
      user_id: userId,
      playlist_id: playlistId,
      order,
    });
    return extractObject(data) as unknown as { msg: string; success: string | number };
  },

  // ---------- Rating / Reports ----------
  rateSong: async (
    postId: number,
    userId: string,
    rate: number
  ): Promise<{ msg: string; success: string; total_rate: number; rate_avg: number }> => {
    const data = await apiRequest("song_rating", {
      post_id: postId,
      user_id: userId,
      rate,
    });
    return extractObject(data) as unknown as {
      msg: string;
      success: string;
      total_rate: number;
      rate_avg: number;
    };
  },

  reportSong: async (
    songId: number,
    userId: string,
    report: string
  ): Promise<{ msg: string; success: string }> => {
    const data = await apiRequest("song_report", {
      song_id: songId,
      user_id: userId,
      report,
    });
    return extractObject(data) as unknown as { msg: string; success: string };
  },

  suggestSong: async (
    userId: string,
    songTitle: string,
    message: string
  ): Promise<{ msg: string; success: string | number }> => {
    const data = await apiRequest("song_suggest", {
      user_id: userId,
      song_title: songTitle,
      message,
    });
    const result = extractObject(data) as unknown as {
      msg: string;
      success: string | number;
    };
    if (Number(result.success) !== 1) {
      throw new Error(result.msg || "Could not submit your bhajan suggestion");
    }
    return result;
  },

  // ---------- Push device tokens (FCM / APNs) ----------
  savePushToken: async (
    userId: string,
    token: string,
    platform: "android" | "ios"
  ): Promise<{ msg: string; success: string }> => {
    const data = await apiRequest("save_push_token", {
      user_id: userId,
      push_token: token,
      platform,
    });
    const result = extractObject(data) as unknown as { msg: string; success: string };
    if (Number(result.success) !== 1) {
      throw new Error(result.msg || "Could not register this device for notifications");
    }
    return result;
  },

  /** Remove this device before revoking the session on logout. */
  deletePushToken: async (
    userId: string,
    token: string
  ): Promise<{ msg: string; success: string }> => {
    const data = await apiRequest("delete_push_token", {
      user_id: userId,
      push_token: token,
    });
    return extractObject(data) as unknown as { msg: string; success: string };
  },
};
