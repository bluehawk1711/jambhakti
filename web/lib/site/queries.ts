/**
 * Shared React Query hooks over the site API — the single source of server
 * state for every page, card and rail (brief: "react query … keep the speed
 * fast and state synced").
 *
 * Cache policy mirrors mobile/lib/api/queries.ts: lists fresh for 30s,
 * mutations invalidate their keys so every mounted view updates together.
 */

import { useEffect } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import {
  extractList,
  extractObject,
  extractSection,
  siteApi,
  unwrapAuth,
} from "@/lib/site/api";
import {
  isFavourite,
  toSongIds,
  useSiteFavourites,
} from "@/lib/site/store/useSiteFavourites";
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
  allSongsInfinite: (userId: number) =>
    ["site", "all-songs", "infinite", userId] as const,
  categories: (page: number) => ["site", "categories", page] as const,
  categorySongs: (catId: number, page: number, userId: number) =>
    ["site", "category-songs", catId, page, userId] as const,
  albums: (page: number) => ["site", "albums", page] as const,
  albumSongs: (albumId: number, page: number, userId: number) =>
    ["site", "album-songs", albumId, page, userId] as const,
  song: (songId: number, userId: number) =>
    ["site", "song", songId, userId] as const,
  artists: (page: number) => ["site", "artists", page] as const,
  artistSongs: (artistName: string, page: number, userId: number) =>
    ["site", "artist-songs", artistName, page, userId] as const,
  playlists: (page: number) => ["site", "playlists", page] as const,
  playlistDetail: (pid: number, page: number, userId: number) =>
    ["site", "playlist", pid, page, userId] as const,
  search: (text: string, type: string, page: number, userId: number) =>
    ["site", "search", text, type, page, userId] as const,
  favourites: (userId: number, page: number) => ["site", "favourites", userId, page] as const,
  appDetails: () => ["site", "app-details"] as const,
};

/** Favourite status varies by user — key on it so login refetches fresh. */
const userParam = (userId?: number) => userId ?? 0;

/**
 * Total row count of a paged response. The backend does not name this field
 * the same way everywhere: most lists send `total_records`, but `all_songs`,
 * `get_favourite_post` and search send `total_songs` / `total_data`. Reading
 * only one name made those lists report a total of 10 (page 1) and stop.
 */
function readTotal(row: unknown, fallback: number): number {
  if (!row || typeof row !== "object") return fallback;
  const record = row as Record<string, unknown>;
  for (const key of ["total_records", "total_songs", "total_data"] as const) {
    const value = record[key];
    if (value === undefined || value === null || value === "") continue;
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallback;
}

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
 * page carries the row total (see readTotal), which drives hasMore + the
 * skeleton count.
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
      const total = readTotal(items[0], items.length);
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

/**
 * The whole catalogue, one page at a time — the /bhajans list.
 *
 * Same endpoint as `useAllSongs`, but with an infinite cursor so the page
 * appends the next page only as the listener scrolls. The catalogue is the
 * entire library: loading it in one request would hand the browser hundreds
 * of rows (and their artwork) before anybody asked for them.
 */
export function useAllSongsInfinite(userId?: number) {
  const uid = userParam(userId);
  return useInfiniteQuery({
    queryKey: siteQueryKeys.allSongsInfinite(uid),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const data = await siteApi("all_songs", { user_id: uid, page: pageParam });
      const items = extractList<ApiSong>(data);
      const total = readTotal(items[0], items.length);
      return { items, total };
    },
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.items.length, 0);
      // Stop when the server has nothing left: every page carries the row
      // total on its first row (readTotal), and a short page means the end too.
      const more = loaded < lastPage.total && lastPage.items.length > 0;
      return more ? allPages.length + 1 : undefined;
    },
    staleTime: FRESH,
  });
}

