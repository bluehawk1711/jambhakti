import type { StateCreator } from 'zustand';
import type { RootStore } from '../usePlayerStore';

export type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'ended';

export interface PlaybackSlice {
  playback: {
    state: PlaybackState;
    position: number;
    duration: number;
    rate: number;
    volume: number;
  };
  setPlaybackState: (state: PlaybackState) => void;
  setPosition: (position: number) => void;
  setDuration: (duration: number) => void;
  setRate: (rate: number) => void;
  setVolume: (volume: number) => void;
}

export const createPlaybackSlice: StateCreator<
  RootStore,
  [['zustand/immer', never]],
  [],
  PlaybackSlice
> = (set) => ({
  playback: {
    state: 'idle',
    position: 0,
    duration: 0,
    rate: 1,
    volume: 1,
  },

  setPlaybackState: (state) =>
    set((draft) => {
      draft.playback.state = state;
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
