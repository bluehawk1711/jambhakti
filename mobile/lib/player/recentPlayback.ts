import { getFreshTrackUrl } from '@/lib/player/trackRefresh';
import { isPrivateDownloadUri } from '@/lib/downloads/downloadManager';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import type { Song } from '@/types/song';

let latestRequest = 0;

/** Play a history entry with a fresh stream URL when one can be fetched. */
export async function playRecentSong(
  song: Song,
  queue: Song[],
  index: number
): Promise<void> {
  const requestId = ++latestRequest;
  const localUri = song.localUri || song.uri;
  let playableSong = song;

  // Recent history stores a stream URL that may expire between listening
  // sessions. Offline copies stay private and can play without a network call.
  if (song.apiId && !isPrivateDownloadUri(localUri)) {
    const freshUrl = await getFreshTrackUrl(song.apiId).catch(() => null);
    if (freshUrl) {
      playableSong = { ...song, uri: freshUrl, streamUrl: freshUrl };
    }
  }

  // Ignore an earlier slow refresh if the user tapped another history entry.
  if (requestId !== latestRequest) return;

  const targetIndex =
    index >= 0 && index < queue.length
      ? index
      : Math.max(queue.findIndex((item) => item.id === song.id), 0);
  const nextQueue = [...queue];
  if (nextQueue.length > 0) nextQueue[targetIndex] = playableSong;
  usePlayerStore.getState().playSong(playableSong, nextQueue, targetIndex);
}