export function useSong(songId: number, userId?: number) {
  const uid = userParam(userId);
  return useQuery({
    queryKey: siteQueryKeys.song(songId, uid),
    queryFn: async () => {
      const data = await siteApi("single_song", {
        song_id: songId,
        user_id: uid,
      });
      return extractObject<ApiSong>(data);
    },
    staleTime: FRESH,
    enabled: songId > 0,
  });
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

/** Direct artist lookup for /artist/<id> links across the full catalogue. */
export function useArtistById(artistId: number) {
  return useQuery({
    queryKey: ["site", "artist-by-id", artistId],
    queryFn: async () => {
      const data = await siteApi("artist_list", { artist_id: artistId });
      return extractList<ApiArtist>(data)[0] ?? null;
    },
    staleTime: FRESH,
    enabled: artistId > 0,
  });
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
      const total = readTotal(songs[0], songs.length);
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
      const total = readTotal(items[0], items.length);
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

export interface ToggleFavouriteResult {
  songId: number;
  /** What the backend actually did: `success === "1"` inserts, "0" deletes. */
  added: boolean;
}

/**
 * Toggle a favourite and sync every mounted list/rail that shows hearts.
 *
 * The backend INSERTs on first call (`success: "1"`) and DELETEs on the
 * second (`success: "0"`), so the toast must follow the response — the old
 * code said "Added to Favourites" on every click, including removals.
 *
 * Robustness ("sometimes can't be liked" report):
 *  - ids are normalised (`"12"` vs `12` broke `includes()` matching),
 *  - the flip is optimistic with rollback on error,
 *  - an empty/error payload throws instead of silently marking success,
 *  - every site query is invalidated so no list keeps a stale snapshot.
 */
export function useToggleFavourite() {
  const qc = useQueryClient();
  return useMutation({
    // getState() at call time — the user can sign in between renders.
    mutationFn: async (songId: number): Promise<ToggleFavouriteResult> => {
      const id = Number(songId);
      if (!Number.isFinite(id) || id <= 0) {
        throw new Error("Invalid song id");
      }
      const data = await siteApi("favourite_post", {
        post_id: id,
        user_id: getSiteUser()?.userId ?? 0,
        type: "song",
      });
      const row = extractList<{ success?: string | number }>(data)[0];
      if (!row || row.success === undefined) {
        throw new Error("Unexpected favourite_post response");
      }
      const added = String(row.success) === "1";
      return { songId: id, added };
    },
    // Optimistic flip so the heart reacts on the first paint of the click.
    onMutate: (songId) => {
      const id = Number(songId);
      const prev = useSiteFavourites.getState().ids;
      useSiteFavourites.getState().mark(id, !isFavourite(id));
      return { prev, id };
    },
    // Roll back the optimistic flip and surface the failure once.
    onError: (_error, _songId, context) => {
      if (context) useSiteFavourites.setState({ ids: context.prev });
      toast.error("Could not update favourites");
    },
    onSuccess: ({ songId, added }) => {
      useSiteFavourites.getState().mark(songId, added);
    },
    // Every list that renders a heart (search/category/album/playlist pages
    // included) refetches its `is_favourite` snapshot together.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["site"] });
    },
  });
}

/** Toast copy that mirrors what the backend actually did. */
export function favouriteToast(result: ToggleFavouriteResult): {
  kind: "success" | "info";
  message: string;
} {
  return result.added
    ? { kind: "success", message: "Added to Favourites" }
    : { kind: "info", message: "Removed from Favourites" };
}

/** Reactive "is this song liked?" for the filled hearts. */
export function useIsFavourite(songId?: number): boolean {
  const id = Number(songId ?? 0);
  return useSiteFavourites((state) =>
    Number.isFinite(id) && id > 0 ? state.ids.includes(id) : false,
  );
}

/**
 * Keeps the favourite index warm: mounts the first favourites page and merges
 * it (plus every later page that hits the cache) into `useSiteFavourites`.
 * Renders nothing — drop it in the shell.
 */
export function useSyncFavourites(userId?: number) {
  const favourites = useFavourites(1, userId);
  const seed = useSiteFavourites((s) => s.seed);
  const items = favourites.data?.items;

  useEffect(() => {
    if (items) seed(toSongIds(items));
  }, [items, seed]);
}

// ------------------------------------------------------------------- auth

export function useSiteLogin() {
  return useMutation({
    // unwrapAuth (not extractObject): the backend answers a bad email or a
    // bad password with success:"0" and a message ("Email is not found !").
    // extractObject handed that failure row to the caller as if it were a
    // user, so the modal ended up saying "the API returned no user id"
    // instead of "account not found".
    mutationFn: (vars: { email: string; password: string }) =>
      siteApi("user_login", {
        email: vars.email,
        password: vars.password,
        type: "Normal",
      }).then((data) => unwrapAuth<ApiUser>(data)),
  });
}

export function useSiteGoogleLogin() {
  return useMutation({
    // unwrapAuth (not extractObject): success:"0" must surface Google's
    // rejection reason (unverified email, unlinked account…), not a generic
    // "no user id" toast.
    mutationFn: (idToken: string) =>
      siteApi("user_google_login", { id_token: idToken }).then((data) =>
        unwrapAuth<ApiUser>(data),
      ),
  });
}

export function useSiteRegister() {
  return useMutation({
    // Same reasoning as useSiteLogin: a rejected registration (email taken,
    // weak password) arrives as success:"0" and must become an error, not a
    // user object without an id.
    mutationFn: (vars: { name: string; email: string; password: string }) =>
      siteApi("user_register", {
        name: vars.name,
        email: vars.email,
        password: vars.password,
        auth_id: "",
        type: "Normal",
        phone: "",
      }).then((data) => unwrapAuth<ApiUser>(data)),
  });
}

/** The listener's server-side profile row (api.php `user_profile`). */
export interface SiteProfile {
  user_id: number;
  name: string;
  email: string;
  phone: string;
  avatar_url: string;
}

/**
 * The signed-in listener's row as the database holds it.
 *
 * The persisted session only carries id / name / email / avatar, so the phone
 * number lives here: without this read the edit form always started blank and
 * saving would have written an empty phone over the stored one.
 */
export function useSiteProfile(userId?: number) {
  const uid = userParam(userId);
  return useQuery({
    queryKey: ["site", "profile", uid],
    queryFn: async () => {
      const data = await siteApi("user_profile", { user_id: uid });
      const row = unwrapAuth<{
        success?: string | number;
        msg?: string;
        user_id?: number | string;
        name?: string;
        email?: string;
        phone?: string;
        avatar_url?: string;
      }>(data);
      return {
        user_id: Number(row.user_id ?? uid),
        name: String(row.name ?? ""),
        email: String(row.email ?? ""),
        phone: String(row.phone ?? ""),
        avatar_url: String(row.avatar_url ?? ""),
      } satisfies SiteProfile;
    },
    staleTime: FRESH,
    enabled: uid > 0,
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

/**
 * Backend app identity (tbl_settings) — version, contact email, website and
 * brand name for the Profile / Settings screens. Static rows, so it barely
 * ever refetches.
 */
export interface SiteAppDetails {
  app_name?: string;
  app_version?: string;
  app_email?: string;
  app_website?: string;
  /** Public store links; either may be absent/empty (migration 009). */
  play_store_url?: string;
  app_store_url?: string;
  app_developed_by?: string;
  /** Stored logo filename (tbl_settings.app_logo). */
  app_logo?: string;
  /** Absolute URL of the stored logo (falls back to the brand SVG). */
  app_logo_url?: string;
}

export function useAppDetails() {
  return useQuery({
    queryKey: siteQueryKeys.appDetails(),
    queryFn: async () => {
      const data = await siteApi("app_details", {});
      return extractObject<SiteAppDetails>(data);
    },
    staleTime: 5 * 60_000,
  });
}

/**
 * forgot_pass — step 1 of the reset: the backend emails a short code.
 *
 * The password is NOT changed here (it used to be replaced and emailed in
 * clear text) and the reply is generic — it never reveals whether the
 * address is registered.
 */
export function useSiteForgotPassword() {
  return useMutation({
    mutationFn: (email: string) =>
      siteApi("forgot_pass", { user_email: email }).then((data) =>
        unwrapAuth<{ msg?: string; success?: string }>(data),
      ),
  });
}

/**
 * reset_password — step 2: present the emailed code and set the new
 * password. The server revokes every session of that account on success.
 */
export function useSiteResetPassword() {
  return useMutation({
    mutationFn: (vars: { email: string; code: string; newPassword: string }) =>
      siteApi("reset_password", {
        user_email: vars.email,
        code: vars.code,
        new_password: vars.newPassword,
      }).then((data) => unwrapAuth<{ msg?: string; success?: string }>(data)),
  });
}
