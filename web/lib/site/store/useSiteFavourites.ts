/**
 * Known-favourite song ids.
 *
 * The heart has to render "filled" from the mini player, the full player and
 * any list — but `get_favourite_post` is paginated at 10, so no single cached
 * page can answer "is THIS song liked?". This store therefore merges:
 *  - every favourites page that lands in the React Query cache (seeded by
 *    `useSyncFavourites` in lib/site/queries.ts), and
 *  - every toggle, applied optimistically in `useToggleFavourite`.
 *
 * Result: the heart flips the instant you tap it on any screen, and stays
 * filled after a reload once the favourites page has loaded.
 */

import { create } from "zustand";

interface SiteFavouritesState {
  /** Song ids the client currently believes are liked. */
  ids: number[];
  /** Toggle one song on/off after the backend confirmed the change. */
  mark: (songId: number, favourite: boolean) => void;
  /** Merge ids read from a `get_favourite_post` page. */
  seed: (ids: number[]) => void;
  /** Drop everything (sign-out). */
  clear: () => void;
}

export const useSiteFavourites = create<SiteFavouritesState>()((set) => ({
  ids: [],
  mark: (songId, favourite) =>
    set((state) => ({
      ids: favourite
        ? state.ids.includes(songId)
          ? state.ids
          : [...state.ids, songId]
        : state.ids.filter((id) => id !== songId),
    })),
  seed: (ids) =>
    set((state) => {
      if (ids.length === 0) return state;
      const merged = state.ids.slice();
      for (const id of ids) {
        if (!merged.includes(id)) merged.push(id);
      }
      return { ids: merged };
    }),
  clear: () => set({ ids: [] }),
}));

/** Non-reactive read for mutation callbacks. */
export function isFavourite(songId: number): boolean {
  return useSiteFavourites.getState().ids.includes(songId);
}

/** Extract numeric song ids from an API page (skips unparseable rows). */
export function toSongIds(rows: { id?: string | number }[]): number[] {
  const ids: number[] = [];
  for (const row of rows) {
    const id = Number(row.id);
    if (Number.isFinite(id)) ids.push(id);
  }
  return ids;
}
