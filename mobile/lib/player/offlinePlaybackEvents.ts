type OfflinePlaybackListener = (songTitle: string) => void;

const listeners = new Set<OfflinePlaybackListener>();

export function subscribeToOfflinePlayback(listener: OfflinePlaybackListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyOfflinePlayback(songTitle: string): void {
  listeners.forEach((listener) => listener(songTitle));
}
