import {
  useQuery,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { queryKeys } from './queryKeys';
import { api } from './apiMethods';
import { adaptApiSongs } from './apiAdapter';
import {
  makePage,
  mapInfinitePages,
  nextPageParam,
  type ApiPage,
} from './pagination';
import { useAuthStore } from '@/lib/store/useAuthStore';
import type {
  ApiAlbum,
  ApiArtist,
  ApiCategory,
  ApiPlaylist,
} from '@/types/api';
import type { Song } from '@/types/song';
import { usePlayerStore } from '@/lib/store/usePlayerStore';

// ---------- Shared ----------

/** Reads the logged-in user id outside React (queries accept plain params). */
export function currentUserId(): string | undefined {
  return useAuthStore.getState().userId ?? undefined;
}

/** True for an infinite-query cache entry holding paginated song pages. */
function isInfiniteSongPages(
  value: unknown
): value is InfiniteData<ApiPage<Song>> {
  return (
    !!value &&
    typeof value === 'object' &&
    Array.isArray((value as { pages?: unknown }).pages)
  );
}

// ---------- Home (ONE request powers banners + trending + albums + artists) ----------

export interface HomeData {
  banners: {
    bid: number;
    title: string;
    subtitle: string;
    image: string;
    songs: Song[];
  }[];
  trending: Song[];
  albums: ApiAlbum[];
  artists: ApiArtist[];
}

/**
 * Shared home fetcher — used by useHome() and by the login-screen warm-up
 * (lib/api/appCache.ts) so both paths produce byte-identical cache entries.
 */
export async function fetchHomeData(userId?: string): Promise<HomeData> {
  const data = await api.getHomeAll(userId);
  return {
    banners: (data.banners || []).map((banner) => ({
      bid: banner.bid,
      title: banner.banner_title,
      subtitle: banner.banner_sort_info,
      image: banner.banner_image,
      songs: adaptApiSongs(banner.songs_list || []),
    })),
    trending: adaptApiSongs(data.trending || []),
    albums: data.albums || [],
    artists: data.artists || [],
  };
}

export function useHome(): UseQueryResult<HomeData, Error> {
  return useQuery({
    queryKey: queryKeys.home(currentUserId()),
    queryFn: () => fetchHomeData(currentUserId()),
    staleTime: 10 * 60 * 1000,
  });
}

// ---------- Categories ----------

export function useCategories(): UseQueryResult<ApiCategory[], Error> {
  return useQuery({
    queryKey: queryKeys.categories(),
    queryFn: () => api.getCategories(1),
    staleTime: 30 * 60 * 1000,
  });
}

// ---------- Favorites ----------

export function useFavorites(
  userId: string | undefined
): UseQueryResult<Song[], Error> {
  return useQuery({
    queryKey: queryKeys.favorites(userId ?? ''),
    queryFn: async () =>
      adaptApiSongs(await api.getFavorites(userId!, 1)),
    enabled: !!userId,
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Optimistic favorite toggle. Updates every cached list that might contain
 * the song, rolls back on failure, invalidates the server list on success.
 */
export function useToggleFavorite() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.userId);

  return useMutation({
    mutationFn: async (song: Song) => {
      if (!song.apiId) throw new Error('Song has no server id');
      if (!userId) throw new Error('Not signed in');
      await api.toggleFavorite(song.apiId, userId);
      return song;
    },

    onMutate: async (song) => {
      if (!userId) return { previous: [] as { key: readonly unknown[]; data: unknown }[] };
      const favoritesKey = queryKeys.favorites(userId);
      await queryClient.cancelQueries({ queryKey: favoritesKey });

      // Snapshot every cached list that can contain this song so we can roll back.
      const relevantKeys = queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.queryKey)
        .filter(
          (key) =>
            key[0] === 'home' ||
            key[0] === 'favorites' ||
            key[0] === 'search' ||
            key[0] === 'allSongs' ||
            key[0] === 'categorySongs' ||
            key[0] === 'albumSongs' ||
            key[0] === 'artistSongs' ||
            key[0] === 'playlistSongs' ||
            key[0] === 'bannerSongs'
        );

      const previous = relevantKeys.map((key) => ({
        key,
        data: queryClient.getQueryData(key),
      }));

      const wasFavorite = song.isFavorite === true;
      const flip = (s: Song): Song =>
        s.apiId === song.apiId ? { ...s, isFavorite: !wasFavorite } : s;

      for (const key of relevantKeys) {
        const isFavoritesList = key[0] === 'favorites';
        // Flat lists: remove-or-(dedupe-then-)prepend so the song can never
        // appear twice in one array.
        const transform = (songs: Song[]): Song[] => {
          if (!isFavoritesList) return songs.map(flip);
          const without = songs.filter((s) => s.apiId !== song.apiId);
          return wasFavorite ? without : [{ ...song, isFavorite: true }, ...without];
        };

        queryClient.setQueryData(key, (old: unknown) => {
          // Screens using `useInfiniteQuery` cache pages, not a flat array.
          if (isInfiniteSongPages(old)) {
            if (!isFavoritesList) return mapInfinitePages(old, transform);
            // Paginated favorites: touch ONLY the first page. The old code
            // prepended the song to EVERY page, so liking a song from the
            // player duplicated it across pages → "two children with the same
            // key" crashes in the favorites FlatList.
            return {
              ...old,
              pages: old.pages.map((page, pageIndex) => {
                const without = page.items.filter((s) => s.apiId !== song.apiId);
                const items =
                  !wasFavorite && pageIndex === 0
                    ? [{ ...song, isFavorite: true }, ...without]
                    : without;
                return { ...page, items };
              }),
            };
          }
          if (Array.isArray(old)) return transform(old as Song[]);
          // Playlist detail wraps its songs (`{ detail, songs }`), so flip the
          // nested list rather than waiting for a refetch.
          if (
            old &&
            typeof old === 'object' &&
            Array.isArray((old as { songs?: unknown }).songs)
          ) {
            return {
              ...(old as object),
              songs: transform((old as { songs: Song[] }).songs),
            };
          }
          // Other object payloads (e.g. the home bundle) refetch on settle.
          return old;
        });
      }

      return { previous };
    },

    onError: (_err, _song, context) => {
      for (const snap of context?.previous ?? []) {
        queryClient.setQueryData(snap.key, snap.data);
      }
    },

    onSettled: (_data, _error, song) => {
      if (userId) {
        // Prefix match, so BOTH the flat favourites query and the paginated
        // `['favorites', 'infinite', userId]` variant are refreshed.
        queryClient.invalidateQueries({ queryKey: ['favorites'] });
        // Home is an object payload (not a song array), so the optimistic map
        // above skips it. Refetch it so its heart icons match the new state.
        queryClient.invalidateQueries({ queryKey: ['home'] });
        // Keep the complete-catalogue and playlist-detail caches honest even
        // if their optimistic payload shape changes later.
        queryClient.invalidateQueries({ queryKey: ['allSongs'] });
        queryClient.invalidateQueries({ queryKey: ['playlistSongs'] });
      }
      // Keep the player queue's favorite flag in sync (PlayerBar/queue hearts).
      const { queue } = usePlayerStore.getState();
      if (queue.tracks.some((t) => t.apiId === song.apiId)) {
        const wasFavorite = song.isFavorite === true;
        usePlayerStore.setState((state) => ({
          queue: {
            ...state.queue,
            tracks: state.queue.tracks.map((t) =>
              t.apiId === song.apiId ? { ...t, isFavorite: !wasFavorite } : t
            ),
          },
        }));
      }
    },
  });
}

// ---------- Search ----------

// ---------- Browse: albums / artists / playlists ----------

export function useAlbumSongs(
  albumId: number | undefined
): UseQueryResult<Song[], Error> {
  return useQuery({
    queryKey: queryKeys.albumSongs(albumId ?? 0, 1, currentUserId()),
    queryFn: async () =>
      adaptApiSongs(await api.getAlbumSongs(albumId!, 1, currentUserId())),
    enabled: albumId != null,
  });
}

export function useArtistSongs(
  artistName: string | undefined
): UseQueryResult<Song[], Error> {
  return useQuery({
    queryKey: queryKeys.artistSongs(artistName ?? '', 1, currentUserId()),
    queryFn: async () =>
      adaptApiSongs(await api.getArtistSongs(artistName!, 1, currentUserId())),
    enabled: !!artistName,
  });
}

export function usePlaylists(): UseQueryResult<ApiPlaylist[], Error> {
  return useQuery({
    queryKey: queryKeys.playlists(),
    queryFn: () => api.getPlaylists(1),
    staleTime: 15 * 60 * 1000,
  });
}

/**
 * Parallel fetch of every listed banner's songs; a single banner failing
 * resolves to an empty list instead of rejecting the batch. Shared by
 * useBannerSongsBatch() and the login-screen warm-up.
 */
export async function fetchBannerSongsBatch(
  bannerIds: number[],
  userId?: string
): Promise<Record<number, Song[]>> {
  const results = await Promise.all(
    bannerIds.map(async (bid) => {
      try {
        const songs = adaptApiSongs(await api.getBannerSongs(bid, 1, userId));
        return [bid, songs] as const;
      } catch {
        return [bid, [] as Song[]] as const;
      }
    })
  );
  return Object.fromEntries(results);
}

export function useBannerSongsBatch(
  bannerIds: number[]
): UseQueryResult<Record<number, Song[]>, Error> {
  return useQuery({
    queryKey: queryKeys.bannerSongsBatch(bannerIds, currentUserId()),
    queryFn: () => fetchBannerSongsBatch(bannerIds, currentUserId()),
    enabled: bannerIds.length > 0,
    staleTime: 10 * 60 * 1000,
  });
}

// ---------- Paginated (infinite) variants ----------
//
// These drive list screens with `onEndReached`. Each page is a `makePage`
// wrapper so `getNextPageParam` can compare against the backend's own row
// count instead of guessing when the list ends.

export function useAllSongsInfinite(): UseInfiniteQueryResult<
  InfiniteData<ApiPage<Song>>,
  Error
> {
  return useInfiniteQuery({
    queryKey: queryKeys.allSongsInfinite(currentUserId()),
    queryFn: ({ pageParam }) =>
      api
        .getAllSongs(pageParam, currentUserId())
        .then((raw) => makePage(raw, adaptApiSongs, pageParam)),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    staleTime: 2 * 60 * 1000,
  });
}

export function useFavoritesInfinite(
  userId: string | undefined
): UseInfiniteQueryResult<InfiniteData<ApiPage<Song>>, Error> {
  return useInfiniteQuery({
    queryKey: queryKeys.favoritesInfinite(userId ?? ''),
    queryFn: ({ pageParam }) =>
      api
        .getFavorites(userId!, pageParam)
        .then((raw) => makePage(raw, adaptApiSongs, pageParam)),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: !!userId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useAlbumsInfinite(): UseInfiniteQueryResult<
  InfiniteData<ApiPage<ApiAlbum>>,
  Error
> {
  return useInfiniteQuery({
    queryKey: queryKeys.albumsInfinite(),
    queryFn: ({ pageParam }) =>
      api.getAlbums(pageParam).then((raw) => makePage(raw, (rows) => rows, pageParam)),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    staleTime: 15 * 60 * 1000,
  });
}

export function useArtistsInfinite(): UseInfiniteQueryResult<
  InfiniteData<ApiPage<ApiArtist>>,
  Error
> {
  return useInfiniteQuery({
    queryKey: queryKeys.artistsInfinite(),
    queryFn: ({ pageParam }) =>
      api.getArtists(pageParam).then((raw) => makePage(raw, (rows) => rows, pageParam)),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    staleTime: 15 * 60 * 1000,
  });
}

export function useCategorySongsInfinite(
  catId: number | null
): UseInfiniteQueryResult<InfiniteData<ApiPage<Song>>, Error> {
  return useInfiniteQuery({
    queryKey: queryKeys.categorySongsInfinite(catId ?? 0, currentUserId()),
    queryFn: ({ pageParam }) =>
      api
        .getCategorySongs(catId!, pageParam, currentUserId())
        .then((raw) => makePage(raw, adaptApiSongs, pageParam)),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: catId != null,
  });
}

export function useSearchSongsInfinite(
  query: string,
  enabled = true
): UseInfiniteQueryResult<InfiniteData<ApiPage<Song>>, Error> {
  const trimmed = query.trim();
  return useInfiniteQuery({
    queryKey: queryKeys.searchInfinite('songs', trimmed, currentUserId()),
    queryFn: ({ pageParam }) =>
      api
        .searchSongs(trimmed, pageParam, currentUserId())
        .then((raw) => makePage(raw, adaptApiSongs, pageParam)),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: enabled && trimmed.length >= 2,
    staleTime: 60 * 1000,
  });
}

export function useSearchArtistsInfinite(
  query: string,
  enabled = true
): UseInfiniteQueryResult<InfiniteData<ApiPage<ApiArtist>>, Error> {
  const trimmed = query.trim();
  return useInfiniteQuery({
    queryKey: queryKeys.searchInfinite('artists', trimmed),
    queryFn: ({ pageParam }) =>
      api.searchArtists(trimmed, pageParam).then((raw) => makePage(raw, (rows) => rows, pageParam)),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: enabled && trimmed.length >= 2,
    staleTime: 60 * 1000,
  });
}

export function useSearchAlbumsInfinite(
  query: string,
  enabled = true
): UseInfiniteQueryResult<InfiniteData<ApiPage<ApiAlbum>>, Error> {
  const trimmed = query.trim();
  return useInfiniteQuery({
    queryKey: queryKeys.searchInfinite('albums', trimmed),
    queryFn: ({ pageParam }) =>
      api.searchAlbums(trimmed, pageParam).then((raw) => makePage(raw, (rows) => rows, pageParam)),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: enabled && trimmed.length >= 2,
    staleTime: 60 * 1000,
  });
}

