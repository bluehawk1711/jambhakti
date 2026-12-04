/**
 * Global player state — one queue, one current track, one audio element.
 *
 * The auth gate from the brief lives in play(): a guest pressing play gets the
 * auth modal + a PendingPlay that is replayed after sign-in. Audio itself is
 * driven by components/site/audio-engine.tsx (singleton <audio>), which reacts
 * to the flags set here — the store never touches the DOM.
 */

import { create } from "zustand";

import { getSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteRecent } from "@/lib/site/store/useSiteRecent";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import type { PlayableTrack } from "@/lib/site/types";

/** Repeat modes — "one" restarts the current track on ended. */
export type RepeatMode = "off" | "all" | "one";

interface SitePlayerState {
  queue: PlayableTrack[];
  index: number;
  isPlaying: boolean;
  /** Media element position (seconds) — updated by the audio engine. */
  currentTime: number;
  /** Track duration (seconds) — 0 until metadata loads. */
  duration: number;
  /** Incremented on every seek request so the engine reacts idempotently. */
  seekRequest: number;
  seekTarget: number;
  /** Shuffle picks a random next track; repeat cycles off → all → one. */
  shuffle: boolean;
  repeat: RepeatMode;

  /** Auth-gated: guests open the auth modal instead of playing. */
  play: (track: PlayableTrack, queue?: PlayableTrack[], queueIndex?: number) => void;
  /** Play without re-checking auth (called by the auth modal's resume). */
  playTrusted: (track: PlayableTrack, queue: PlayableTrack[], queueIndex: number) => void;
  /** Append after the current track (AuraBeats "Add to queue"). */
  addToQueue: (track: PlayableTrack) => void;
  /** Insert directly after the current track (AuraBeats "Play next"). */
  playNext: (track: PlayableTrack) => void;
  moveQueueTrack: (from: number, to: number, expectedQueue: PlayableTrack[]) => void;
  toggle: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  seekTo: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  /** Close the player: stop audio and clear the queue (✕ on /player). */
  stop: () => void;

  /** Audio engine callbacks. */
  setProgress: (currentTime: number, duration: number) => void;
  setEnded: () => void;
  setFailed: () => void;
}

function normalizeIndex(
  queue: PlayableTrack[],
  requested: number | undefined,
  trackId: number,
): number {
  if (requested !== undefined && requested >= 0 && requested < queue.length) {
    return requested;
  }
  const byId = queue.findIndex((track) => track.id === trackId);
  return byId >= 0 ? byId : 0;
}

