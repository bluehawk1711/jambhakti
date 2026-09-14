import React, { useEffect, useRef, useCallback } from 'react';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { expoAudioService } from './ExpoAudioService';
import { restoreSleepTimer, clearSleepTimer } from './sleepTimer';
import { isSignedUrl, getFreshTrackUrl } from './trackRefresh';
import { logRecentPlay, clearExpiredCache } from '@/lib/db/database';

interface AudioProviderProps {
  children: React.ReactNode;
}

export function AudioProvider({ children }: AudioProviderProps) {
  const initRef = useRef(false);
  const lastTrackId = useRef<string | null>(null);

  const initAudio = useCallback(async () => {
    if (initRef.current) return;
    initRef.current = true;
    await expoAudioService.init();
    restoreSleepTimer();
    clearExpiredCache().catch(() => {});

    // Refresh expired signed URLs in persisted queue on startup
    refreshPersistedQueueUrls();
  }, []);

  // Refresh all signed URLs in the persisted queue
  const refreshPersistedQueueUrls = useCallback(async () => {
    const store = usePlayerStore.getState();
    const { tracks } = store.queue;
    
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      if (track.apiId && isSignedUrl(track.uri)) {
        // Refresh in background - don't await
        getFreshTrackUrl(track.apiId).then((newUrl) => {
          if (newUrl && newUrl !== track.uri) {
            // Update the queue item with the fresh URL
            const currentStore = usePlayerStore.getState();
            const currentTracks = [...currentStore.queue.tracks];
            if (currentTracks[i] && currentTracks[i].uri === track.uri) {
              currentTracks[i] = { ...currentTracks[i], uri: newUrl };
              usePlayerStore.setState((state) => ({
                queue: { ...state.queue, tracks: currentTracks },
              }));
            }
          }
        }).catch(() => {
          // Silently fail - will retry when user plays the track
        });
      }
    }
  }, []);

  useEffect(() => {
    initAudio();
  }, [initAudio]);

  useEffect(() => {
    const statusUnsub = expoAudioService.addListener((status) => {
      const store = usePlayerStore.getState();

      store.setPosition(status.currentTime);
      if (status.duration > 0) {
        store.setDuration(status.duration);
      }

      if (status.didJustFinish) {
        const s = usePlayerStore.getState();
        const { repeatMode } = s.settings;

        if (repeatMode === 'one') {
          expoAudioService.seekTo(0);
          expoAudioService.play();
        } else {
          s.skipToNext();
          const nextTrack = usePlayerStore.getState().getCurrentTrack();
          const currentTrack = store.getCurrentTrack();
          if (nextTrack && nextTrack.id !== currentTrack?.id) {
            lastTrackId.current = null;
          } else if (!nextTrack) {
            store.setPlaybackState('ended');
          }
        }
        expoAudioService.resetDidJustFinish();
        return;
      }

      if (status.isPlaying) {
        store.setPlaybackState('playing');
        // Log recent play for new tracks
        const currentTrack = store.getCurrentTrack();
        if (currentTrack && currentTrack.id && lastTrackId.current !== currentTrack.id) {
          lastTrackId.current = currentTrack.id;
          logRecentPlay(currentTrack.id).catch(() => {});
        }
      } else {
        store.setPlaybackState('paused');
      }
    });

    return () => {
      statusUnsub();
    };
  }, []);

  useEffect(() => {
    let prevVolume = usePlayerStore.getState().playback.volume;
    
    const unsub = usePlayerStore.subscribe((state) => {
      if (state.playback.volume !== prevVolume) {
        prevVolume = state.playback.volume;
        expoAudioService.setVolume(state.playback.volume);
      }
    });

    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    return () => {
      expoAudioService.clearLockScreenControls();
      expoAudioService.remove();
      clearSleepTimer();
    };
  }, []);

  return <>{children}</>;
}