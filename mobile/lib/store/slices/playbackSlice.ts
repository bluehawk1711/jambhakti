import type { StateCreator } from 'zustand';
import type { RootStore } from '../usePlayerStore';
import type { Song } from '@/types/song';
import type { QueueItem } from './queueSlice';
import { resetShuffleHistory } from './queueSlice';

export type PlaybackState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'ended'
  /** Playback failed (bad/expired stream, network loss). Retryable. */
  | 'error';

export interface PlaybackSlice {
  /** Transient intent counter; ordinary status/settings updates do not reload audio. */
  playRequestId: number;
  playback: {
    state: PlaybackState;
    position: number;
    duration: number;
    rate: number;
    volume: number;
    /** Human-readable reason when `state === 'error'`, else null. */
    error: string | null;
  };
  /**
   * Bridges the UI's Song shape to queue items and signals the playback
   * controller with a new request ID, while 'loading' drives the UI.
   * `startIndex` forces the queue position (shuffle play); when omitted the
   * index is inferred by matching the song's id inside `queue`.
   */
  playSong: (song: Song, queue?: Song[], startIndex?: number) => void;
  setPlaybackState: (state: PlaybackState) => void;
  /** `null` message → UI falls back to its localized generic error copy. */
  setPlaybackError: (message: string | null) => void;
  setPosition: (position: number) => void;
  setDuration: (duration: number) => void;
  setRate: (rate: number) => void;
  setVolume: (volume: number) => void;
}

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
    lyrics: song.lyrics,
  };
}

export const createPlaybackSlice: StateCreator<
  RootStore,
  [['zustand/immer', never]],
  [],
  PlaybackSlice
> = (set) => ({
  playRequestId: 0,
  playback: {
    state: 'idle',
    position: 0,
    duration: 0,
    rate: 1,
    volume: 1,
    error: null,
  },

  playSong: (song: Song, queue?: Song[], startIndex?: number) => {
    const items = queue ? queue.map((s, i) => songToQueueItem(s, i)) : [songToQueueItem(song)];
    // Explicit index wins (shuffle play): id matching can land on the wrong
    // track when the backend returns songs with duplicate/zero ids.
    const targetIndex =
      startIndex != null && startIndex >= 0 && startIndex < items.length
        ? startIndex
        : items.findIndex((t) => t.id === (song.id || items[0]?.id));

    // Queue + 'loading' in ONE set(): the old pair of set() calls notified
    // the playback subscriber twice, loading the audio twice per song tap
    // (two AudioPlayer source swaps back to back).
    resetShuffleHistory();
    set((draft) => {
      draft.playRequestId++;
      draft.queue.tracks = items;
      draft.queue.currentIndex = targetIndex >= 0 ? targetIndex : 0;
      draft.playback.state = 'loading';
      draft.playback.error = null;
      draft.playback.position = 0;
      draft.playback.duration = song.duration ?? 0;
    });
  },

  setPlaybackState: (state) =>
    set((draft) => {
      draft.playback.state = state;
      if (state !== 'error') draft.playback.error = null;
    }),

  setPlaybackError: (message) =>
    set((draft) => {
      draft.playback.state = 'error';
      draft.playback.error = message;
    }),

  setPosition: (position) =>
    set((draft) => {
      draft.playback.position = position;
    }),

  setDuration: (duration) =>
    set((draft) => {
      draft.playback.duration = duration;
    }),

  setRate: (rate) =>
    set((draft) => {
      draft.playback.rate = rate;
    }),

  setVolume: (volume) =>
    set((draft) => {
      draft.playback.volume = volume;
    }),
});
