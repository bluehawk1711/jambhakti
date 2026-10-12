/**
 * User-created playlists — persisted locally (localStorage), the web twin of
 * the mobile app's local SQLite playlists (mobile/lib/db/database.ts).
 *
 * Editorial playlists stay server-side (usePlaylists / usePlaylistSongs);
 * ones the listener creates here live on the device, exactly like the app.
 * id scheme: "u-<timestamp>" so /playlist/[id] can tell them apart from the
 * numeric editorial pids.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { PlayableTrack } from "@/lib/site/types";

export interface UserPlaylist {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Full playable copies — enough to render rows and queue playback. */
  tracks: PlayableTrack[];
}

interface SitePlaylistsState {
  playlists: UserPlaylist[];
  /** Create an empty (or pre-filled) playlist; returns the new id. */
  create: (name: string, tracks?: PlayableTrack[]) => string;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  /** Append tracks (deduped by song id); returns how many were added. */
  addTracks: (id: string, tracks: PlayableTrack[]) => number;
  removeTrack: (id: string, songId: number) => void;
}

function normaliseName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export const useSitePlaylists = create<SitePlaylistsState>()(
  persist(
    (set) => ({
      playlists: [],

      create: (name, tracks = []) => {
        const id = `u-${Date.now().toString(36)}${Math.random()
          .toString(36)
          .slice(2, 6)}`;
        const now = Date.now();
        const playlist: UserPlaylist = {
          id,
          name: normaliseName(name) || "My playlist",
          createdAt: now,
          updatedAt: now,
          tracks: dedupe(tracks),
        };
        // Newest first — sidebar and library lead with fresh playlists.
        set((state) => ({ playlists: [playlist, ...state.playlists] }));
        return id;
      },

      rename: (id, name) =>
        set((state) => ({
          playlists: state.playlists.map((playlist) =>
            playlist.id === id
              ? {
                  ...playlist,
                  name: normaliseName(name) || playlist.name,
                  updatedAt: Date.now(),
                }
              : playlist,
          ),
        })),

      remove: (id) =>
        set((state) => ({
          playlists: state.playlists.filter(
            (playlist) => playlist.id !== id,
          ),
        })),

      addTracks: (id, tracks) => {
        let added = 0;
        set((state) => ({
          playlists: state.playlists.map((playlist) => {
            if (playlist.id !== id) return playlist;
            const known = new Set(playlist.tracks.map((t) => t.id));
            const fresh = tracks.filter((track) => !known.has(track.id));
            added = fresh.length;
            if (fresh.length === 0) return playlist;
            return {
              ...playlist,
              tracks: [...playlist.tracks, ...fresh],
              updatedAt: Date.now(),
            };
          }),
        }));
        return added;
      },

      removeTrack: (id, songId) =>
        set((state) => ({
          playlists: state.playlists.map((playlist) =>
            playlist.id === id
              ? {
                  ...playlist,
                  tracks: playlist.tracks.filter((t) => t.id !== songId),
                  updatedAt: Date.now(),
                }
              : playlist,
          ),
        })),
    }),
    { name: "jambhakti_site_playlists" },
  ),
);

/** Non-reactive reads for callbacks. */
export const getSitePlaylists = () => useSitePlaylists.getState();

/** First-4-art collage source for cards/heroes (parity with PlaylistArt). */
export function playlistCover(playlist: UserPlaylist): string {
  return playlist.tracks[0]?.artwork ?? "";
}

function dedupe(tracks: PlayableTrack[]): PlayableTrack[] {
  const seen = new Set<number>();
  return tracks.filter((track) => {
    if (seen.has(track.id)) return false;
    seen.add(track.id);
    return true;
  });
}
