import { api } from '@/lib/api/apiMethods';
import { adaptApiSong } from '@/lib/api/apiAdapter';
import { useAuthStore } from '@/lib/store/useAuthStore';

/**
 * Check if a URL is a signed stream URL (contains stream.php?token=)
 */
export function isSignedUrl(url: string): boolean {
  return url.includes('stream.php') && url.includes('token=');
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
  } catch {
    // Return null on error
  }
  return null;
}
