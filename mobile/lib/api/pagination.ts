import type { InfiniteData } from '@tanstack/react-query';

/**
 * Backend page size. `api.php` uses `LIMIT 10` for every paginated list
 * (`album_list`, `artist_list`, `cat_songs`, `song_search`, `get_favourite_post`).
 */
export const PAGE_SIZE = 10;

export interface ApiPage<T> {
  items: T[];
  /** 1-based page number this payload came from. */
  page: number;
  /** Total rows the backend reports, or null when it doesn't advertise one. */
  total: number | null;
}

/**
 * Each endpoint names its row count differently (`total_records` on albums and
 * categories, `total_songs` on favourites, `total_data` on search results), so
 * probe all of them instead of hardcoding one.
 */
const TOTAL_KEYS = ['total_records', 'total_songs', 'total_data'] as const;

export function readTotal(rawItems: unknown[]): number | null {
  const first = rawItems[0];
  if (!first || typeof first !== 'object') return null;
  const record = first as Record<string, unknown>;

  for (const key of TOTAL_KEYS) {
    const value = record[key];
    if (value === undefined || value === null || value === '') continue;
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return null;
}

export function makePage<TRaw, T>(
  rawItems: TRaw[],
  map: (rows: TRaw[]) => T[],
  page: number
): ApiPage<T> {
  return { items: map(rawItems), page, total: readTotal(rawItems) };
}

/**
 * Decide whether another page exists.
 *
 * Uses the advertised total when present, and deliberately stops on an empty
 * page so a stale/large total can never drive an endless fetch loop.
 */
export function nextPageParam<T>(lastPage: ApiPage<T>): number | undefined {
  if (lastPage.items.length === 0) return undefined;

  if (lastPage.total !== null) {
    const loaded = lastPage.page * PAGE_SIZE;
    return loaded < lastPage.total ? lastPage.page + 1 : undefined;
  }

  // No total advertised: a full page implies there is probably more.
  return lastPage.items.length >= PAGE_SIZE ? lastPage.page + 1 : undefined;
}

/** Collapse `InfiniteData` into a single array for rendering. */
export function flattenPages<T>(
  data: InfiniteData<ApiPage<T>> | undefined
): T[] {
  if (!data) return [];
  return data.pages.flatMap((page) => page.items);
}

/**
 * Walk every cached page, so list mutations (favourite toggles) can rewrite
 * items without knowing whether the cache holds an array or an infinite query.
 */
export function mapInfinitePages<T>(
  data: InfiniteData<ApiPage<T>>,
  transform: (items: T[]) => T[]
): InfiniteData<ApiPage<T>> {
  return {
    ...data,
    pages: data.pages.map((page) => ({ ...page, items: transform(page.items) })),
  };
}
