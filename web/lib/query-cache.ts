/**
 * React Query cache persistence for the browser.
 *
 * The cache normally lives in memory, so a refresh would repaint every
 * skeleton. These helpers dehydrate successful queries into localStorage and
 * hydrate them back into the QueryClient.
 *
 * Restoring must happen after mount (see `QueryCachePersistence`): hydrating
 * during the first client render would disagree with the server-rendered
 * skeleton and break React hydration. Because observers have already started
 * fetching by then, `hydrate()` alone never schedules a revalidation — the
 * caller has to ask for one for entries that arrived stale.
 *
 * Anything cached here can outlive a sign-out, so the storage key is cleared
 * whenever the signed-in identity changes and on a 401 (dead admin session).
 */

import { dehydrate, hydrate, type QueryClient } from "@tanstack/react-query";

export const QUERY_CACHE_KEY = "jambhakti:site-cache:v1";

/** Stored entries older than this are dropped instead of hydrated. */
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000;

interface StoredCache {
  savedAt?: unknown;
  state?: unknown;
}

/** localStorage throws in private mode / when disabled — never let that break the app. */
function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Drop the persisted snapshot (sign-out, identity change, dead session). */
export function clearPersistedQueryCache(): void {
  try {
    getStorage()?.removeItem(QUERY_CACHE_KEY);
  } catch {
    // Storage unavailable — nothing was persisted either.
  }
}

/**
 * Load the saved cache into `client`. Call this from an effect (after the
 * server-HTML hydration), then revalidate stale entries — see the note above.
 */
export function restoreQueryCache(client: QueryClient): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    const raw = storage.getItem(QUERY_CACHE_KEY);
    if (!raw) return;

    const saved = JSON.parse(raw) as StoredCache;
    if (
      !saved.state ||
      typeof saved.savedAt !== "number" ||
      Date.now() - saved.savedAt > CACHE_MAX_AGE
    ) {
      storage.removeItem(QUERY_CACHE_KEY);
      return;
    }

    hydrate(client, saved.state as Parameters<typeof hydrate>[1]);
  } catch {
    // Corrupt payload or a schema change — start cold rather than crash.
    clearPersistedQueryCache();
  }
}

/**
 * Persist every successful query. Failures are swallowed (in-memory cache
 * still works), but a quota error clears the old snapshot: keeping a stale
 * payload that can never be replaced would pin the site to old data forever.
 */
export function persistQueryCache(client: QueryClient): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    const state = dehydrate(client, {
      shouldDehydrateQuery: (query) =>
        query.state.status === "success" &&
        // `me` is the session check itself. A restored success would paint the
        // admin shell before the server confirms the cookie still exists, so
        // AuthGuard must always ask the server first.
        query.queryKey[0] !== "me",
    });

    if (state.queries.length === 0) {
      storage.removeItem(QUERY_CACHE_KEY);
      return;
    }

    storage.setItem(
      QUERY_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), state }),
    );
  } catch {
    clearPersistedQueryCache();
  }
}
