import AsyncStorage from '@react-native-async-storage/async-storage';
import { queryClient } from './queryClient';
import { queryKeys } from './queryKeys';
import { api } from './apiMethods';
import {
  fetchBannerSongsBatch,
  fetchHomeData,
  type HomeData,
} from './queries';
import type { Song } from '@/types/song';

/**
 * Cache warm-up + persistence for the public feed.
 *
 * Two goals:
 *
 * 1. While the user is still on the login screen, fetch the public feed
 *    (home, categories, playlists, banner songs) so the moment they sign in,
 *    `adoptCacheForUser()` can copy the guest payload under their real user
 *    key — the home screen mounts with data (no skeleton) while React Query
 *    refetches the per-user fields (favorite flags) in the background.
 *
 * 2. Snapshot those same queries to AsyncStorage so a cold start with an
 *    existing session paints from disk and refreshes in the background,
 *    instead of re-downloading before first paint.
 *
 * Keys are shared with lib/api/queryKeys.ts — nothing here invents its own.
 */

/** AsyncStorage key for the persisted query snapshot. */
const SNAPSHOT_KEY = 'query-cache-snapshot:v1';

/**
 * Only these query families are persisted. User-scoped lists (favorites,
 * search) are deliberately excluded so a snapshot can never leak one account's
 * data to another on a shared device; playlists and banner-song batches are
 * excluded because they are the largest payloads and are re-fetched in the
 * background right after hydration anyway.
 */
const PERSIST_PREFIXES = ['home', 'categories'];

/** Matches the staleTime each screen passes to its useQuery. */
const HOME_STALE = 10 * 60 * 1000;
const CATEGORIES_STALE = 30 * 60 * 1000;
const PLAYLISTS_STALE = 15 * 60 * 1000;

/** Debounce for snapshot writes — bursts of cache events collapse to one write. */
const PERSIST_DEBOUNCE_MS = 400;

function isPersistableKey(key: readonly unknown[]): boolean {
  return typeof key[0] === 'string' && PERSIST_PREFIXES.includes(key[0]);
}

/** Banner ids that need the batch endpoint (no songs embedded in the banner). */
function emptyBannerIds(home: HomeData | undefined): number[] {
  return (home?.banners ?? [])
    .filter((b) => b.songs.length === 0)
    .map((b) => b.bid);
}

// ---------------------------------------------------------------------------
// 1. Login-screen warm-up
// ---------------------------------------------------------------------------

/**
 * Start fetching the public feed while the user types their credentials.
 *
 * Safe to call from every auth screen: fresh entries inside their staleTime
 * short-circuit without a network request, and failures are swallowed (the
 * home screen still fetches normally if this never succeeds).
 */
export function warmPublicCache(): void {
  // Home first — the banner batch needs its banner ids.
  void queryClient
    .fetchQuery({
      queryKey: queryKeys.home(), // guest key: no user yet
      queryFn: () => fetchHomeData(),
      staleTime: HOME_STALE,
    })
    .then((home) => {
      const ids = emptyBannerIds(home);
      if (ids.length === 0) return;
      void queryClient
        .fetchQuery({
          queryKey: queryKeys.bannerSongsBatch(ids),
          queryFn: () => fetchBannerSongsBatch(ids),
          staleTime: HOME_STALE,
        })
        .catch(() => {});
    })
    .catch(() => {});

  void queryClient
    .fetchQuery({
      queryKey: queryKeys.categories(),
      queryFn: () => api.getCategories(1),
      staleTime: CATEGORIES_STALE,
    })
    .catch(() => {});

  void queryClient
    .fetchQuery({
      queryKey: queryKeys.playlists(),
      queryFn: () => api.getPlaylists(1),
      staleTime: PLAYLISTS_STALE,
    })
    .catch(() => {});
}

// ---------------------------------------------------------------------------
// 2. Guest → user adoption (called right after login/register succeeds)
// ---------------------------------------------------------------------------

