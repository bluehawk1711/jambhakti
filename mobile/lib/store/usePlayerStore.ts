import type { Song } from '@/types/song';
import { create } from 'zustand';
import { devtools, persist, type PersistStorage, type StorageValue } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createPlaybackSlice, type PlaybackSlice } from './slices/playbackSlice';
import { createQueueSlice, type QueueSlice, type QueueItem } from './slices/queueSlice';
import { createSettingsSlice, type SettingsSlice } from './slices/settingsSlice';

export type RootStore = PlaybackSlice & QueueSlice & SettingsSlice;

function songToQueueItem(song: Song, index?: number): QueueItem {
  return {
    id: song.id || `song_${index ?? Date.now()}`,
    apiId: song.apiId,
    title: song.title,
    artist: song.artist,
    uri: song.localUri || song.streamUrl || song.uri,
    streamUrl:
      song.streamUrl ||
      (song.uri.startsWith('jb-private-audio:') ? undefined : song.uri),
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
    /**
     * Restored as 'paused' (never 'playing'): the audio engine is not
     * rehydrated, so the UI must show a resumable track — not 'stopped' —
     * and togglePlay() re-loads it from disk.
     */
    state: 'paused';
    position: number;
    duration: number;
    rate: number;
    volume: number;
    error: null;
  };
};

/**
 * Position is rounded down to this many seconds before persisting: the store
 * ticks position ~4x/sec while playing, and writing the whole queue JSON at
 * that rate would hammer AsyncStorage. Resume accuracy stays within a beat.
 */
const POSITION_PERSIST_GRANULARITY = 5;

/** Upgrade installs from the former floating default to the docked default. */
function migrateTabBarDefault(
  state: Record<string, unknown>,
  version: number,
): Record<string, unknown> {
  if (version >= 4) return state;

  const savedSettings = state.settings;
  if (!savedSettings || typeof savedSettings !== 'object' || Array.isArray(savedSettings)) {
    return state;
  }

  const settings = savedSettings as Record<string, unknown>;
  if (settings.tabBarStyle !== 'floating') return state;

  return {
    ...state,
    settings: { ...settings, tabBarStyle: 'docked' },
  };
}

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

/**
 * Queue items carry lyrics for the player sheet. Persisting lyrics for every
 * track meant stringifying hundreds of KB on each store write (position ticks
 * included), so only the current track keeps them in the snapshot — that is
 * the only one whose lyrics can be shown before it is re-fetched.
 */
function queueForPersistence(queue: RootStore['queue']): RootStore['queue'] {
  return {
    ...queue,
    tracks: queue.tracks.map((track, index) =>
      index === queue.currentIndex ? track : { ...track, lyrics: undefined }
    ),
  };
}

export const usePlayerStore = create<RootStore>()(
  persist(
    devtools(
      immer((...args) => ({
        ...createPlaybackSlice(...args),
        ...createQueueSlice(...args),
        ...createSettingsSlice(...args),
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
        queue: queueForPersistence(state.queue),
        settings: state.settings,
        playback: {
          // Never persist 'playing' — nothing is playing after a relaunch.
          state: 'paused' as const,
          position:
            Math.floor(state.playback.position / POSITION_PERSIST_GRANULARITY) *
            POSITION_PERSIST_GRANULARITY,
          duration: state.playback.duration,
          rate: state.playback.rate,
          volume: state.playback.volume,
          error: null,
        },
      }),
      version: 4,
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

          return migrateTabBarDefault({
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
              state: 'paused' as const,
              position: 0,
              // Seed the duration from the restored track so the scrubber
              // doesn't show -0:00 before the first status update.
              duration: tracks[currentIndex >= 0 ? currentIndex : 0]?.duration ?? 0,
              rate: 1,
              volume: legacy.volume ?? 1,
              error: null,
            },
          }, version) as unknown as PersistedPlayerPartial;
        }

        if (version < 3) {
          // v2 persisted playback as state 'idle' with duration/position 0 —
          // the source of the "-0:00 / stopped" display after relaunch.
          // Nothing recoverable there beyond the queue, so mark it paused.
          return migrateTabBarDefault({
            ...state,
            playback: {
              state: 'paused',
              position: 0,
              duration: 0,
              rate: 1,
              volume: (state.playback as PersistedPlayerPartial['playback'] | undefined)?.volume ?? 1,
              error: null,
            },
          }, version) as unknown as PersistedPlayerPartial;
        }

        return migrateTabBarDefault(state, version) as unknown as PersistedPlayerPartial;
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
