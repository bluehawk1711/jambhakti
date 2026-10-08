/**
 * Recent plays — the web mirror of mobile's SQLite getRecentPlays().
 *
 * Persisted to localStorage (max 50, newest first, de-duplicated by track
 * id). Written from useSitePlayer.start() every time a track actually
 * begins, so the /recent page and the home quick link stay honest.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { PlayableTrack } from "@/lib/site/types";

const MAX_RECENT = 50;

interface SiteRecentState {
  tracks: PlayableTrack[];
  /** Newest first; re-plays bubble to the top instead of duplicating. */
  push: (track: PlayableTrack) => void;
  clear: () => void;
}

export const useSiteRecent = create<SiteRecentState>()(
  persist(
    (set) => ({
      tracks: [],
      push: (track) =>
        set((state) => {
          const rest = state.tracks.filter((t) => t.id !== track.id);
          return { tracks: [track, ...rest].slice(0, MAX_RECENT) };
        }),
      clear: () => set({ tracks: [] }),
    }),
    {
      name: "jambhakti_site_recent",
      partialize: (state) => ({ tracks: state.tracks }),
    },
  ),
);
