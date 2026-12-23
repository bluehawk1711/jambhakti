import { expoAudioService } from './ExpoAudioService';
import NetInfo from '@react-native-community/netinfo';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import type { QueueItem } from '@/lib/store/slices/queueSlice';
import { isSignedUrl, getFreshTrackUrl } from './trackRefresh';
import { useAuthStore } from '@/lib/store/useAuthStore';
import {
  clearTemporaryPlaybackCache,
  deleteTemporaryPlayback,
  getPrivateDownloadUri,
  isPrivateDownloadUri,
  prepareOfflinePlayback,
} from '@/lib/downloads/downloadManager';
import { publishPlaybackNotice } from './playbackNoticeEvents';

/**
 * playbackController — single owner of all audio commands.
 *
 * Fixes the core bug where tapping a song set the queue but never loaded audio.
 * Every component (PlayerBar, PlayerScreen, QueueSheet, widgets) calls this
 * instead of hand-rolling load/play/pause/lockscreen logic.
 *
 * Triggers for loading a track:
 * 1. Store increments `playRequestId` (from playSong) — reloads even
 *    if the track id is unchanged (covers re-tapping the current song).
 * 2. Current track id changes (skip / jump / queue removal / auto-advance).
 * 3. Explicit play/pause commands from this module.
 *
 * Auto-play is suppressed until the persisted queue has been rehydrated, so a
 * restored queue does not start playing on app launch.
 */

/** Seconds moved by the ±10s skip buttons. */
export const SKIP_SECONDS = 10;

/**
 * How long a load may sit in 'loading' before the watchdog resolves it from
 * the last engine status. Real loads resolve on the first status event (ms to
 * a few seconds); this only catches a load whose events never arrive.
 */
const LOAD_WATCHDOG_MS = 6000;

let initialized = false;
let armed = false;
let lastTrackId: string | null = null;
let isHandlingLoad = false;
let unsubStore: (() => void) | null = null;
let unsubHydration: (() => void) | null = null;
let unsubNetwork: (() => void) | null = null;
/** Bumped per arm so a superseded load's watchdog can't fire. */
let loadToken = 0;
let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
let recoveredRevision: number | null = null;
let sourceRequestId = 0;
let activeOfflinePlaybackUri: string | null = null;
let activeOfflinePlaybackTrackId: string | null = null;
let pendingOfflineFallback: { trackId: string; title: string } | null = null;
let offlineSwitchInFlight = false;
let offlineSwitchTrackId: string | null = null;
let resumeLookupId = 0;
let playbackIntentRevision = 0;
let screenTransitionRecoveryTimer: ReturnType<typeof setTimeout> | null = null;

function deferPlaybackFileCleanup(uri: string | null): void {
  if (!uri) return;
  // expo-audio replaces native sources asynchronously, so let the old source
  // settle before deleting its short-lived cache file.
  setTimeout(() => deleteTemporaryPlayback(uri), 15_000);
}

/**
 * Safety net for a load that never resolves (missed status events, stalled
 * source): resolve 'loading' from the last known engine status — or surface a
 * retryable error — instead of leaving the transport controls dead.
 */
function armLoadWatchdog(): void {
  if (watchdogTimer) clearTimeout(watchdogTimer);
  const token = ++loadToken;
  watchdogTimer = setTimeout(() => {
    watchdogTimer = null;
    const store = usePlayerStore.getState();
    // A newer load superseded this one, or something already resolved it.
    if (token !== loadToken || store.playback.state !== 'loading') return;
    const status = expoAudioService.getPlaybackStatus();
    if (status?.isLoaded) {
      store.setPlaybackState(status.isPlaying ? 'playing' : 'paused');
    } else {
      store.setPlaybackError(null);
    }
  }, LOAD_WATCHDOG_MS);
}

