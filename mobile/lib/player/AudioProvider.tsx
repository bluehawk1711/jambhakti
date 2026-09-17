import React, { useEffect, useRef } from 'react';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { expoAudioService } from './ExpoAudioService';
import { initPlaybackController, destroyPlaybackController, playbackController } from './playbackController';
import { restoreSleepTimer, clearSleepTimer } from './sleepTimer';
import { isSignedUrl, getFreshTrackUrl } from './trackRefresh';
import { logRecentPlay, clearExpiredCache } from '@/lib/db/database';

interface AudioProviderProps {
  children: React.ReactNode;
}

export function AudioProvider({ children }: AudioProviderProps) {
  const initRef = useRef(false);
  const lastLoggedTrackId = useRef<string | null>(null);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    (async () => {
      await expoAudioService.init();
      restoreSleepTimer();
      clearExpiredCache().catch(() => {});

      // Refresh expired signed URLs in the persisted queue (background, parallel).
      const { tracks } = usePlayerStore.getState().queue;
      tracks.forEach((track, i) => {
        if (track.apiId && isSignedUrl(track.uri)) {
          getFreshTrackUrl(track.apiId)
            .then((newUrl) => {
              if (!newUrl || newUrl === track.uri) return;
              const currentTracks = [...usePlayerStore.getState().queue.tracks];
              if (currentTracks[i] && currentTracks[i].uri === track.uri) {
                currentTracks[i] = { ...currentTracks[i], uri: newUrl };
                usePlayerStore.setState((state) => ({
                  queue: { ...state.queue, tracks: currentTracks },
                }));
              }
            })
            .catch(() => {});
        }
      });
    })();

    // Owns load/play/pause/next/prev — fixes tap-to-play and removes the
    // duplicated command logic that used to live in 4 components.
    initPlaybackController();

    // Sync playbackStatusUpdate → store (position, buffering, errors, auto-advance).
    const statusUnsub = expoAudioService.addListener((status) => {
      const store = usePlayerStore.getState();

      if (status.error) {
        store.setPlaybackState('ended');
        return;
      }

      // Buffering overrides play/pause display while the player catches up.
      if (status.isBuffering && status.isPlaying) {
        store.setPlaybackState('buffering');
      } else if (status.isPlaying) {
        store.setPlaybackState('playing');
        const currentTrack = store.getCurrentTrack();
        if (currentTrack && currentTrack.id && lastLoggedTrackId.current !== currentTrack.id) {
          lastLoggedTrackId.current = currentTrack.id;
          logRecentPlay(currentTrack.id).catch(() => {});
        }
      } else {
        store.setPlaybackState('paused');
      }

      if (status.duration > 0) {
        store.setDuration(status.duration);
      }
      store.setPosition(status.currentTime);

      // Auto-advance at track end; repeat-one handled here.
      if (status.didJustFinish) {
        const s = usePlayerStore.getState();
        if (s.settings.repeatMode === 'one') {
          expoAudioService.resetDidJustFinish();
          playbackController.playCurrent();
          return;
        }
        expoAudioService.resetDidJustFinish();
        playbackController.playNextTrack();
      }
    });

    // Volume sync (throttled by the store subscriber in ExpoAudioService setVolume path).
    let prevVolume = usePlayerStore.getState().playback.volume;
    const unsubVolume = usePlayerStore.subscribe((state) => {
      if (state.playback.volume !== prevVolume) {
        prevVolume = state.playback.volume;
        expoAudioService.setVolume(state.playback.volume);
      }
    });

    return () => {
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
