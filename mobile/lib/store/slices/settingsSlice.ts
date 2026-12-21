import type { StateCreator } from 'zustand';
import type { RootStore } from '../usePlayerStore';

export type RepeatMode = 'off' | 'all' | 'one';
export type TabBarStyle = 'floating' | 'docked';

export interface SettingsSlice {
  settings: {
    repeatMode: RepeatMode;
    shuffle: boolean;
    sleepTimer: { enabled: boolean; endsAt: number } | null;
    /**
     * UI pref: the mini player auto-expands when the tab bar hides on scroll.
     * Reads guard with `?? true` — persist's shallow merge replaces the whole
     * `settings` object, so installs persisted before this key existed would
     * otherwise see `undefined`.
     */
    autoExpandMiniPlayer: boolean;
    /** UI preference: conventional docked navigation or an optional floating pill. */
    tabBarStyle: TabBarStyle;
  };
  /** Toggle between 'off' and 'one' (loop the current song). */
  toggleRepeat: () => void;
  toggleShuffle: () => void;
  /** Explicit setters — "shuffle play" needs to force a mode, not flip it. */
  setShuffle: (shuffle: boolean) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  setSleepTimer: (durationMs: number) => void;
  clearSleepTimer: () => void;
  setAutoExpandMiniPlayer: (enabled: boolean) => void;
  setTabBarStyle: (style: TabBarStyle) => void;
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
    autoExpandMiniPlayer: true,
    tabBarStyle: 'docked',
  },

  // Shuffle and repeat are mutually exclusive: both active at once makes the
  // queue behavior ambiguous (random order AND wrapping look broken together),
  // so turning one on always turns the other off.

  // The repeat BUTTON is a binary off ↔ one toggle (loop the current song).
  // 'all' remains in the type for persisted legacy state and skip/hasNext
  // logic, but it's unreachable from the UI: a stored 'all' maps to 'one' on
  // the first tap instead of showing a mode the button no longer offers.
  toggleRepeat: () =>
    set((draft) => {
      draft.settings.repeatMode = draft.settings.repeatMode === 'one' ? 'off' : 'one';
      if (draft.settings.repeatMode !== 'off') draft.settings.shuffle = false;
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

  setAutoExpandMiniPlayer: (enabled) =>
    set((draft) => {
      draft.settings.autoExpandMiniPlayer = enabled;
    }),

  setTabBarStyle: (style) =>
    set((draft) => {
      draft.settings.tabBarStyle = style;
    }),
});
