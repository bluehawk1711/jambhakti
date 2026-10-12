/**
 * Site UI state — auth modal (with the pending play it must resume) and the
 * master ads switch. User-facing flags live here so pages never hold
 * one-off `useState` copies of the same truth.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { ADS_ENABLED } from "@/lib/site/config";
import type { PlayableTrack } from "@/lib/site/types";

/** A play request made while logged out — replayed after sign-in. */
export interface PendingPlay {
  track: PlayableTrack;
  queue: PlayableTrack[];
  queueIndex: number;
}

interface SiteUiState {
  /** Auth modal visibility (opened by the playback gate or topbar). */
  authOpen: boolean;
  /** Play to resume once the user signs in successfully. */
  pendingPlay: PendingPlay | null;
  /** Boolean toggle to quickly hide/show every ad slot. */
  adsEnabled: boolean;
  /** Mobile drawer for the main nav sidebar (toggled from the header). */
  navOpen: boolean;
  /** Phone tab bar slid out of view (scrolling down) — the player pill
   *  follows it so no floating gap is left behind. Not persisted. */
  tabHidden: boolean;

  openAuth: (pending?: PendingPlay | null) => void;
  closeAuth: () => void;
  /** Returns the pending play (and clears it) so it can be replayed. */
  takePendingPlay: () => PendingPlay | null;
  setAdsEnabled: (enabled: boolean) => void;
  openNav: () => void;
  closeNav: () => void;
  toggleNav: () => void;
  setTabHidden: (hidden: boolean) => void;
}

export const useSiteUi = create<SiteUiState>()(
  persist(
    (set, get) => ({
      authOpen: false,
      pendingPlay: null,
      adsEnabled: ADS_ENABLED,
      navOpen: false,
      tabHidden: false,

      openAuth: (pending) =>
        set(pending ? { authOpen: true, pendingPlay: pending } : { authOpen: true }),
      closeAuth: () => set({ authOpen: false, pendingPlay: null }),
      takePendingPlay: () => {
        const pending = get().pendingPlay;
        set({ pendingPlay: null, authOpen: false });
        return pending;
      },
      setAdsEnabled: (enabled) => set({ adsEnabled: enabled }),
      openNav: () => set({ navOpen: true }),
      closeNav: () => set({ navOpen: false }),
      toggleNav: () => set((state) => ({ navOpen: !state.navOpen })),
      setTabHidden: (hidden) => set({ tabHidden: hidden }),
    }),
    {
      name: "jambhakti_site_ui",
      // adsEnabled only — auth modal/pending play are session ephemeral, and
      // the env default must win on fresh deploys unless explicitly changed.
      partialize: (state) => ({ adsEnabled: state.adsEnabled }),
    },
  ),
);
