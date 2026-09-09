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

  toggleRepeat: () =>
    set((draft) => {
      const modes: RepeatMode[] = ['off', 'all', 'one'];
      const currentIndex = modes.indexOf(draft.settings.repeatMode);
      draft.settings.repeatMode = modes[(currentIndex + 1) % modes.length];
    }),

  toggleShuffle: () =>
    set((draft) => {
      draft.settings.shuffle = !draft.settings.shuffle;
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
