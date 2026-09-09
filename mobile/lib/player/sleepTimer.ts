import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { expoAudioService } from './ExpoAudioService';

let sleepTimerId: ReturnType<typeof setTimeout> | null = null;

export function startSleepTimer(durationMs: number): void {
  clearSleepTimer();

  const store = usePlayerStore.getState();
  store.setSleepTimer(durationMs);

  sleepTimerId = setTimeout(() => {
    expoAudioService.pause();
    const s = usePlayerStore.getState();
    s.setPlaybackState('paused');
    s.clearSleepTimer();
    sleepTimerId = null;
  }, durationMs);
}

export function clearSleepTimer(): void {
  const store = usePlayerStore.getState();
  const timer = store.settings.sleepTimer;

  if (!timer || !timer.enabled) return;

  if (sleepTimerId) {
    clearTimeout(sleepTimerId);
    sleepTimerId = null;
  }
  store.clearSleepTimer();
}

export function restoreSleepTimer(): void {
  const store = usePlayerStore.getState();
  const timer = store.settings.sleepTimer;

  if (timer && timer.enabled) {
    const remaining = timer.endsAt - Date.now();
    if (remaining > 0) {
      store.setSleepTimer(remaining);
      sleepTimerId = setTimeout(() => {
        expoAudioService.pause();
        const s = usePlayerStore.getState();
        s.setPlaybackState('paused');
        s.clearSleepTimer();
        sleepTimerId = null;
      }, remaining);
    } else {
      store.clearSleepTimer();
    }
  }
}

export function getSleepTimerRemaining(): number {
  const store = usePlayerStore.getState();
  const timer = store.settings.sleepTimer;
  if (!timer || !timer.enabled) return 0;
  return Math.max(0, timer.endsAt - Date.now());
}
