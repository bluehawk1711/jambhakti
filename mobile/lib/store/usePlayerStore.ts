import { Song } from '@/types/song';
import { create } from 'zustand';
import { devtools, persist, type PersistStorage, type StorageValue } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createPlaybackSlice, type PlaybackSlice } from './slices/playbackSlice';
import { createQueueSlice, type QueueSlice, type QueueItem } from './slices/queueSlice';
import { createSettingsSlice, type SettingsSlice } from './slices/settingsSlice';

export interface CompatSlice {
  playSong: (song: Song, queue?: Song[]) => void;
  togglePlayPause: () => void;
  seekTo: (position: number) => void;
  next: () => void;
  previous: () => void;
}

export type RootStore = PlaybackSlice & QueueSlice & SettingsSlice & CompatSlice;

function songToQueueItem(song: Song, index?: number): QueueItem {
  return {
    id: song.id || `song_${index ?? Date.now()}`,
    apiId: song.apiId,
    title: song.title,
    artist: song.artist,
    uri: song.localUri || song.streamUrl || song.uri,
    coverArt: song.coverArt || song.thumbnailUrl,
    duration: song.duration,
    category: song.category,
    categoryName: song.categoryName,
    isFavorite: song.isFavorite,
  };
}

function songsToQueueItems(songs: Song[]): QueueItem[] {
  return songs.map((s, i) => songToQueueItem(s, i));
}

type PersistedPlayerPartial = {
  queue: RootStore['queue'];
  settings: RootStore['settings'];
  playback: {
    state: 'idle';
    position: number;
    duration: number;
    rate: number;
    volume: number;
  };
};

/**
 * PersistStorage that JSON-serializes once and skips writes whose serialized
 * payload is unchanged. Zustand's persist calls setItem on every store update;
 * position ticks serialize identically, so they no longer hit AsyncStorage.
 */
const playerPersistStorage: PersistStorage<PersistedPlayerPartial> = (() => {
  let lastSerialized: string | null = null;
  return {
    getItem: async (name) => {
      const str = await AsyncStorage.getItem(name);
      return str ? (JSON.parse(str) as StorageValue<PersistedPlayerPartial>) : null;
    },
    setItem: async (name, value) => {
      const str = JSON.stringify(value);
      if (str === lastSerialized) return;
      lastSerialized = str;
      await AsyncStorage.setItem(name, str);
    },
    removeItem: (name) => AsyncStorage.removeItem(name),
  };
})();

const createCompatSlice: (
  ...args: Parameters<typeof createPlaybackSlice>
) => CompatSlice = (set, get) => ({
  playSong: (song: Song, queue?: Song[]) => {
    const items = queue ? songsToQueueItems(queue) : [songToQueueItem(song)];
    const targetIndex = items.findIndex((t) => t.id === (song.id || items[0]?.id));

    get().setQueue(items, targetIndex >= 0 ? targetIndex : 0);
    get().setPlaybackState('loading');
  },

  togglePlayPause: () => {
    const { state } = get().playback;
    if (state === 'playing') {
      get().setPlaybackState('paused');
    } else if (state === 'paused' || state === 'ended') {
      get().setPlaybackState('playing');
    }
  },

  seekTo: (position: number) => {
    get().setPosition(position);
  },

  next: () => {
    get().skipToNext();
  },

  previous: () => {
    get().skipToPrevious();
  },
});

export const usePlayerStore = create<RootStore>()(
  persist(
    devtools(
      immer((...args) => ({
        ...createPlaybackSlice(...args),
        ...createQueueSlice(...args),
        ...createSettingsSlice(...args),
        ...createCompatSlice(...args),
      })),
      { name: 'PlayerStore', enabled: __DEV__ }
    ),
    {
      name: 'player-storage',
      // Dedupe storage: persist fires on EVERY store change including ~4x/sec
      // position ticks. Skipping identical JSON writes removes the redundant
      // JSON.stringify + AsyncStorage.setItem round-trip (battery + jank fix).
      storage: playerPersistStorage,
      partialize: (state) => ({
        queue: state.queue,
        settings: state.settings,
        playback: {
          state: 'idle' as const,
          position: 0,
          duration: 0,
          rate: 1,
          volume: state.playback.volume,
        },
      }),
      version: 2,
      migrate: (persisted: unknown, version: number) => {
        const state = persisted as Record<string, unknown>;

        if (version < 2) {
          const legacy = state as {
            currentSong?: Song;
            queue?: Song[];
            repeat?: string;
            shuffle?: boolean;
            volume?: number;
          };

          const tracks: QueueItem[] = legacy.queue
            ? songsToQueueItems(legacy.queue)
            : [];
          const currentIndex = legacy.currentSong
            ? tracks.findIndex((t) => t.id === legacy.currentSong?.id)
            : 0;

          return {
            queue: {
              tracks,
              currentIndex: currentIndex >= 0 ? currentIndex : 0,
            },
            settings: {
              repeatMode: legacy.repeat || 'off',
              shuffle: legacy.shuffle || false,
              sleepTimer: null,
            },
            playback: {
              state: 'idle',
              position: 0,
              duration: 0,
              rate: 1,
              volume: legacy.volume ?? 1,
            },
          } as unknown as PersistedPlayerPartial;
        }

        return state as unknown as PersistedPlayerPartial;
      },
    }
  )
);

export function addToQueue(songs: Song[]): void {
  const store = usePlayerStore.getState();
  const items = songs.map((s, i) => songToQueueItem(s, i));
  store.addToQueue(items);
}

export function playNext(songs: Song[]): void {
  const store = usePlayerStore.getState();
  const items = songs.map((s, i) => songToQueueItem(s, i));
  const current = store.getCurrentTrack();
  if (!current) {
    store.setQueue(items, 0);
    store.setPlaybackState('loading');
    return;
  }
  const currentIndex = store.queue.currentIndex;
  const newTracks = [
    ...store.queue.tracks.slice(0, currentIndex + 1),
    ...items,
    ...store.queue.tracks.slice(currentIndex + 1),
  ];
  store.setQueue(newTracks, currentIndex);
}

export function getCurrentTrack(): QueueItem | null {
  return usePlayerStore.getState().getCurrentTrack();
}

export function hasNext(): boolean {
  return usePlayerStore.getState().hasNext();
}

export function hasPrevious(): boolean {
  return usePlayerStore.getState().hasPrevious();
}
