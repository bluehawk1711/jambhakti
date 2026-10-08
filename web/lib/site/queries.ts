/**
 * Shared React Query hooks over the site API — the single source of server
 * state for every page, card and rail (brief: "react query … keep the speed
 * fast and state synced").
 *
 * Cache policy mirrors mobile/lib/api/queries.ts: lists fresh for 30s,
 * mutations invalidate their keys so every mounted view updates together.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  extractList,
  extractObject,
  extractSection,
  siteApi,
  unwrapAuth,
} from "@/lib/site/api";
import { getSiteUser } from "@/lib/site/store/useSiteUser";
import type {
  ApiAlbum,
  ApiArtist,
  ApiBanner,
  ApiCategory,
  ApiPlaylist,
  ApiPlaylistDetail,
  ApiSong,
  ApiUser,
  HomePayload,
} from "@/lib/site/types";

const FRESH = 30_000;

export const siteQueryKeys = {
  home: (userId: number) => ["site", "home", userId] as const,
  latest: (page: number, userId: number) => ["site", "latest", page, userId] as const,
  allSongs: (page: number, userId: number) => ["site", "all-songs", page, userId] as const,
  categories: (page: number) => ["site", "categories", page] as const,
  categorySongs: (catId: number, page: number, userId: number) =>
    ["site", "category-songs", catId, page, userId] as const,
  albums: (page: number) => ["site", "albums", page] as const,
  albumSongs: (albumId: number, page: number, userId: number) =>
    ["site", "album-songs", albumId, page, userId] as const,
  artists: (page: number) => ["site", "artists", page] as const,
  artistSongs: (artistName: string, page: number, userId: number) =>
    ["site", "artist-songs", artistName, page, userId] as const,
  playlists: (page: number) => ["site", "playlists", page] as const,
  playlistDetail: (pid: number, page: number, userId: number) =>
    ["site", "playlist", pid, page, userId] as const,
  search: (text: string, type: string, page: number, userId: number) =>
    ["site", "search", text, type, page, userId] as const,
  favourites: (userId: number, page: number) => ["site", "favourites", userId, page] as const,
};

/** Favourite status varies by user — key on it so login refetches fresh. */
const userParam = (userId?: number) => userId ?? 0;

// ------------------------------------------------------------------ home

/** One call for the whole home payload (banners/trending/albums/artists). */
export function useHome(userId?: number) {
  const uid = userParam(userId);
  return useQuery({
    queryKey: siteQueryKeys.home(uid),
    queryFn: async () => {
      const data = await siteApi("home", { user_id: uid });
      return {
        banners: extractSection<ApiBanner>(data, "home_banner"),
        trending: extractSection<ApiSong>(data, "trending_songs"),
        albums: extractSection<ApiAlbum>(data, "latest_album"),
        artists: extractSection<ApiArtist>(data, "latest_artist"),
      } satisfies HomePayload;
    },
    staleTime: FRESH,
  });
}

// ----------------------------------------------------------------- lists

/**
 * Paged list reader shared by every list endpoint. The first row of each
 * page carries `total_records`, which drives hasMore + the skeleton count.
 */
function usePagedList<T>(
  key: readonly unknown[],
  method: string,
  params: Record<string, string | number | undefined>,
  page: number,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const data = await siteApi(method, { ...params, page });
      const items = extractList<T>(data);
      const first = items[0] as { total_records?: string | number } | undefined;
      const total = Number(first?.total_records ?? items.length);
      return { items, total };
    },
    staleTime: FRESH,
    enabled: options.enabled ?? true,
  });
}

export function useLatestSongs(page: number, userId?: number) {
  const uid = userParam(userId);
  return usePagedList<ApiSong>(
    siteQueryKeys.latest(page, uid),
    "latest",
    { user_id: uid },
    page,
  );
}

export function useAllSongs(page: number, userId?: number) {
  const uid = userParam(userId);
  return usePagedList<ApiSong>(
    siteQueryKeys.allSongs(page, uid),
    "all_songs",
    { user_id: uid },
    page,
  );
}

export function useCategories(page = 1) {
  return usePagedList<ApiCategory>(siteQueryKeys.categories(page), "cat_list", {}, page);
}

export function useCategorySongs(catId: number, page: number, userId?: number) {
  const uid = userParam(userId);
  return usePagedList<ApiSong>(
    siteQueryKeys.categorySongs(catId, page, uid),
    "cat_songs",
    { cat_id: catId, user_id: uid },
    page,
    { enabled: catId > 0 },
  );
}

export function useAlbums(page: number) {
  return usePagedList<ApiAlbum>(siteQueryKeys.albums(page), "album_list", {}, page);
}

export function useAlbumSongs(albumId: number, page: number, userId?: number) {
  const uid = userParam(userId);
  return usePagedList<ApiSong>(
    siteQueryKeys.albumSongs(albumId, page, uid),
    "album_songs",
    { album_id: albumId, user_id: uid },
    page,
    { enabled: albumId > 0 },
  );
}

