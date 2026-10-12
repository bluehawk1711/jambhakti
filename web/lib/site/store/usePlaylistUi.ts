/**
 * Playlist dialog visibility — a tiny singleton so any row menu, kebab or
 * sidebar button can open "Create playlist" / "Add to playlist" without
 * threading props through the tree. The dialogs themselves mount once in
 * PlaylistUiHost (site shell).
 */

import { create } from "zustand";

import type { PlayableTrack } from "@/lib/site/types";

interface PlaylistUiState {
  /** Create-playlist dialog open. */
  createOpen: boolean;
  /** Tracks pending in the "add to playlist" dialog (empty = closed). */
  addToTracks: PlayableTrack[] | null;

  openCreate: () => void;
  closeCreate: () => void;
  openAddTo: (tracks: PlayableTrack[]) => void;
  closeAddTo: () => void;
}

export const usePlaylistUi = create<PlaylistUiState>()((set) => ({
  createOpen: false,
  addToTracks: null,

  openCreate: () => set({ createOpen: true }),
  closeCreate: () => set({ createOpen: false }),
  openAddTo: (tracks) => set({ addToTracks: tracks.length > 0 ? tracks : null }),
  closeAddTo: () => set({ addToTracks: null }),
}));

/** Non-reactive helper — "Add to playlist" from a menu item. */
export const openAddToPlaylist = (tracks: PlayableTrack[]) =>
  usePlaylistUi.getState().openAddTo(tracks);
