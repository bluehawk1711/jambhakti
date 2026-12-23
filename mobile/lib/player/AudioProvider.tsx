import React, { useEffect, useRef } from 'react';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { expoAudioService } from './ExpoAudioService';
import {
  initPlaybackController,
  destroyPlaybackController,
  playbackController,
  recoverWithFreshUrl,
} from './playbackController';
import { restoreSleepTimer, clearSleepTimer } from './sleepTimer';
import { isSignedUrl, getFreshTrackUrl } from './trackRefresh';
import { recordRecentPlay, clearExpiredCache } from '@/lib/db/database';
import { AppState } from 'react-native';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { flushListeningTime, recordListeningTime, resetListeningTime } from './listeningStats';
import { notifyOfflinePlayback } from './offlinePlaybackEvents';

interface AudioProviderProps {
  children: React.ReactNode;
}

export function AudioProvider({ children }: AudioProviderProps) {
  const lastLoggedTrackId = useRef<string | null>(null);
  /** Guards against multiple concurrent URL-recovery attempts per failure. */
  const recoveringRef = useRef<number | null>(null);

  useEffect(() => {
    let disposed = false;

    (async () => {
      await expoAudioService.init();
      if (disposed) return;
      restoreSleepTimer();
      clearExpiredCache().catch(() => {});

      // Refresh the restored track's signed URL only. Refreshing the whole
      // queue fired one request per song at launch (a 100-track queue meant 100
      // calls against a 60 req/min backend), all competing with first playback.
      // Any later track that turns out to be expired is recovered lazily by
      // playbackController's existing retry path.
      const current = usePlayerStore.getState().getCurrentTrack();
      const revision = expoAudioService.getPlaybackRevision();
      if (current?.apiId && isSignedUrl(current.uri) && !expoAudioService.hasPlayer()) {
        getFreshTrackUrl(current.apiId)
          .then((newUrl) => {
            if (disposed || revision !== expoAudioService.getPlaybackRevision() || !newUrl || newUrl === current.uri) return;
            usePlayerStore.setState((state) => {
              const tracks = [...state.queue.tracks];
              const index = state.queue.currentIndex;
              if (tracks[index] && tracks[index].uri === current.uri) {
                tracks[index] = { ...tracks[index], uri: newUrl };
              }
              return { queue: { ...state.queue, tracks } };
            });
          })
          .catch(() => {});
      }
    })().catch((error: unknown) => {
      // Startup is only a warm-up. play() retries session setup and reports
      // errors for an actual playback request, without a dialog over login.
      if (!disposed && __DEV__) console.warn('Audio session warm-up failed:', error instanceof Error ? error.message : 'Unknown error');
    });

    // Owns load/play/pause/next/prev — fixes tap-to-play and removes the
    // duplicated command logic that used to live in 4 components.
    initPlaybackController();

    // Sync playbackStatusUpdate → store (position, buffering, errors, auto-advance).
    const statusUnsub = expoAudioService.addListener((status) => {
      const store = usePlayerStore.getState();
      if (!useAuthStore.getState().isAuthenticated || !store.getCurrentTrack()) return;
      recordListeningTime({
        userId: useAuthStore.getState().userId,
        trackId: store.getCurrentTrack()?.id ?? null,
        position: status.currentTime,
        playing: status.isLoaded && status.isPlaying && !status.error,
        buffering: status.isBuffering,
        rate: store.playback.rate,
        timestamp: performance.now(),
      });

      // Stream failure (bad/expired URL, dropped network). An expired signed
      // URL is recoverable: refresh it once and reload. Anything else surfaces
      // a distinct, retryable error state instead of a fake track end.
      if (status.error) {
        const failed = store.getCurrentTrack();
        const revision = expoAudioService.getPlaybackRevision();
        if (recoveringRef.current === revision) return;
        const errorMessage = status.error;
        recoveringRef.current = revision;
        void (async () => {
          const switchedOffline = await playbackController.switchCurrentTrackToOffline();
          if (switchedOffline || disposed || revision !== expoAudioService.getPlaybackRevision()) return;
          if (failed) playbackController.clearOfflineFallbackNotice(failed.id);
          if (failed?.apiId && (isSignedUrl(failed.uri) || isSignedUrl(failed.streamUrl ?? ''))) {
            const recovered = await recoverWithFreshUrl(failed);
            if (!recovered && !disposed && revision === expoAudioService.getPlaybackRevision()) {
              store.setPlaybackError(errorMessage);
            }
            return;
          }
          store.setPlaybackError(errorMessage);
        })()
          .catch(() => {
            if (!disposed && revision === expoAudioService.getPlaybackRevision()) {
              store.setPlaybackError(errorMessage);
            }
          })
          .finally(() => {
            if (recoveringRef.current === revision) recoveringRef.current = null;
          });
        return;
      }

      // Stay in the error state until the user retries or picks another track:
      // the failed player keeps emitting isPlaying:false ticks that would
      // otherwise overwrite 'error' with 'paused' a moment later.
      if (store.playback.state === 'error') return;
      // Keep a completed queue terminal until the user explicitly presses Play.
      // expo-audio can emit more paused ticks after didJustFinish; letting those
      // through would turn an ended track into a stale paused native player.
      if (store.playback.state === 'ended' && !status.isPlaying && !status.didJustFinish) {
        return;
      }

      // Pre-start ticks (isPlaying:false before the new source opens) must not
      // replace the observable 'loading' state with a false 'paused' — the UI
      // spinner owns the screen until the engine reports ready below.
      const wasLoading = store.playback.state === 'loading';

      // Buffering overrides play/pause display while the player catches up.
      if (status.isBuffering && status.isPlaying) {
        store.setPlaybackState('buffering');
      } else if (status.isPlaying) {
        store.setPlaybackState('playing');
        const currentTrack = store.getCurrentTrack();
        const offlineFallbackTitle = currentTrack
          ? playbackController.consumeOfflineFallbackNotice(currentTrack.id)
          : null;
        if (offlineFallbackTitle) notifyOfflinePlayback(offlineFallbackTitle);
        if (currentTrack && currentTrack.id && lastLoggedTrackId.current !== currentTrack.id) {
          lastLoggedTrackId.current = currentTrack.id;
          // Persists the song row first — `recent_plays` joins `songs`, and
          // streamed tracks were never written there, so Recent stayed empty.
          recordRecentPlay(currentTrack).catch(() => {});
        }
      } else if (!wasLoading) {
        store.setPlaybackState('paused');
      }

      // Position/duration from a tick that predates the source swap describe
      // the OLD track — skip them while still loading, unless this very event
      // is the one that reports the new source ready (then its data is valid).
      if (!wasLoading || status.isPlaying || status.isBuffering) {
        if (status.duration > 0) {
          store.setDuration(status.duration);
        }
        store.setPosition(status.currentTime);
      }

      // Auto-advance at track end; repeat-one handled here.
      if (status.didJustFinish) {
        const s = usePlayerStore.getState();
        // A stale end event arriving mid-load must not trigger a second
        // load/auto-advance for the track that is still settling.
        if (s.playback.state === 'loading') {
          expoAudioService.resetDidJustFinish();
          return;
        }
        if (s.settings.repeatMode === 'one') {
          expoAudioService.resetDidJustFinish();
          playbackController.playCurrent();
          return;
        }
        expoAudioService.resetDidJustFinish();
        playbackController.finishCurrentTrack();
      }
    });

    // Volume sync (throttled by the store subscriber in ExpoAudioService setVolume path).
    let prevVolume = usePlayerStore.getState().playback.volume;
    let previousState = usePlayerStore.getState().playback.state;
    const unsubVolume = usePlayerStore.subscribe((state) => {
      if (state.playback.state !== previousState) {
        previousState = state.playback.state;
        if (previousState === 'loading' || previousState === 'idle' || previousState === 'error') {
          resetListeningTime();
        }
      }
      if (state.playback.volume !== prevVolume) {
        prevVolume = state.playback.volume;
        expoAudioService.setVolume(state.playback.volume);
      }
    });
    const unsubscribeAuth = useAuthStore.subscribe((state, previous) => {
      if (state.userId !== previous.userId) {
        resetListeningTime();
        if (previous.userId) playbackController.stopAndClear();
      }
    });
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void flushListeningTime().catch(() => {});
    });

    return () => {
      disposed = true;
      lastLoggedTrackId.current = null;
      recoveringRef.current = null;
      resetListeningTime();
      unsubscribeAuth();
      appStateSub.remove();
      statusUnsub();
      unsubVolume();
      destroyPlaybackController();
      expoAudioService.clearLockScreenControls();
      expoAudioService.remove();
      clearSleepTimer();
    };
  }, []);

  return <>{children}</>;
}