export function useArtists(page: number) {
  return usePagedList<ApiArtist>(siteQueryKeys.artists(page), "artist_list", {}, page);
}

export function useArtistSongs(artistName: string, page: number, userId?: number) {
  const uid = userParam(userId);
  return usePagedList<ApiSong>(
    siteQueryKeys.artistSongs(artistName, page, uid),
    "artist_name_songs",
    { artist_name: artistName, user_id: uid },
    page,
    { enabled: artistName.trim().length > 0 },
  );
}

export function usePlaylists(page: number) {
  return usePagedList<ApiPlaylist>(siteQueryKeys.playlists(page), "playlist", {}, page);
}

/** Playlist detail answers with ONE row wrapping `songs_list`. */
export function usePlaylistSongs(pid: number, page: number, userId?: number) {
  const uid = userParam(userId);
  return useQuery({
    queryKey: siteQueryKeys.playlistDetail(pid, page, uid),
    queryFn: async () => {
      const data = await siteApi("playlist_songs", {
        playlist_id: pid,
        user_id: uid,
        page,
      });
      const detail = extractObject<ApiPlaylistDetail>(data);
      const songs = detail.songs_list ?? [];
      const total = Number(songs[0]?.total_records ?? songs.length);
      return { detail, songs, total };
    },
    staleTime: FRESH,
    enabled: pid > 0,
  });
}

// ---------------------------------------------------------------- search

export function useSongSearch(
  text: string,
  page: number,
  type: "songs" | "artist" | "album" | "" = "",
  userId?: number,
) {
  const uid = userParam(userId);
  const term = text.trim();
  return useQuery({
    queryKey: siteQueryKeys.search(term, type, page, uid),
    queryFn: async () => {
      const data = await siteApi("song_search", {
        search_text: term,
        search_type: type,
        user_id: uid,
        page,
      });
      const items = extractList<ApiSong & { artist_name?: string; aid?: number }>(data);
      const first = items[0] as { total_data?: string | number; total_records?: string | number }
        | undefined;
      const total = Number(first?.total_data ?? first?.total_records ?? items.length);
      return { items, total };
    },
    staleTime: 15_000,
    enabled: term.length >= 2,
  });
}

// ------------------------------------------------------------- favourites

export function useFavourites(page: number, userId?: number) {
  const uid = userParam(userId);
  return usePagedList<ApiSong>(
    siteQueryKeys.favourites(uid, page),
    "get_favourite_post",
    { user_id: uid, type: "song" },
    page,
    { enabled: uid > 0 },
  );
}

/** Toggle a favourite and sync every mounted list/rail that shows hearts. */
export function useToggleFavourite() {
  const qc = useQueryClient();
  return useMutation({
    // getState() at call time — the user can sign in between renders.
    mutationFn: (songId: number) =>
      siteApi("favourite_post", {
        post_id: songId,
        user_id: getSiteUser()?.userId ?? 0,
        type: "song",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["site", "favourites"] });
      void qc.invalidateQueries({ queryKey: ["site", "home"] });
      void qc.invalidateQueries({ queryKey: ["site", "latest"] });
      void qc.invalidateQueries({ queryKey: ["site", "all-songs"] });
    },
  });
}

// ------------------------------------------------------------------- auth

export function useSiteLogin() {
  return useMutation({
    mutationFn: (vars: { email: string; password: string }) =>
      siteApi("user_login", {
        email: vars.email,
        password: vars.password,
        type: "Normal",
      }).then((data) => extractObject<ApiUser>(data)),
  });
}

export function useSiteRegister() {
  return useMutation({
    mutationFn: (vars: { name: string; email: string; password: string }) =>
      siteApi("user_register", {
        name: vars.name,
        email: vars.email,
        password: vars.password,
        auth_id: "",
        type: "Normal",
        phone: "",
      }).then((data) => extractObject<ApiUser>(data)),
  });
}

/** Profile edit — user_profile_update (api.md §26); empty password keeps the old one. */
export function useSiteProfileUpdate() {
  return useMutation({
    mutationFn: (vars: {
      userId: number;
      name: string;
      email: string;
      phone: string;
      password?: string;
    }) =>
      siteApi("user_profile_update", {
        user_id: vars.userId,
        name: vars.name,
        email: vars.email,
        phone: vars.phone,
        password: vars.password ?? "",
      }).then((data) =>
        unwrapAuth<{ msg?: string; success?: string }>(data),
      ),
  });
}

/** forgot_pass — backend emails a reset (param is `user_email`). */
export function useSiteForgotPassword() {
  return useMutation({
    mutationFn: (email: string) =>
      siteApi("forgot_pass", { user_email: email }).then((data) =>
        unwrapAuth<{ msg?: string; success?: string }>(data),
      ),
  });
}