function cancelLoadWatchdog(): void {
  loadToken++;
  if (watchdogTimer) {
    clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
}

/**
 * Loads the current track, transparently recovering from expired signed URLs.
 * A signed stream.php?token= URL that has expired fails on load; before giving
 * up we re-fetch a fresh URL once (per track, per session) and retry.
 *
 * `startAt` resumes at a saved position (restored session); 0 starts at the top.
 *
 * The store deliberately STAYS in 'loading': AudioProvider's status listener
 * flips it to buffering/playing once the engine reports ready (watchdog as
 * backstop). The old synchronous loading→playing flip committed both states in
 * one batch, so no loading frame ever rendered — and a throw here used to
 * strand the state at 'loading' forever.
 */
function loadCurrentTrack(
  track: QueueItem,
  startAt = 0,
  preferredOfflineUri?: string,
  autoPlay = true
): void {
  if (!useAuthStore.getState().isAuthenticated) return;
  if (isHandlingLoad) return;
  isHandlingLoad = true;
  const requestId = ++sourceRequestId;
  if (pendingOfflineFallback && pendingOfflineFallback.trackId !== track.id) {
    pendingOfflineFallback = null;
  }
  let playbackUri: string | null = null;
  cancelLoadWatchdog();
  try {
    const store = usePlayerStore.getState();
    lastTrackId = track.id;
    store.setPlaybackState('loading');
    expoAudioService.pause();
    isHandlingLoad = false;

    void (async () => {
      const savedUri = preferredOfflineUri ??
        (await getPrivateDownloadUri(track.id).catch(() => null));
      const localUri = savedUri ??
        (isPrivateDownloadUri(track.uri) && !track.streamUrl ? track.uri : null);
      const sourceUri = localUri ??
        (isPrivateDownloadUri(track.uri) ? track.streamUrl ?? '' : track.uri);
      if (!sourceUri) throw new Error('No playable audio source is available');
      let resolvedUri = sourceUri;
      if (isPrivateDownloadUri(sourceUri)) {
        try {
          playbackUri = await prepareOfflinePlayback(sourceUri);
          resolvedUri = playbackUri;
        } catch (error) {
          const onlineFallback = track.streamUrl ||
            (isPrivateDownloadUri(track.uri) ? '' : track.uri);
          if (!onlineFallback || isPrivateDownloadUri(onlineFallback)) throw error;
          if (pendingOfflineFallback?.trackId === track.id) pendingOfflineFallback = null;
          resolvedUri = onlineFallback;
        }
      }
      const current = usePlayerStore.getState().getCurrentTrack();
      if (requestId !== sourceRequestId || current?.id !== track.id) {
        deleteTemporaryPlayback(playbackUri ?? '');
        return;
      }

      const previousPlaybackUri = activeOfflinePlaybackUri;
      activeOfflinePlaybackUri = playbackUri;
      activeOfflinePlaybackTrackId = playbackUri ? track.id : null;
      const currentStore = usePlayerStore.getState();
      expoAudioService.load(resolvedUri);
      expoAudioService.setVolume(currentStore.playback.volume);
      if (startAt > 0) {
        expoAudioService.seekTo(startAt);
        currentStore.setPosition(startAt);
      }
      expoAudioService.setActiveForLockScreen({
        title: track.title,
        artist: track.artist,
        artworkUrl: track.coverArt,
      });
      if (autoPlay) {
        expoAudioService.play();
        armLoadWatchdog();
      } else {
        currentStore.setPlaybackState('paused');
      }
      if (previousPlaybackUri && previousPlaybackUri !== playbackUri) {
        deferPlaybackFileCleanup(previousPlaybackUri);
      }
    })().catch(() => {
      deleteTemporaryPlayback(playbackUri ?? '');
      if (requestId === sourceRequestId) {
        if (pendingOfflineFallback?.trackId === track.id) pendingOfflineFallback = null;
        usePlayerStore.getState().setPlaybackError(null);
      }
    });
  } catch {
    cancelLoadWatchdog();
    usePlayerStore.getState().setPlaybackError(null);
  } finally {
    isHandlingLoad = false;
  }
}

async function switchCurrentTrackToOffline(): Promise<boolean> {
  const before = usePlayerStore.getState();
  const track = before.getCurrentTrack();
  if (track && pendingOfflineFallback?.trackId === track.id) {
    if (activeOfflinePlaybackUri && activeOfflinePlaybackTrackId === track.id) return false;
    if (
      (offlineSwitchInFlight && offlineSwitchTrackId === track.id) ||
      before.playback.state === 'loading'
    ) {
      return true;
    }
  }
  if (track && offlineSwitchInFlight && offlineSwitchTrackId === track.id) {
    return true;
  }
  if (
    !track ||
    (activeOfflinePlaybackUri && activeOfflinePlaybackTrackId === track.id) ||
    offlineSwitchInFlight ||
    !['playing', 'buffering', 'loading', 'paused'].includes(before.playback.state)
  ) {
    return false;
  }

  offlineSwitchInFlight = true;
  offlineSwitchTrackId = track.id;
  try {
    const localUri = await getPrivateDownloadUri(track.id);
    if (!localUri) return false;

    const latest = usePlayerStore.getState();
    const current = latest.getCurrentTrack();
    if (
      !current ||
      current.id !== track.id ||
      (activeOfflinePlaybackUri && activeOfflinePlaybackTrackId === current.id) ||
      !['playing', 'buffering', 'loading', 'paused'].includes(latest.playback.state)
    ) {
      return false;
    }

    pendingOfflineFallback = { trackId: current.id, title: current.title };
    const shouldResume = ['playing', 'buffering', 'loading'].includes(latest.playback.state);
    loadCurrentTrack(current, latest.playback.position, localUri, shouldResume);
    return true;
  } finally {
    if (offlineSwitchTrackId === track.id) {
      offlineSwitchInFlight = false;
      offlineSwitchTrackId = null;
    }
  }
}

function consumeOfflineFallbackNotice(trackId: string): string | null {
  if (!pendingOfflineFallback || pendingOfflineFallback.trackId !== trackId) return null;
  const title = pendingOfflineFallback.title;
  pendingOfflineFallback = null;
  return title;
}

function clearOfflineFallbackNotice(trackId: string): void {
  if (pendingOfflineFallback?.trackId === trackId) pendingOfflineFallback = null;
}

async function resumeCurrentTrack(): Promise<void> {
  const requestId = ++resumeLookupId;
  const before = usePlayerStore.getState();
  const track = before.getCurrentTrack();
  if (!track) return;

  const localUri = await getPrivateDownloadUri(track.id).catch(() => null);
  const latest = usePlayerStore.getState();
  const current = latest.getCurrentTrack();
  if (
    requestId !== resumeLookupId ||
    !current ||
    current.id !== track.id ||
    !['paused', 'buffering'].includes(latest.playback.state)
  ) {
    return;
  }

  if (localUri && activeOfflinePlaybackTrackId !== current.id) {
    loadCurrentTrack(current, latest.playback.position, localUri);
    return;
  }

  if (!expoAudioService.hasPlayer()) {
    loadCurrentTrack(current, latest.playback.position);
    return;
  }
  expoAudioService.play();
  latest.setPlaybackState('playing');
}
/** Try to recover the current track by refreshing an expired signed URL. */
async function recoverWithFreshUrl(track: QueueItem): Promise<boolean> {
  const failedOnlineUri = isSignedUrl(track.uri)
    ? track.uri
    : track.streamUrl ?? '';
  if (!track.apiId || !isSignedUrl(failedOnlineUri)) return false;
  const revision = expoAudioService.getPlaybackRevision();
  if (revision === recoveredRevision) return false;
  const auth = useAuthStore.getState();
  if (!auth.isAuthenticated) return false;
  const freshUrl = await getFreshTrackUrl(track.apiId).catch(() => null);
  if (!freshUrl || freshUrl === failedOnlineUri) return false;

  const store = usePlayerStore.getState();
  const idx = store.queue.currentIndex;
  const current = store.queue.tracks[idx];
  // The queue may have moved on while the request was in flight.
  if (!current || current.id !== track.id || current.uri !== track.uri ||
      revision !== expoAudioService.getPlaybackRevision() ||
      auth.userId !== useAuthStore.getState().userId || auth.token !== useAuthStore.getState().token) return false;

  usePlayerStore.setState((state) => {
    const tracks = [...state.queue.tracks];
    if (tracks[idx] && tracks[idx].id === track.id) {
      tracks[idx] = { ...tracks[idx], uri: freshUrl, streamUrl: freshUrl };
    }
    return { queue: { ...state.queue, tracks } };
  });
  const refreshed = usePlayerStore.getState().getCurrentTrack();
  if (!refreshed || refreshed.id !== track.id) return false;

  loadCurrentTrack(refreshed);
  recoveredRevision = expoAudioService.getPlaybackRevision();
  return true;
}

export function initPlaybackController(): void {
  if (initialized) return;
  initialized = true;
  clearTemporaryPlaybackCache();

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

  unsubStore = usePlayerStore.subscribe((state, previous) => {
    // Only explicit playSong() intent reloads a track whose ID is unchanged.
    // Buffering ticks and volume/settings updates must leave the source alone.
    if (state.playRequestId !== previous.playRequestId) {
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
        sourceRequestId++;
        lastTrackId = null;
        expoAudioService.pause();
        expoAudioService.clearLockScreenControls();
        usePlayerStore.getState().setPlaybackState('paused');
        deferPlaybackFileCleanup(activeOfflinePlaybackUri);
        activeOfflinePlaybackUri = null;
        activeOfflinePlaybackTrackId = null;
      }
      return;
    }

    // Track changed (skip / jump / removal / auto-advance): load and play.
    // loadCurrentTrack re-activates the lock screen with fresh metadata on the
    // new player instance, so no separate metadata push is needed here.
    if (!armed) return;
    if (track.id !== lastTrackId) {
      lastTrackId = track.id;
      loadCurrentTrack(track);
    }
  });

  unsubNetwork = NetInfo.addEventListener((state) => {
    if (state.isConnected === false || state.isInternetReachable === false) {
      void switchCurrentTrackToOffline().catch(() => {});
    }
  });
}

