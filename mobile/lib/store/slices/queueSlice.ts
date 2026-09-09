import type { StateCreator } from 'zustand';
import type { RootStore } from '../usePlayerStore';

export interface QueueItem {
  id: string;
  apiId?: number;
  title: string;
  artist: string;
  uri: string;
  coverArt?: string;
  duration?: number;
  category?: string;
  categoryName?: string;
  isFavorite?: boolean;
}

export interface QueueSlice {
  queue: {
    tracks: QueueItem[];
    currentIndex: number;
  };
  setQueue: (tracks: QueueItem[], startIndex?: number) => void;
  addToQueue: (tracks: QueueItem[]) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  skipToNext: () => void;
  skipToPrevious: () => void;
  jumpTo: (index: number) => void;
  getCurrentTrack: () => QueueItem | null;
  hasNext: () => boolean;
  hasPrevious: () => boolean;
}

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

  setQueue: (tracks, startIndex = 0) =>
    set((draft) => {
      draft.queue.tracks = tracks;
      draft.queue.currentIndex = startIndex;
    }),

  addToQueue: (tracks) =>
    set((draft) => {
      draft.queue.tracks.push(...tracks);
    }),

  removeFromQueue: (index) =>
    set((draft) => {
      draft.queue.tracks.splice(index, 1);
      if (draft.queue.currentIndex >= index && draft.queue.currentIndex > 0) {
        draft.queue.currentIndex--;
      }
      if (draft.queue.currentIndex >= draft.queue.tracks.length) {
        draft.queue.currentIndex = Math.max(0, draft.queue.tracks.length - 1);
      }
    }),

  clearQueue: () =>
    set((draft) => {
      draft.queue.tracks = [];
      draft.queue.currentIndex = 0;
    }),

  skipToNext: () => {
    const { queue, settings } = get();
    const { shuffle, repeatMode } = settings;

    if (queue.tracks.length === 0) return;

    let nextIndex: number;

    if (shuffle) {
      if (queue.tracks.length === 1) {
        nextIndex = 0;
      } else {
        do {
          nextIndex = Math.floor(Math.random() * queue.tracks.length);
        } while (nextIndex === queue.currentIndex);
      }
    } else {
      nextIndex = queue.currentIndex + 1;
      if (nextIndex >= queue.tracks.length) {
        if (repeatMode === 'all') {
          nextIndex = 0;
        } else {
          set((draft) => {
            draft.playback.state = 'ended';
          });
          return;
        }
      }
    }

    set((draft) => {
      draft.queue.currentIndex = nextIndex;
    });
  },

  skipToPrevious: () => {
    const { queue, playback } = get();

    if (queue.tracks.length === 0) return;

    if (playback.position > 3) {
      set((draft) => {
        draft.playback.position = 0;
      });
      return;
    }

    const prevIndex = Math.max(0, queue.currentIndex - 1);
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
    if (settings.repeatMode === 'all' || settings.repeatMode === 'one') return true;
    return queue.currentIndex < queue.tracks.length - 1;
  },

  hasPrevious: () => {
    const { queue } = get();
    return queue.currentIndex > 0 || get().playback.position > 3;
  },
});