/**
 * Copy the guest warm-up payload under the freshly signed-in user's keys so
 * the home screen mounts with data, then invalidate so per-user fields
 * (favorite flags) refetch in the background.
 *
 * Must run AFTER the auth store's login()/register() sets userId and BEFORE
 * router.replace('/(tabs)/(home)') — both are synchronous, so the screen
 * never observes a half-adopted cache.
 *
 * categories/playlists are user-agnostic (their keys carry no user id), so
 * their guest entries are already the keys the home screen reads.
 */
export function adoptCacheForUser(userId: string): void {
  if (!userId) return;

  const home = queryClient.getQueryData<HomeData>(queryKeys.home());
  if (home) {
    queryClient.setQueryData(queryKeys.home(userId), home);
    void queryClient.invalidateQueries({ queryKey: queryKeys.home(userId) });
  }

  const ids = emptyBannerIds(home);
  if (ids.length > 0) {
    const batch = queryClient.getQueryData<Record<number, Song[]>>(
      queryKeys.bannerSongsBatch(ids)
    );
    if (batch) {
      queryClient.setQueryData(
        queryKeys.bannerSongsBatch(ids, userId),
        batch
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.bannerSongsBatch(ids, userId),
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Disk snapshot (cold start)
// ---------------------------------------------------------------------------

interface SnapshotEntry {
  key: unknown[];
  data: unknown;
  updatedAt: number;
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let hydrateStarted = false;

/** Debounced snapshot write — call on every query-cache event. */
export function schedulePersistCache(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void writeSnapshot();
  }, PERSIST_DEBOUNCE_MS);
}

async function writeSnapshot(): Promise<void> {
  try {
    const entries: SnapshotEntry[] = queryClient
      .getQueryCache()
      .getAll()
      .filter((q) => q.state.status === 'success' && isPersistableKey(q.queryKey))
      .map((q) => ({
        key: [...q.queryKey],
        data: q.state.data,
        updatedAt: q.state.dataUpdatedAt,
      }));
    if (entries.length > 0) {
      await AsyncStorage.setItem(SNAPSHOT_KEY, JSON.stringify(entries));
    } else {
      // Empty cache (e.g. right after logout's queryClient.clear()) — drop the
      // snapshot so the next cold start can't restore a signed-out state's data.
      await AsyncStorage.removeItem(SNAPSHOT_KEY);
    }
  } catch {
    // Best-effort: a failed snapshot never blocks playback or navigation.
  }
}

/**
 * Restore the snapshot at app start — call once during the first render of
 * QueryProvider (before the auth guard's effects), so a returning session
 * paints from disk.
 *
 * Guarantees:
 * - runs at most once per JS session (module flag);
 * - never overwrites fresher in-memory data (skips keys that already exist);
 * - every restored query is invalidated so React Query refetches in the
 *   background — the screen paints instantly from the snapshot, then the data
 *   refreshes (isLoading stays false because data is present).
 */
export async function hydrateCacheFromDisk(): Promise<void> {
  if (hydrateStarted) return;
  hydrateStarted = true;

  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return;

    const parsed = JSON.parse(raw) as SnapshotEntry[];
    if (!Array.isArray(parsed)) return;

    const restored: (readonly unknown[])[] = [];
    for (const entry of parsed) {
      if (!entry || !Array.isArray(entry.key) || entry.data === undefined) {
        continue;
      }
      if (!isPersistableKey(entry.key)) continue;
      if (queryClient.getQueryData(entry.key) !== undefined) continue;
      queryClient.setQueryData(entry.key, entry.data);
      restored.push(entry.key);
    }

    for (const key of restored) {
      void queryClient.invalidateQueries({ queryKey: key });
    }
  } catch {
    // Corrupt snapshot — discard it and fall back to a normal fetch.
    try {
      await AsyncStorage.removeItem(SNAPSHOT_KEY);
    } catch {
      // Ignore: nothing else to do.
    }
  }
}
