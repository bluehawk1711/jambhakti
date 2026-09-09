import { Song } from '@/types/song';
import { create } from 'zustand';
import { devtools, persist, createJSONStorage } from 'zustand/middleware';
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
      storage: createJSONStorage(() => AsyncStorage),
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
          } as unknown as RootStore;
        }

        return state as unknown as RootStore;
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
