import { api } from "@/lib/api/apiMethods";
import { adaptApiSongs } from "@/lib/api/apiAdapter";
import { Song } from "@/types/song";
import { create } from "zustand";

interface ApiState {
  homeData: Song[];
  categories: any[];
  categorySongs: Song[];
  searchResults: Song[];
  trending: Song[];
  favorites: Song[];
  isLoading: boolean;
  error: string | null;

  fetchHome: (userId: string) => Promise<void>;
  fetchCategories: (userId: string) => Promise<void>;
  fetchCategorySongs: (categoryId: number, userId: string) => Promise<void>;
  searchSongs: (query: string, userId?: string) => Promise<void>;
  fetchTrending: (userId: string) => Promise<void>;
  fetchFavorites: (userId: string) => Promise<void>;
  addFavorite: (userId: string, songId: number) => Promise<void>;
  removeFavorite: (userId: string, songId: number) => Promise<void>;
}

export const useApiStore = create<ApiState>((set, get) => ({
  homeData: [],
  categories: [],
  categorySongs: [],
  searchResults: [],
  trending: [],
  favorites: [],
  isLoading: false,
  error: null,

  fetchHome: async (userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const rawSongs = await api.getHome(userId);
      const songs = adaptApiSongs(rawSongs);
      set({ homeData: songs, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchCategories: async (userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.getCategories(userId);
      set({ categories: data, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchCategorySongs: async (categoryId: number, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const rawSongs = await api.getCategorySongs(categoryId, userId);
      const songs = adaptApiSongs(rawSongs);
      set({ categorySongs: songs, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  searchSongs: async (query: string, userId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const rawSongs = await api.searchSongs(query, userId);
      const songs = adaptApiSongs(rawSongs);
      set({ searchResults: songs, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchTrending: async (userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const rawSongs = await api.getTrending(userId);
      const songs = adaptApiSongs(rawSongs);
      set({ trending: songs, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchFavorites: async (userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const rawSongs = await api.getFavorites(userId);
      const songs = adaptApiSongs(rawSongs);
      set({ favorites: songs, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  addFavorite: async (userId: string, songId: number) => {
    try {
      await api.addFavorite(userId, songId);
      set((state) => ({
        favorites: state.favorites.map((s) =>
          s.apiId === songId ? { ...s, isFavorite: true } : s
        ),
      }));
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  removeFavorite: async (userId: string, songId: number) => {
    try {
      await api.removeFavorite(userId, songId);
      set((state) => ({
        favorites: state.favorites.filter((s) => s.apiId !== songId),
      }));
    } catch (error: any) {
      set({ error: error.message });
    }
  },
}));
