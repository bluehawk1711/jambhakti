import type { StateCreator } from 'zustand';
import type { RootStore } from '../usePlayerStore';

export type RepeatMode = 'off' | 'all' | 'one';

export interface SettingsSlice {
  settings: {
    repeatMode: RepeatMode;
    shuffle: boolean;
    sleepTimer: { enabled: boolean; endsAt: number } | null;
  };
  toggleRepeat: () => void;
  toggleShuffle: () => void;
  /** Explicit setters — "shuffle play" needs to force a mode, not flip it. */
  setShuffle: (shuffle: boolean) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  setSleepTimer: (durationMs: number) => void;
  clearSleepTimer: () => void;
}

export const createSettingsSlice: StateCreator<
  RootStore,
  [['zustand/immer', never]],
  [],
  SettingsSlice
> = (set) => ({
  settings: {
    repeatMode: 'off',
    shuffle: false,
    sleepTimer: null,
  },

  // Shuffle and repeat are mutually exclusive: both active at once makes the
  // queue behavior ambiguous (random order AND wrapping look broken together),
  // so turning one on always turns the other off.

  toggleRepeat: () =>
    set((draft) => {
      const modes: RepeatMode[] = ['off', 'all', 'one'];
      const currentIndex = modes.indexOf(draft.settings.repeatMode);
      const next = modes[(currentIndex + 1) % modes.length];
      draft.settings.repeatMode = next;
      if (next !== 'off') draft.settings.shuffle = false;
    }),

  toggleShuffle: () =>
    set((draft) => {
      const next = !draft.settings.shuffle;
      draft.settings.shuffle = next;
      if (next) draft.settings.repeatMode = 'off';
    }),

  setShuffle: (shuffle) =>
    set((draft) => {
      draft.settings.shuffle = shuffle;
      if (shuffle) draft.settings.repeatMode = 'off';
    }),

  setRepeatMode: (mode) =>
    set((draft) => {
      draft.settings.repeatMode = mode;
      if (mode !== 'off') draft.settings.shuffle = false;
    }),

  setSleepTimer: (durationMs) =>
    set((draft) => {
      draft.settings.sleepTimer = {
        enabled: true,
        endsAt: Date.now() + durationMs,
      };
    }),

  clearSleepTimer: () =>
    set((draft) => {
      draft.settings.sleepTimer = null;
    }),
});
