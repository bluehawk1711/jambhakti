export type PlaybackNotice = 'no-next' | 'no-previous' | 'queue-finished';

type PlaybackNoticeListener = (notice: PlaybackNotice) => void;

const listeners = new Set<PlaybackNoticeListener>();

export function subscribeToPlaybackNotices(
  listener: PlaybackNoticeListener
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function publishPlaybackNotice(notice: PlaybackNotice): void {
  listeners.forEach((listener) => listener(notice));
}