export function destroyPlaybackController(): void {
  unsubStore?.();
  unsubStore = null;
  unsubHydration?.();
  unsubHydration = null;
  unsubNetwork?.();
  unsubNetwork = null;
  cancelLoadWatchdog();
  sourceRequestId++;
  deleteTemporaryPlayback(activeOfflinePlaybackUri ?? '');
  activeOfflinePlaybackUri = null;
  activeOfflinePlaybackTrackId = null;
  pendingOfflineFallback = null;
  offlineSwitchInFlight = false;
  offlineSwitchTrackId = null;
  resumeLookupId++;
  playbackIntentRevision++;
  if (screenTransitionRecoveryTimer) clearTimeout(screenTransitionRecoveryTimer);
  screenTransitionRecoveryTimer = null;
  initialized = false;
  armed = false;
  lastTrackId = null;
  recoveredRevision = null;
}

export const playbackController = {
  /** Switch an active online track to its saved private copy, if available. */
  switchCurrentTrackToOffline,

  /** Consume the one-shot notice only after local audio starts playing. */
  consumeOfflineFallbackNotice,
  clearOfflineFallbackNotice,

  /** Load + play the current queue track (restarts if already current). */
  playCurrent(): void {
    playbackIntentRevision++;
    const track = usePlayerStore.getState().getCurrentTrack();
    if (track) loadCurrentTrack(track);
  },

  /** Recover a transient native pause while the full-player modal takes focus. */
  preservePlayingOnScreenTransition(): void {
    const initial = usePlayerStore.getState();
    if (!['playing', 'buffering'].includes(initial.playback.state)) return;
    const trackId = initial.getCurrentTrack()?.id;
    if (!trackId) return;
    const intentRevision = playbackIntentRevision;
    if (screenTransitionRecoveryTimer) clearTimeout(screenTransitionRecoveryTimer);

    screenTransitionRecoveryTimer = setTimeout(() => {
      screenTransitionRecoveryTimer = null;
      if (intentRevision !== playbackIntentRevision) return;
      const latest = usePlayerStore.getState();
      const current = latest.getCurrentTrack();
      if (
        current?.id !== trackId ||
        !['playing', 'buffering', 'paused'].includes(latest.playback.state)
      ) {
        return;
      }

      const status = expoAudioService.getPlaybackStatus();
      if (status?.isPlaying || status?.isBuffering) return;
      if (!expoAudioService.hasPlayer()) {
        loadCurrentTrack(current, latest.playback.position);
        return;
      }

      latest.setPlaybackState('paused');
      void resumeCurrentTrack();
    }, 450);
  },

  /** Smart play/pause toggle that also handles idle (restored queue) and ended states. */
  togglePlay(): void {
    if (!useAuthStore.getState().isAuthenticated) return;
    playbackIntentRevision++;
    const store = usePlayerStore.getState();
    const { state } = store.playback;

    // Restored session: the persisted state is 'paused' but no native player
    // exists yet. Calling play() on it would silently do nothing while the UI
    // flipped to "playing" — reload the track and resume from the saved spot.
    if (
      !expoAudioService.hasPlayer() &&
      state !== 'loading' &&
      state !== 'error'
    ) {
      const track = store.getCurrentTrack();
      if (track) loadCurrentTrack(track, store.playback.position);
      return;
    }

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

    if (state === 'error') {
      // The previous stream failed. Calling play() on that player cannot
      // recover, so re-create it from the URL (same path the retry button uses).
      void this.retry();
      return;
    }

    if (state === 'idle') {
      // Restored queue, never played this session.
      const track = store.getCurrentTrack();
      if (track) loadCurrentTrack(track);
      return;
    }

    // paused / buffering. Recheck local storage first so a copy saved while
    // this track was already in the queue takes precedence on resume.
    void resumeCurrentTrack();
  },

  pause(): void {
    playbackIntentRevision++;
    expoAudioService.pause();
    usePlayerStore.getState().setPlaybackState('paused');
  },

  /** Skip forward; handles 1-track queues where the index doesn't change. */
  playNextTrack(): void {
    const store = usePlayerStore.getState();
    if (!store.hasNext()) {
      publishPlaybackNotice('no-next');
      return;
    }
    playbackIntentRevision++;
    // No loading guard here: loads are token-guarded (one source swap per
    // press), and while 'loading' is a real, visible state the transport must
    // stay responsive. The store watcher handles index changes — the manual
    // reload below only runs when the index did NOT change (the watcher never
    // fired, because a same-index set() is a no-op and notifies nobody).
    const beforeId = store.getCurrentTrack()?.id ?? null;
    store.skipToNext();
    const after = usePlayerStore.getState();

    const track = after.getCurrentTrack();
    if (track && track.id === beforeId) {
      loadCurrentTrack(track);
    }
  },

  /** Stop cleanly after natural completion when the queue has no next item. */
  finishCurrentTrack(): void {
    const store = usePlayerStore.getState();
    if (!store.getCurrentTrack()) return;

    if (store.hasNext()) {
      this.playNextTrack();
      return;
    }

    expoAudioService.pause();
    expoAudioService.seekTo(0);
    expoAudioService.clearLockScreenControls();
    store.setPosition(0);
    store.setPlaybackState('ended');
    publishPlaybackNotice('queue-finished');
  },

  /** Jump `seconds` forward (positive) or backward (negative), clamped to the track. */
  skip(seconds: number): void {
    const { playback } = usePlayerStore.getState();
    const max = playback.duration > 0 ? playback.duration : Number.POSITIVE_INFINITY;
    const target = Math.min(Math.max(playback.position + seconds, 0), max);
    this.seekTo(target);
  },

  /**
   * Retry the current track after a playback error. For signed URLs the most
   * common cause is an expired token: refresh the URL once and reload. If the
   * refresh finds nothing new (offline, non-signed URL) replay as-is — the
   * error path remains available.
   */
  retry(): void {
    const track = usePlayerStore.getState().getCurrentTrack();
    if (!track) return;

    if ((isSignedUrl(track.uri) || isSignedUrl(track.streamUrl ?? '')) && track.apiId) {
      const revision = expoAudioService.getPlaybackRevision();
      const auth = useAuthStore.getState();
      recoveredRevision = null;
      void recoverWithFreshUrl(track).then((recovered) => {
        if (!recovered && revision === expoAudioService.getPlaybackRevision() &&
            auth.userId === useAuthStore.getState().userId && auth.token === useAuthStore.getState().token) {
          const t = usePlayerStore.getState().getCurrentTrack();
          if (t && t.id === track.id && t.uri === track.uri) loadCurrentTrack(t);
        }
      });
      return;
    }
    loadCurrentTrack(track);
  },

  /**
   * Fully close the current playback session — the error dialog's Close
   * action. Cancels any in-flight load (watchdog), stops the engine, clears
   * lock-screen controls, empties the queue and resets state to 'idle' so
   * the mini player, widgets and lock screen all drop the song.
   */
  stopAndClear(): void {
    cancelLoadWatchdog();
    lastTrackId = null;
    expoAudioService.pause();
    expoAudioService.clearLockScreenControls();
    const store = usePlayerStore.getState();
    // clearQueue empties the tracks; setPlaybackState('idle') also wipes the
    // stale error message so the next play starts clean.
    store.clearQueue();
    store.setPlaybackState('idle');
    store.setPosition(0);
    store.setDuration(0);
  },

  /** Skip back; restarts the current track if >3s in (standard behavior). */
  playPreviousTrack(): void {
    const store = usePlayerStore.getState();
    if (!store.hasPrevious()) {
      publishPlaybackNotice('no-previous');
      return;
    }
    playbackIntentRevision++;
    const beforeId = store.getCurrentTrack()?.id ?? null;
    store.skipToPrevious();
    const after = usePlayerStore.getState();
    const track = after.getCurrentTrack();
    if (!track) return;

    if (track.id === beforeId) {
      // Fresh session (no engine): restart from the top instead of seeking a
      // player that does not exist.
      if (!expoAudioService.hasPlayer()) {
        loadCurrentTrack(track);
        return;
      }
      // Index didn't change: restart from the top and keep playing.
      after.setPosition(0);
      expoAudioService.seekTo(0);
      // 'loading' keeps its own transition (status listener / watchdog) —
      // don't force 'playing' on a source that hasn't opened yet.
      if (after.playback.state !== 'playing' && after.playback.state !== 'loading') {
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
    playbackIntentRevision++;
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

/** Exposed for AudioProvider: error recovery for expired signed URLs. */
export { recoverWithFreshUrl };