export const useSitePlayer = create<SitePlayerState>()((set, get) => {
  /** Start a track/queue without touching auth (internal + trusted paths). */
  function start(
    track: PlayableTrack,
    queue: PlayableTrack[],
    queueIndex: number,
  ): void {
    set({
      queue,
      index: queueIndex,
      isPlaying: true,
      currentTime: 0,
      duration: track.duration,
      // Bump so re-selecting the same track still restarts playback.
      seekRequest: get().seekRequest + 1,
      seekTarget: 0,
    });
    // Mirror of mobile's SQLite recent list — only real plays count.
    useSiteRecent.getState().push(track);
  }

  return {
    queue: [],
    index: 0,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    seekRequest: 0,
    seekTarget: 0,
    shuffle: false,
    repeat: "off",

    play: (track, queue, queueIndex) => {
      // Playback is locked behind auth (brief): no user → auth modal, no audio.
      if (!getSiteUser()) {
        const effectiveQueue = queue ?? [track];
        const effectiveIndex = normalizeIndex(effectiveQueue, queueIndex, track.id);
        useSiteUi.getState().openAuth({ track, queue: effectiveQueue, queueIndex: effectiveIndex });
        return;
      }
      const effectiveQueue = queue ?? [track];
      start(track, effectiveQueue, normalizeIndex(effectiveQueue, queueIndex, track.id));
    },

    playTrusted: (track, queue, queueIndex) => {
      start(track, queue, queueIndex);
    },

    addToQueue: (track) => {
      if (!getSiteUser()) {
        useSiteUi.getState().openAuth();
        return;
      }
      const { queue, index, isPlaying } = get();
      // Empty queue — "queueing" the first track starts it, like AuraBeats.
      if (queue.length === 0 || !isPlaying) {
        start(track, [track], 0);
        return;
      }
      const next = [...queue];
      next.splice(index + 1, 0, track);
      set({ queue: next });
    },

    playNext: (track) => {
      if (!getSiteUser()) {
        useSiteUi.getState().openAuth();
        return;
      }
      const { queue, index, isPlaying } = get();
      if (queue.length === 0 || !isPlaying) {
        start(track, [track], 0);
        return;
      }
      const next = [...queue];
      next.splice(index + 1, 0, track);
      set({ queue: next });
    },

    toggle: () => {
      if (get().queue.length === 0) return;
      set((state) => ({ isPlaying: !state.isPlaying }));
    },

    pause: () => set({ isPlaying: false }),

    moveQueueTrack: (from, to, expectedQueue) => {
      const { queue, index } = get();
      if (queue !== expectedQueue || from === to || !queue[from] || !queue[to]) return;
      const reordered = [...queue];
      const [moved] = reordered.splice(from, 1);
      reordered.splice(to, 0, moved);
      const current = index === from
        ? to
        : from < index && index <= to
          ? index - 1
          : to <= index && index < from
            ? index + 1
            : index;
      set({ queue: reordered, index: current });
    },

    next: () => {
      const { queue, index, shuffle } = get();
      if (queue.length === 0) return;
      const nextIndex = shuffle && queue.length > 1
        ? pickRandomIndex(queue.length, index)
        : (index + 1) % queue.length;
      start(queue[nextIndex], queue, nextIndex);
    },

    prev: () => {
      const { queue, index, currentTime } = get();
      if (queue.length === 0) return;
      // Spotify-style: restart the track when more than 3s in.
      if (currentTime > 3) {
        set({ seekRequest: get().seekRequest + 1, seekTarget: 0, currentTime: 0 });
        return;
      }
      const prevIndex = (index - 1 + queue.length) % queue.length;
      start(queue[prevIndex], queue, prevIndex);
    },

    seekTo: (seconds) =>
      set((state) => ({
        seekRequest: state.seekRequest + 1,
        seekTarget: Math.max(0, seconds),
        currentTime: Math.max(0, seconds),
      })),

    setProgress: (currentTime, duration) => set({ currentTime, duration }),

    setEnded: () => {
      const { repeat, index, queue } = get();
      if (repeat === "one" && queue.length > 0) {
        // Restart the same track (mobile parity: repeat-one on ended).
        start(queue[index], queue, index);
        return;
      }
      get().next();
    },

    setFailed: () => set({ isPlaying: false }),

    toggleShuffle: () =>
      set((state) => ({
        shuffle: !state.shuffle,
        // Mobile enforces mutual exclusion between shuffle and repeat.
        repeat: !state.shuffle ? "off" : state.repeat,
      })),

    cycleRepeat: () =>
      set((state) => {
        const repeat =
          state.repeat === "off"
            ? "all"
            : state.repeat === "all"
              ? "one"
              : "off";
        // Mutual exclusion (mobile): turning repeat ON clears shuffle;
        // turning it OFF leaves shuffle untouched.
        return {
          repeat,
          shuffle: repeat !== "off" ? false : state.shuffle,
        };
      }),

    stop: () =>
      set({
        queue: [],
        index: 0,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        seekRequest: 0,
        seekTarget: 0,
      }),
  };
});

/** Random next index ≠ current (shuffle needs a >1 queue to be meaningful). */
function pickRandomIndex(length: number, current: number): number {
  if (length < 2) return current;
  let next = current;
  while (next === current) {
    next = Math.floor(Math.random() * length);
  }
  return next;
}

/** Non-reactive current track read (audio engine effect deps use the selector). */
export const getCurrentTrack = (): PlayableTrack | null => {
  const { queue, index } = useSitePlayer.getState();
  return queue[index] ?? null;
};
