import { addListenedSeconds, getListeningStats } from '@/lib/db/database';
import { ListeningTimeTracker, type ListeningSample } from './ListeningTimeTracker';

const tracker = new ListeningTimeTracker();
const pending = new Map<string, number>();
let queuedWrite = Promise.resolve();
const SAVE_INTERVAL_SECONDS = 10;

export function recordListeningTime(sample: ListeningSample): void {
  const increment = tracker.sample(sample);
  if (increment) {
    const seconds = (pending.get(increment.userId) ?? 0) + increment.seconds;
    pending.set(increment.userId, seconds);
    if (seconds >= SAVE_INTERVAL_SECONDS) persistListeningTime();
  }
  if (!sample.playing || sample.buffering) persistListeningTime();
}

/** Loading/replaying a source must not bridge the old and new positions. */
export function resetListeningTime(): void {
  tracker.reset();
  persistListeningTime();
}

function persistListeningTime(): void {
  void flushListeningTime().catch((error: unknown) => {
    if (__DEV__) console.warn('Could not save listening time:', error instanceof Error ? error.message : 'Unknown error');
  });
}

export function flushListeningTime(): Promise<void> {
  if (pending.size === 0) return queuedWrite;
  const batch = new Map(pending);
  pending.clear();
  queuedWrite = queuedWrite.catch(() => {}).then(async () => {
    let failure: unknown;
    for (const [userId, seconds] of batch) {
      try {
        await addListenedSeconds(userId, seconds);
      } catch (error) {
        pending.set(userId, (pending.get(userId) ?? 0) + seconds);
        failure = error;
      }
    }
    if (failure) throw failure;
  });
  return queuedWrite;
}

/** Include the current partial batch when opening or refreshing the profile. */
export async function getCurrentListeningStats(userId: string) {
  await flushListeningTime();
  return getListeningStats(userId);
}
