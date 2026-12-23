import type { StateCreator } from 'zustand';
import type { RootStore } from '../usePlayerStore';

export interface QueueItem {
  id: string;
  apiId?: number;
  title: string;
  artist: string;
  uri: string;
  /** Original network stream, kept as recovery if a saved copy is removed. */
  streamUrl?: string;
  coverArt?: string;
  duration?: number;
  category?: string;
  categoryName?: string;
  isFavorite?: boolean;
  /** Plain-text lyrics for the player's preview/sheet. */
  lyrics?: string;
}

export interface QueueSlice {
  queue: {
    tracks: QueueItem[];
    currentIndex: number;
  };
  setQueue: (tracks: QueueItem[], startIndex?: number) => void;
  addToQueue: (tracks: QueueItem[]) => void;
  removeFromQueue: (index: number) => void;
  /** Reorder: move the track at `from` so it sits at `to`. */
  moveTrack: (from: number, to: number) => void;
  /**
   * Rebuild the queue from a drag result: `order[newPosition] = oldIndex`.
   * Keeps the same *track* current (its old index → its new position).
   */
  reorderQueue: (order: number[]) => void;
  /** Move the track at `index` so it plays immediately after the current one. */
  playNextInQueue: (index: number) => void;
  clearQueue: () => void;
  skipToNext: () => void;
  skipToPrevious: () => void;
  jumpTo: (index: number) => void;
  getCurrentTrack: () => QueueItem | null;
  hasNext: () => boolean;
  hasPrevious: () => boolean;
}

/**
 * Indices visited while shuffling, most-recent last. Kept out of the store
 * (module closure) on purpose: it is a navigation affordance, not persisted
 * state, so it never needs a persist migration.
 */
let shuffleHistory: number[] = [];
export const resetShuffleHistory = (): void => {
  shuffleHistory = [];
};

/** Seconds into a track after which "previous" restarts it instead of skipping. */
export const PREVIOUS_RESTART_THRESHOLD = 3;

export const createQueueSlice: StateCreator<
  RootStore,
  [['zustand/immer', never]],
  [],
  QueueSlice
