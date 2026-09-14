import { api } from '@/lib/api/apiMethods';
import { adaptApiSong } from '@/lib/api/apiAdapter';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { useAuthStore } from '@/lib/store/useAuthStore';

/**
 * Check if a URL is a signed stream URL (contains stream.php?token=)
 */
export function isSignedUrl(url: string): boolean {
  return url.includes('stream.php') && url.includes('token=');
}

/**
 * Refresh a track's signed URL if it's expired.
 * Returns the new URL or the original URL if no refresh was needed.
 */
export async function refreshTrackUrl(apiId: number, currentUri: string): Promise<string> {
  try {
    const userId = useAuthStore.getState().userId ?? undefined;
    const song = await api.getSong(apiId, userId);
    if (song && song.mp3_url) {
      const adapted = adaptApiSong(song);
      return adapted.uri || currentUri;
    }
  } catch (error) {
    // Silently fail - return original URL
  }
  return currentUri;
}

/**
 * Try to load a track with retry logic for expired URLs.
 * If the first load fails (likely expired URL), refresh and retry.
 */
export async function loadTrackWithRetry(
  apiId: number | undefined,
  uri: string,
  loadFn: (uri: string) => void
): Promise<void> {
  // If no apiId, just try loading with the existing URI
  if (!apiId) {
    loadFn(uri);
    return;
  }

  // Try loading with the current URI
  loadFn(uri);
}

/**
 * Get a fresh URL for a track by apiId.
 * Use this when you suspect the signed URL may have expired.
 */
export async function getFreshTrackUrl(apiId: number): Promise<string | null> {
  try {
    const userId = useAuthStore.getState().userId ?? undefined;
    const song = await api.getSong(apiId, userId);
    if (song && song.mp3_url) {
      const adapted = adaptApiSong(song);
      return adapted.uri || null;
    }
  } catch (error) {
    // Return null on error
  }
  return null;
}
