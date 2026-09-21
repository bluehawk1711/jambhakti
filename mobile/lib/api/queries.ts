import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { queryKeys } from './queryKeys';
import { api } from './apiMethods';
import { adaptApiSong, adaptApiSongs } from './apiAdapter';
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

export function useHome(): UseQueryResult<HomeData, Error> {
  return useQuery({
    queryKey: queryKeys.home(currentUserId()),
    queryFn: async (): Promise<HomeData> => {
      const data = await api.getHomeAll(currentUserId());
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
    },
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

export function useCategorySongs(
  catId: number | null
): UseQueryResult<Song[], Error> {
  return useQuery({
    queryKey: queryKeys.categorySongs(catId ?? 0, currentUserId()),
    queryFn: async () =>
      adaptApiSongs(await api.getCategorySongs(catId!, 1, currentUserId())),
    enabled: catId != null,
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
            key[0] === 'categorySongs' ||
            key[0] === 'albumSongs' ||
            key[0] === 'artistSongs' ||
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
        queryClient.setQueryData<Song[]>(key, (old) => {
          if (!old || !Array.isArray(old)) return old;
          if (key[0] === 'favorites') {
            return wasFavorite
              ? old.filter((s) => s.apiId !== song.apiId)
              : [{ ...song, isFavorite: true }, ...old];
          }
          return old.map(flip);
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
        queryClient.invalidateQueries({
          queryKey: queryKeys.favorites(userId),
        });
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

export function useSearchSongs(
  query: string
): UseQueryResult<Song[], Error> {
  const trimmed = query.trim();
  return useQuery({
    queryKey: queryKeys.search('songs', trimmed, currentUserId()),
    queryFn: async () =>
      adaptApiSongs(await api.searchSongs(trimmed, 1, currentUserId())),
    enabled: trimmed.length >= 2,
    staleTime: 60 * 1000,
  });
}

export function useSearchArtists(
  query: string
): UseQueryResult<ApiArtist[], Error> {
  const trimmed = query.trim();
  return useQuery({
    queryKey: queryKeys.search('artists', trimmed),
    queryFn: () => api.searchArtists(trimmed, 1),
    enabled: trimmed.length >= 2,
    staleTime: 60 * 1000,
  });
}

export function useSearchAlbums(
  query: string
): UseQueryResult<ApiAlbum[], Error> {
  const trimmed = query.trim();
  return useQuery({
    queryKey: queryKeys.search('albums', trimmed),
    queryFn: () => api.searchAlbums(trimmed, 1),
    enabled: trimmed.length >= 2,
    staleTime: 60 * 1000,
  });
}

// ---------- Browse: albums / artists / playlists ----------

export function useAlbums(page = 1): UseQueryResult<ApiAlbum[], Error> {
  return useQuery({
    queryKey: queryKeys.albums(page),
    queryFn: () => api.getAlbums(page),
    staleTime: 15 * 60 * 1000,
  });
}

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

export function useArtists(page = 1): UseQueryResult<ApiArtist[], Error> {
  return useQuery({
    queryKey: queryKeys.artists(page),
    queryFn: () => api.getArtists(page),
    staleTime: 15 * 60 * 1000,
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

export function useBannerSongsBatch(
  bannerIds: number[]
): UseQueryResult<Record<number, Song[]>, Error> {
  return useQuery({
    queryKey: queryKeys.bannerSongsBatch(bannerIds, currentUserId()),
    queryFn: async () => {
      // Parallel — was a sequential for/await loop adding seconds to home load.
      const results = await Promise.all(
        bannerIds.map(async (bid) => {
          try {
            const songs = adaptApiSongs(
              await api.getBannerSongs(bid, 1, currentUserId())
            );
            return [bid, songs] as const;
          } catch {
            return [bid, [] as Song[]] as const;
          }
        })
      );
      return Object.fromEntries(results);
    },
    enabled: bannerIds.length > 0,
    staleTime: 10 * 60 * 1000,
  });
}

// ---------- Single song (used by signed-URL refresh) ----------

export function useSong(
  songId: number | null
): UseQueryResult<Song | null, Error> {
  return useQuery({
    queryKey: queryKeys.song(songId ?? 0, currentUserId()),
    queryFn: async () => {
      const raw = await api.getSong(songId!, currentUserId());
      return raw ? adaptApiSong(raw) : null;
    },
    enabled: songId != null,
    staleTime: 5 * 60 * 1000,
  });
}
