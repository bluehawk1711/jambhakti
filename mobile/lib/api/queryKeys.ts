/**
 * Central query key factory. Every React Query key lives here so
 * invalidation stays type-safe and collision-free.
 */
export const queryKeys = {
  // Home (single payload powers banners + trending + albums + artists)
  home: (userId?: string) => ['home', userId ?? 'guest'] as const,

  categories: () => ['categories'] as const,

  categorySongs: (catId: number, userId?: string) =>
    ['categorySongs', catId, userId ?? 'guest'] as const,

  allSongs: (page: number, userId?: string) =>
    ['allSongs', page, userId ?? 'guest'] as const,
  allSongsInfinite: (userId?: string) =>
    ['allSongs', 'infinite', userId ?? 'guest'] as const,

  favorites: (userId: string) => ['favorites', userId] as const,

  // Infinite variants keep the same first element as their array counterparts,
  // so existing mutation filters (key[0] === 'favorites', 'albums', ...) still
  // find them.
  favoritesInfinite: (userId: string) =>
    ['favorites', 'infinite', userId] as const,
  albumsInfinite: () => ['albums', 'infinite'] as const,
  artistsInfinite: () => ['artists', 'infinite'] as const,
  categorySongsInfinite: (catId: number, userId?: string) =>
    ['categorySongs', 'infinite', catId, userId ?? 'guest'] as const,
  searchInfinite: (
    type: 'songs' | 'artists' | 'albums',
    query: string,
    userId?: string
  ) => ['search', type, query, userId ?? 'guest', 'infinite'] as const,

  playlists: () => ['playlists'] as const,

  playlistSongs: (playlistId: number, page: number, userId?: string) =>
    ['playlistSongs', playlistId, page, userId ?? 'guest'] as const,

  albums: (page: number) => ['albums', page] as const,

  albumSongs: (albumId: number, page: number, userId?: string) =>
    ['albumSongs', albumId, page, userId ?? 'guest'] as const,

  artists: (page: number) => ['artists', page] as const,

  artistSongs: (artistName: string, page: number, userId?: string) =>
    ['artistSongs', artistName, page, userId ?? 'guest'] as const,

  bannerSongs: (bannerId: number, userId?: string) =>
    ['bannerSongs', bannerId, userId ?? 'guest'] as const,

  /** One cached query fetching songs for every banner missing embedded songs. */
  bannerSongsBatch: (bannerIds: number[], userId?: string) =>
    ['bannerSongsBatch', [...bannerIds].sort((a, b) => a - b).join(','), userId ?? 'guest'] as const,

  search: (
    type: 'songs' | 'artists' | 'albums',
    query: string,
    userId?: string
  ) => ['search', type, query, userId ?? 'guest'] as const,

  recentSongs: (songIds: string, userId?: string) =>
    ['recentSongs', songIds, userId ?? 'guest'] as const,

  song: (songId: number, userId?: string) =>
    ['song', songId, userId ?? 'guest'] as const,
} as const;
