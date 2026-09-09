import React, { useEffect, useRef, useCallback } from 'react';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { expoAudioService } from './ExpoAudioService';
import { restoreSleepTimer, clearSleepTimer } from './sleepTimer';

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