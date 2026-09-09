import { api } from "@/lib/api/apiMethods";
import { adaptApiSong, adaptApiSongs } from "@/lib/api/apiAdapter";
import { Song } from "@/types/song";
import type {
  ApiAlbum,
  ApiArtist,
  ApiCategory,
  ApiPlaylist,
} from "@/types/api";
import { create } from "zustand";

interface ApiState {
  // Data
  homeBanners: {
    bid: number;
    title: string;
    subtitle: string;
    image: string;
    songs: Song[];
  }[];
  latestAlbums: ApiAlbum[];
  latestArtists: ApiArtist[];
  categories: ApiCategory[];
  categorySongs: Song[];
  allSongs: Song[];
  searchResults: Song[];
  favorites: Song[];
  playlists: ApiPlaylist[];

  // Status
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchHome: (userId?: string) => Promise<void>;
  fetchCategories: () => Promise<void>;
  fetchCategorySongs: (catId: number, userId?: string) => Promise<void>;
  fetchAllSongs: (page: number, userId?: string) => Promise<void>;
  searchSongs: (query: string, userId?: string) => Promise<void>;
  fetchFavorites: (userId: string) => Promise<void>;
  fetchPlaylists: () => Promise<void>;
  toggleFavorite: (song: Song, userId: string) => Promise<void>;
  clearError: () => void;
}

export const useApiStore = create<ApiState>((set, get) => ({
  homeBanners: [],
  latestAlbums: [],
  latestArtists: [],
  categories: [],
  categorySongs: [],
  allSongs: [],
  searchResults: [],
  favorites: [],
  playlists: [],
  isLoading: false,
  error: null,

  fetchHome: async (userId) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.getHome(userId);
      const banners = (data || []).map((banner) => ({
        bid: banner.bid,
        title: banner.banner_title,
        subtitle: banner.banner_sort_info,
        image: banner.banner_image,
        songs: adaptApiSongs(banner.songs_list || []),
      }));
      const [albums, artists, trending] = await Promise.all([
        api.getHomeLatestAlbums(userId),
        api.getHomeLatestArtists(userId),
        api.getHomeTrending(userId),
      ]);
      set({
        homeBanners: banners,
        latestAlbums: albums,
        latestArtists: artists,
        allSongs: adaptApiSongs(trending),
        isLoading: false,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to load home",
        isLoading: false,
      });
    }
  },

  fetchCategories: async () => {
    set({ isLoading: true, error: null });
    try {
      const categories = await api.getCategories(1);
      set({ categories, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to load categories",
        isLoading: false,
      });
    }
  },

  fetchCategorySongs: async (catId, userId) => {
    set({ isLoading: true, error: null });
    try {
      const raw = await api.getCategorySongs(catId, 1, userId);
      set({ categorySongs: adaptApiSongs(raw), isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to load songs",
        isLoading: false,
      });
    }
  },

  fetchAllSongs: async (page, userId) => {
    set({ isLoading: true, error: null });
    try {
      const raw = await api.getAllSongs(page, userId);
      set({ allSongs: adaptApiSongs(raw), isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to load songs",
        isLoading: false,
      });
    }
  },

  searchSongs: async (query, userId) => {
    set({ isLoading: true, error: null });
    try {
      const raw = await api.searchSongs(query, 1, userId);
      set({ searchResults: adaptApiSongs(raw), isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Search failed",
        isLoading: false,
      });
    }
  },

  fetchFavorites: async (userId) => {
    set({ isLoading: true, error: null });
    try {
      const raw = await api.getFavorites(userId);
      set({ favorites: adaptApiSongs(raw), isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to load favorites",
        isLoading: false,
      });
    }
  },

  fetchPlaylists: async () => {
    set({ isLoading: true, error: null });
    try {
      const playlists = await api.getPlaylists(1);
      set({ playlists, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to load playlists",
        isLoading: false,
      });
    }
  },

  toggleFavorite: async (song, userId) => {
    if (!song.apiId) return;
    // Optimistic update
    const wasFavorite = song.isFavorite === true;
    const updateList = (list: Song[]) =>
      list.map((s) =>
        s.apiId === song.apiId ? { ...s, isFavorite: !wasFavorite } : s
      );

    const prev = {
      allSongs: get().allSongs,
      searchResults: get().searchResults,
      favorites: get().favorites,
      categorySongs: get().categorySongs,
    };

    set((state) => ({
      allSongs: updateList(state.allSongs),
      searchResults: updateList(state.searchResults),
      categorySongs: updateList(state.categorySongs),
      favorites: wasFavorite
        ? state.favorites.filter((s) => s.apiId !== song.apiId)
        : [{ ...song, isFavorite: true }, ...state.favorites],
    }));

    try {
      await api.toggleFavorite(song.apiId, userId);
    } catch (error) {
      // Rollback on failure
      set(prev);
      set({
        error: error instanceof Error ? error.message : "Failed to update favorite",
      });
    }
  },

  clearError: () => set({ error: null }),
}));

// Re-export for convenience
export { adaptApiSong };
