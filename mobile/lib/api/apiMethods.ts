import { apiRequest, extractSongsFromResponse } from "./api";

export const api = {
  getHome: async (userId: string) => {
    const data = await apiRequest("home", { user_id: userId });
    return extractSongsFromResponse(data);
  },

  getCategories: async (userId: string) => {
    const data = await apiRequest("categories", { user_id: userId });
    return extractSongsFromResponse(data);
  },

  getCategorySongs: async (categoryId: number, userId: string) => {
    const data = await apiRequest("category_songs", {
      category_id: categoryId,
      user_id: userId,
    });
    return extractSongsFromResponse(data);
  },

  searchSongs: async (query: string, userId?: string) => {
    const data = await apiRequest("search", {
      query,
      user_id: userId || "",
    });
    return extractSongsFromResponse(data);
  },

  getSongDetails: async (songId: number, userId?: string) => {
    const data = await apiRequest("song_details", {
      song_id: songId,
      user_id: userId || "",
    });
    return data;
  },

  getAlbumSongs: async (albumName: string, userId?: string) => {
    const data = await apiRequest("album_songs", {
      album_name: albumName,
      user_id: userId || "",
    });
    return extractSongsFromResponse(data);
  },

  getArtistSongs: async (artistName: string, userId?: string) => {
    const data = await apiRequest("artist_songs", {
      artist_name: artistName,
      user_id: userId || "",
    });
    return extractSongsFromResponse(data);
  },

  getTrending: async (userId: string) => {
    const data = await apiRequest("trending", { user_id: userId });
    return extractSongsFromResponse(data);
  },

  getRecent: async (userId: string) => {
    const data = await apiRequest("recent", { user_id: userId });
    return extractSongsFromResponse(data);
  },

  addFavorite: async (userId: string, songId: number) => {
    return apiRequest("add_favorite", { user_id: userId, song_id: songId });
  },

  removeFavorite: async (userId: string, songId: number) => {
    return apiRequest("remove_favorite", {
      user_id: userId,
      song_id: songId,
    });
  },

  getFavorites: async (userId: string) => {
    const data = await apiRequest("favorites", { user_id: userId });
    return extractSongsFromResponse(data);
  },

  register: async (name: string, email: string, password: string) => {
    return apiRequest("register", { name, email, password });
  },

  login: async (email: string, password: string) => {
    return apiRequest("login", { email, password });
  },

  forgotPassword: async (email: string) => {
    return apiRequest("forgot_pass", { email });
  },

  updateProfile: async (
    userId: string,
    name: string,
    email: string,
    password?: string
  ) => {
    return apiRequest("update_profile", {
      user_id: userId,
      name,
      email,
      password: password || "",
    });
  },

  sendPushToken: async (userId: string, pushToken: string) => {
    return apiRequest("send_push_token", {
      user_id: userId,
      push_token: pushToken,
    });
  },

  getAppDetails: async () => {
    return apiRequest("app_details");
  },
};