> = (set, get) => ({
  queue: {
    tracks: [],
    currentIndex: 0,
  },

  setQueue: (tracks, startIndex = 0) => {
    resetShuffleHistory();
    set((draft) => {
      draft.queue.tracks = tracks;
      draft.queue.currentIndex = startIndex;
    });
  },

  addToQueue: (tracks) =>
    set((draft) => {
      draft.queue.tracks.push(...tracks);
    }),

  removeFromQueue: (index) => {
    // Track positions shift, so any recorded shuffle path is no longer valid.
    resetShuffleHistory();
    set((draft) => {
      draft.queue.tracks.splice(index, 1);
      if (draft.queue.currentIndex >= index && draft.queue.currentIndex > 0) {
        draft.queue.currentIndex--;
      }
      if (draft.queue.currentIndex >= draft.queue.tracks.length) {
        draft.queue.currentIndex = Math.max(0, draft.queue.tracks.length - 1);
      }
    });
  },

  moveTrack: (from, to) => {
    const length = get().queue.tracks.length;
    if (from === to || from < 0 || to < 0 || from >= length || to >= length) return;

    resetShuffleHistory();
    set((draft) => {
      const { tracks } = draft.queue;
      const current = draft.queue.currentIndex;
      const [moved] = tracks.splice(from, 1);
      tracks.splice(to, 0, moved);
      // Keep the same *track* current while its position shifted.
      if (from === current) {
        draft.queue.currentIndex = to;
      } else if (from < current && to >= current) {
        draft.queue.currentIndex = current - 1;
      } else if (from > current && to <= current) {
        draft.queue.currentIndex = current + 1;
      }
    });
  },

  reorderQueue: (order) => {
    const { tracks, currentIndex } = get().queue;
    if (!Array.isArray(order) || order.length !== tracks.length) return;

    // Validate the permutation before touching state — a partial order would
    // drop or duplicate tracks.
    const seen = new Set<number>();
    for (const oldIndex of order) {
      if (oldIndex < 0 || oldIndex >= tracks.length || seen.has(oldIndex)) return;
      seen.add(oldIndex);
    }

    // Where the current track ends up in the new order.
    const newCurrentIndex = order.indexOf(currentIndex);
    if (newCurrentIndex < 0) return;

    resetShuffleHistory();
    set((draft) => {
      draft.queue.tracks = order.map((oldIndex) => tracks[oldIndex]);
      draft.queue.currentIndex = newCurrentIndex;
    });
  },

  playNextInQueue: (index) => {
    const { tracks, currentIndex } = get().queue;
    if (index <= currentIndex || index >= tracks.length) return;
    // Already queued right after the current track — nothing to do.
    if (index === currentIndex + 1) return;

    resetShuffleHistory();
    set((draft) => {
      const [moved] = draft.queue.tracks.splice(index, 1);
      // `index` is always after the current track, so currentIndex is unaffected.
      draft.queue.tracks.splice(currentIndex + 1, 0, moved);
    });
  },

  clearQueue: () => {
    resetShuffleHistory();
    set((draft) => {
      draft.queue.tracks = [];
      draft.queue.currentIndex = 0;
    });
  },

  skipToNext: () => {
    const { queue, settings } = get();
    const { shuffle, repeatMode } = settings;

    if (queue.tracks.length === 0) return;

    let nextIndex: number;

    if (shuffle) {
      if (queue.tracks.length === 1) {
        nextIndex = 0;
      } else {
        // Select from the other N - 1 positions directly; a retry loop can
        // theoretically spin forever if the random source repeats one value.
        const candidate = Math.floor(Math.random() * (queue.tracks.length - 1));
        nextIndex = candidate >= queue.currentIndex ? candidate + 1 : candidate;
      }
      // Remember real track changes so "previous" can walk the shuffle path
      // back without filling history when a one-track queue repeats itself.
      if (nextIndex !== queue.currentIndex) shuffleHistory.push(queue.currentIndex);
    } else {
      nextIndex = queue.currentIndex + 1;
      if (nextIndex >= queue.tracks.length) {
        if (repeatMode === 'off') {
          // A boundary skip is a no-op. Natural completion is handled by the
          // playback controller so it can reset position and notify the UI.
          return;
        }
        // repeat 'all' and explicit skips under 'one' wrap to the start.
        nextIndex = 0;
      }
    }

    set((draft) => {
      draft.queue.currentIndex = nextIndex;
    });
  },

  skipToPrevious: () => {
    const { queue, playback, settings } = get();

    if (queue.tracks.length === 0) return;

    // Standard player behavior: deep into a track, "previous" restarts it.
    if (playback.position > PREVIOUS_RESTART_THRESHOLD) {
      set((draft) => {
        draft.playback.position = 0;
      });
      return;
    }

    // In shuffle mode, walk back the actually-played path, not the list order.
    if (settings.shuffle && shuffleHistory.length > 0) {
      const prevIndex = shuffleHistory.pop() as number;
      if (prevIndex >= 0 && prevIndex < queue.tracks.length) {
        set((draft) => {
          draft.queue.currentIndex = prevIndex;
        });
        return;
      }
    }

    const prevIndex =
      queue.currentIndex > 0
        ? queue.currentIndex - 1
        : settings.repeatMode === 'all'
          ? queue.tracks.length - 1
          : 0;
    set((draft) => {
      draft.queue.currentIndex = prevIndex;
    });
  },

  jumpTo: (index) => {
    const { queue } = get();
    if (index >= 0 && index < queue.tracks.length) {
      set((draft) => {
        draft.queue.currentIndex = index;
      });
    }
  },

  getCurrentTrack: () => {
    const { queue } = get();
    return queue.tracks[queue.currentIndex] || null;
  },

  hasNext: () => {
    const { queue, settings } = get();
    if (queue.tracks.length === 0) return false;
    if (settings.repeatMode === 'all' || settings.repeatMode === 'one') return true;
    if (settings.shuffle) return queue.tracks.length > 1;
    return queue.currentIndex < queue.tracks.length - 1;
  },

  hasPrevious: () => {
    const { queue, playback, settings } = get();
    if (queue.tracks.length === 0) return false;
    return (
      queue.currentIndex > 0 ||
      settings.repeatMode === 'all' ||
      (settings.repeatMode === 'one' && queue.tracks.length === 1) ||
      (settings.shuffle && shuffleHistory.length > 0) ||
      playback.position > PREVIOUS_RESTART_THRESHOLD
    );
  },
});
