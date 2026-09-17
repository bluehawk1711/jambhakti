import { expoAudioService } from './ExpoAudioService';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import type { QueueItem } from '@/lib/store/slices/queueSlice';

/**
 * playbackController — single owner of all audio commands.
 *
 * Fixes the core bug where tapping a song set the queue but never loaded audio.
 * Every component (PlayerBar, PlayerScreen, QueueSheet, widgets) calls this
 * instead of hand-rolling load/play/pause/lockscreen logic.
 *
 * Triggers for loading a track:
 * 1. Store signals `playback.state === 'loading'` (from playSong) — reloads even
 *    if the track id is unchanged (covers re-tapping the current song).
 * 2. Current track id changes (skip / jump / queue removal / auto-advance).
 * 3. Explicit play/pause commands from this module.
 *
 * Auto-play is suppressed until the persisted queue has been rehydrated, so a
 * restored queue does not start playing on app launch.
 */

let initialized = false;
let armed = false;
let lastTrackId: string | null = null;
let isHandlingLoad = false;
let unsubStore: (() => void) | null = null;
let unsubHydration: (() => void) | null = null;

function loadCurrentTrack(track: QueueItem): void {
  // Zustand notifies subscribers synchronously: setPlaybackState('loading') below
  // re-enters the store subscription, which would call this again. Guard it.
  if (isHandlingLoad) return;
  isHandlingLoad = true;
  try {
    const store = usePlayerStore.getState();

    store.setPlaybackState('loading');
    expoAudioService.load(track.uri);
    // New players start at default volume — re-apply the persisted volume.
    expoAudioService.setVolume(store.playback.volume);
    expoAudioService.play();
    store.setPlaybackState('playing');

    expoAudioService.setActiveForLockScreen({
      title: track.title,
      artist: track.artist,
      artworkUrl: track.coverArt,
    });
  } finally {
    isHandlingLoad = false;
  }
}

export function initPlaybackController(): void {
  if (initialized) return;
  initialized = true;

  // Arm only after persist rehydration so the restored queue doesn't auto-play.
  const arm = () => {
    if (armed) return;
    armed = true;
    lastTrackId = usePlayerStore.getState().getCurrentTrack()?.id ?? null;
  };
  if (usePlayerStore.persist.hasHydrated()) {
    arm();
  } else {
    unsubHydration = usePlayerStore.persist.onFinishHydration(arm);
  }

  unsubStore = usePlayerStore.subscribe((state) => {
    // playSong() signal: (re)load the current track even if the id is unchanged.
    if (state.playback.state === 'loading') {
      const track = state.getCurrentTrack();
      if (track) {
        lastTrackId = track.id;
        loadCurrentTrack(track);
      }
      return;
    }

    const track = state.getCurrentTrack();

    // Queue emptied (clear queue / last item removed): stop audio.
    if (!track) {
      if (armed && lastTrackId !== null) {
        lastTrackId = null;
        expoAudioService.pause();
        usePlayerStore.getState().setPlaybackState('paused');
      }
      return;
    }

    // Track changed (skip / jump / removal / auto-advance): load and play.
    if (!armed) return;
    if (track.id !== lastTrackId) {
      lastTrackId = track.id;
      loadCurrentTrack(track);
    }
  });
}

export function destroyPlaybackController(): void {
  unsubStore?.();
  unsubStore = null;
  unsubHydration?.();
  unsubHydration = null;
  initialized = false;
  armed = false;
  lastTrackId = null;
}

export const playbackController = {
  /** Load + play the current queue track (restarts if already current). */
  playCurrent(): void {
    const track = usePlayerStore.getState().getCurrentTrack();
    if (track) loadCurrentTrack(track);
  },

  /** Smart play/pause toggle that also handles idle (restored queue) and ended states. */
  togglePlay(): void {
    const store = usePlayerStore.getState();
    const { state } = store.playback;

    if (state === 'playing') {
      expoAudioService.pause();
      store.setPlaybackState('paused');
      return;
    }

    if (state === 'loading') {
      // A load is already in flight and auto-plays when ready; ignore taps
      // so we don't restart the load on every press.
      return;
    }

    if (state === 'ended') {
      // Finished the queue — restart the current track from the top.
      const track = store.getCurrentTrack();
      if (track) loadCurrentTrack(track);
      return;
    }

    if (state === 'idle') {
      // Restored queue, never played this session.
      const track = store.getCurrentTrack();
      if (track) loadCurrentTrack(track);
      return;
    }

    // paused / buffering
    expoAudioService.play();
    store.setPlaybackState('playing');
  },

  pause(): void {
    expoAudioService.pause();
    usePlayerStore.getState().setPlaybackState('paused');
  },

  /** Skip forward; handles 1-track queues where the index doesn't change. */
  playNextTrack(): void {
    const store = usePlayerStore.getState();
    const beforeId = store.getCurrentTrack()?.id ?? null;
    store.skipToNext();
    const after = usePlayerStore.getState().getCurrentTrack();
    if (after && after.id === beforeId) {
      loadCurrentTrack(after);
    }
  },

  /** Skip back; restarts the current track if >3s in (standard behavior). */
  playPreviousTrack(): void {
    const store = usePlayerStore.getState();
    const beforeId = store.getCurrentTrack()?.id ?? null;
    store.skipToPrevious();
    const after = usePlayerStore.getState();
    const track = after.getCurrentTrack();
    if (!track) return;

    if (track.id === beforeId) {
      // Index didn't change: restart from the top and keep playing.
      after.setPosition(0);
      expoAudioService.seekTo(0);
      if (after.playback.state !== 'playing') {
        expoAudioService.play();
        after.setPlaybackState('playing');
      }
    }
    // Index changed: the store watcher loads the new track.
  },

  /** Jump to a queue index; toggles play/pause if it's already the current track. */
  jumpTo(index: number): void {
    const store = usePlayerStore.getState();
    if (index === store.queue.currentIndex) {
      this.togglePlay();
      return;
    }
    store.jumpTo(index);
  },

  seekTo(position: number): void {
    usePlayerStore.getState().setPosition(position);
    expoAudioService.seekTo(position);
  },

  setPlaybackRate(rate: number): void {
    usePlayerStore.getState().setRate(rate);
    expoAudioService.setRate(rate);
  },

  setVolume(volume: number): void {
    usePlayerStore.getState().setVolume(volume);
    expoAudioService.setVolume(volume);
  },
};
