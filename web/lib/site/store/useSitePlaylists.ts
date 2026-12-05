/**
 * User-created playlists — SERVER-backed (tbl_user_playlists via /api/site),
 * so a playlist made here shows up in the mobile app and vice versa.
 *
 * This used to be localStorage-only (the "web twin" of mobile's SQLite
 * copies), which meant the two platforms could never see each other's
 * playlists. Editorial playlists stay server-side (usePlaylists /
 * usePlaylistSongs); ones the listener creates live in their account.
 *
 * id scheme: "u-<server id>" so /playlist/[id] can tell them apart from the
 * numeric editorial pids — the exact scheme the mobile app now uses too.
 *
 * Loads itself on first import in the browser; consumers just read
 * `playlists`. Sign-in/out re-loads via a useSiteUser subscription.
 */

import { create } from "zustand";

import { extractList, extractObject, siteApi, SiteApiError } from "@/lib/site/api";
import { toPlayableTrack } from "@/lib/site/mappers";
import type { ApiSong, PlayableTrack } from "@/lib/site/types";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

export interface UserPlaylist {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Full playable copies — enough to render rows and queue playback. */
  tracks: PlayableTrack[];
}

interface SitePlaylistsState {
  playlists: UserPlaylist[];
  /** True once the first server load finished (or skipped while signed out). */
  loaded: boolean;
  /** Fetch the account's playlists (idempotent — safe to call anywhere). */
  load: () => Promise<void>;
  /** Create an empty (or pre-filled) playlist; returns the new `u-…` id. */
  create: (name: string, tracks?: PlayableTrack[]) => Promise<string>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Append tracks (server dedupes); returns how many were added. */
  addTracks: (id: string, tracks: PlayableTrack[]) => Promise<number>;
  removeTrack: (id: string, songId: number) => Promise<void>;
  reorderTracks: (id: string, from: number, to: number, expectedTracks: PlayableTrack[]) => Promise<void>;
}

/** Server row from user_playlists (includes its songs). */
interface ApiUserPlaylist {
  playlist_id: number;
  playlist_name: string;
  total_songs?: number | string;
  created_at?: number | string;
  updated_at?: number | string;
  songs_list?: ApiSong[];
}

const LEGACY_STORAGE_KEY = "jambhakti_site_playlists";
const MIGRATED_FLAG_KEY = "jambhakti_site_playlists_migrated";
const pendingReorders = new Set<string>();

function normaliseName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Non-reactive user id inside actions (0 = signed out). */
function currentUserId(): number {
  return useSiteUser.getState().user?.userId ?? 0;
}

/**
 * Mutations answer with success: 0 inside a 200 response — surface those as
 * errors so callers can toast instead of silently "succeeding".
 */
function unwrapMutation<T>(data: unknown): T {
  const row = extractObject<T & { success?: string | number; msg?: string }>(
    data,
  );
  if (Number(row.success ?? 1) < 1) {
    throw new SiteApiError(row.msg || "Request failed");
  }
  return row;
}

function serverPlaylistId(id: string): number | null {
  if (!id.startsWith("u-")) return null;
  const n = parseInt(id.slice(2), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function toUserPlaylist(row: ApiUserPlaylist): UserPlaylist {
  return {
    id: `u-${row.playlist_id}`,
    name: row.playlist_name,
    // Server stores seconds; the old local store used milliseconds.
    createdAt: Number(row.created_at || 0) * 1000,
    updatedAt: Number(row.updated_at || 0) * 1000,
    tracks: (row.songs_list ?? []).map((song) => toPlayableTrack(song)),
  };
}

function dedupe(tracks: PlayableTrack[]): PlayableTrack[] {
  const seen = new Set<number>();
  return tracks.filter((track) => {
    if (seen.has(track.id)) return false;
    seen.add(track.id);
    return true;
  });
}

/**
 * One-time move of this browser's legacy localStorage playlists into the
 * account. Failure leaves the data + flag untouched so the next load retries —
 * nothing is ever dropped before the server has it.
 */
async function migrateLegacyPlaylists(userId: number): Promise<void> {
  try {
    if (typeof localStorage === "undefined") return;
    if (localStorage.getItem(MIGRATED_FLAG_KEY)) return;
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(MIGRATED_FLAG_KEY, "1");
      return;
    }
    const parsed = JSON.parse(raw) as { state?: { playlists?: UserPlaylist[] } };
    const legacy = parsed.state?.playlists ?? [];
    for (const playlist of legacy) {
      const created = unwrapMutation<{ playlist_id: number }>(
        await siteApi("create_user_playlist", {
          user_id: userId,
          name: playlist.name,
        }),
      );
      const songIds = dedupe(playlist.tracks)
        .map((track) => Number(track.id))
        .filter((id) => Number.isFinite(id) && id > 0);
      if (songIds.length > 0) {
        await siteApi("add_user_playlist_songs", {
          user_id: userId,
          playlist_id: created.playlist_id,
          // siteApi params are scalars — CSV, which the backend accepts.
          song_ids: songIds.join(","),
        });
      }
    }
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    localStorage.setItem(MIGRATED_FLAG_KEY, "1");
  } catch (error) {
    console.error("[playlists] legacy migration failed — will retry", error);
  }
}

export const useSitePlaylists = create<SitePlaylistsState>()((set, get) => ({
  playlists: [],
  loaded: false,

  load: async () => {
    if (get().loaded) return;
    const userId = currentUserId();
    if (userId <= 0) {
      // Signed out — nothing to fetch. The useSiteUser subscription below
      // re-loads the moment a session appears.
      set({ playlists: [], loaded: true });
      return;
    }
    try {
      await migrateLegacyPlaylists(userId);
      const data = await siteApi("user_playlists", { user_id: userId });
      const rows = extractList<ApiUserPlaylist>(data);
      set({ playlists: rows.map(toUserPlaylist), loaded: true });
    } catch (error) {
      console.error("[playlists] load failed", error);
      // Keep loaded:false so the next consumer call retries.
      set({ loaded: false });
    }
  },

  create: async (name, tracks = []) => {
    const userId = currentUserId();
    if (userId <= 0) throw new SiteApiError("Sign in to create playlists");
    const created = unwrapMutation<{ playlist_id: number }>(
      await siteApi("create_user_playlist", {
        user_id: userId,
        name: normaliseName(name) || "My playlist",
      }),
    );
    const id = `u-${created.playlist_id}`;
    const playlist: UserPlaylist = {
      id,
      name: normaliseName(name) || "My playlist",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      tracks: dedupe(tracks),
    };
    // Newest first — sidebar and library lead with fresh playlists.
    set((state) => ({ playlists: [playlist, ...state.playlists] }));

    if (playlist.tracks.length > 0) {
      const songIds = playlist.tracks
        .map((track) => Number(track.id))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (songIds.length > 0) {
        try {
          await siteApi("add_user_playlist_songs", {
            user_id: userId,
            playlist_id: created.playlist_id,
            song_ids: songIds.join(","),
          });
        } catch (error) {
          // Playlist exists without its seed songs — surface, don't roll back.
          console.error("[playlists] seeding tracks failed", error);
        }
      }
    }
    return id;
  },

  rename: async (id, name) => {
    const pid = serverPlaylistId(id);
    const userId = currentUserId();
    if (!pid || userId <= 0) return;
    const next = normaliseName(name);
    if (!next) return;
    try {
      unwrapMutation(
        await siteApi("rename_user_playlist", {
          user_id: userId,
          playlist_id: pid,
          name: next,
        }),
      );
      set((state) => ({
        playlists: state.playlists.map((playlist) =>
          playlist.id === id
            ? { ...playlist, name: next, updatedAt: Date.now() }
            : playlist,
        ),
      }));
    } catch (error) {
      console.error("[playlists] rename failed", error);
    }
  },

  remove: async (id) => {
    const pid = serverPlaylistId(id);
    const userId = currentUserId();
    if (!pid || userId <= 0) return;
    try {
      unwrapMutation(
        await siteApi("delete_user_playlist", {
          user_id: userId,
          playlist_id: pid,
        }),
      );
      set((state) => ({
        playlists: state.playlists.filter((playlist) => playlist.id !== id),
      }));
    } catch (error) {
      console.error("[playlists] delete failed", error);
    }
  },

  addTracks: async (id, tracks) => {
    const pid = serverPlaylistId(id);
    const userId = currentUserId();
    if (!pid || userId <= 0) throw new SiteApiError("Sign in to edit playlists");
    const songIds = dedupe(tracks)
      .map((track) => Number(track.id))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (songIds.length === 0) return 0;

    const result = unwrapMutation<{ added?: number }>(
      await siteApi("add_user_playlist_songs", {
        user_id: userId,
        playlist_id: pid,
        song_ids: songIds.join(","),
      }),
    );
    const added = Number(result.added ?? 0);

    // Mirror the server's membership: it appends any id not already present
    // (skipping duplicates ANYWHERE in the list), so the client-side "what's
    // new" check is against known tracks — not a positional slice.
    if (added > 0) {
      const sentIds = new Set(songIds);
      set((state) => ({
        playlists: state.playlists.map((playlist) => {
          if (playlist.id !== id) return playlist;
          const known = new Set(playlist.tracks.map((t) => t.id));
          const fresh = tracks.filter(
            (track) => sentIds.has(track.id) && !known.has(track.id),
          );
          if (fresh.length === 0) return playlist;
          return {
            ...playlist,
            tracks: [...playlist.tracks, ...fresh],
            updatedAt: Date.now(),
          };
        }),
      }));
    }
    return added;
  },

  reorderTracks: async (id, from, to, expectedTracks) => {
    const pid = serverPlaylistId(id);
    const userId = currentUserId();
    const tracks = get().playlists.find((playlist) => playlist.id === id)?.tracks;
    const key = `${userId}:${id}`;
    if (!pid || userId <= 0 || tracks !== expectedTracks || pendingReorders.has(key)
      || from === to || !tracks[from] || !tracks[to]) return;

    const ordered = [...tracks];
    const [moved] = ordered.splice(from, 1);
    ordered.splice(to, 0, moved);
    const ids = ordered.map((track) => track.id);
    pendingReorders.add(key);
    try {
      unwrapMutation(await siteApi("reorder_user_playlist", {
        user_id: userId,
        playlist_id: pid,
        order: ids.join(","),
      }));
      if (currentUserId() !== userId) return;
      const ranks = new Map(ids.map((songId, rank) => [songId, rank]));
      set((state) => ({
        playlists: state.playlists.map((playlist) => playlist.id === id ? {
          ...playlist,
          tracks: [...playlist.tracks].sort((a, b) =>
            (ranks.get(a.id) ?? ids.length) - (ranks.get(b.id) ?? ids.length)),
          updatedAt: Date.now(),
        } : playlist),
      }));
    } finally {
      pendingReorders.delete(key);
    }
  },

  removeTrack: async (id, songId) => {
    const pid = serverPlaylistId(id);
    const userId = currentUserId();
    if (!pid || userId <= 0) return;
    try {
      unwrapMutation(
        await siteApi("remove_user_playlist_song", {
          user_id: userId,
          playlist_id: pid,
          song_id: songId,
        }),
      );
      set((state) => ({
        playlists: state.playlists.map((playlist) =>
          playlist.id === id
            ? {
                ...playlist,
                tracks: playlist.tracks.filter((t) => t.id !== songId),
                updatedAt: Date.now(),
              }
            : playlist,
        ),
      }));
    } catch (error) {
      console.error("[playlists] remove track failed", error);
    }
  },
}));

/** Non-reactive reads for callbacks. */
export const getSitePlaylists = () => useSitePlaylists.getState();

/** First-4-art collage source for cards/heroes (parity with PlaylistArt). */
export function playlistCover(playlist: UserPlaylist): string {
  return playlist.tracks[0]?.artwork ?? "";
}

// --------------------------------------------------------- bootstrap
if (typeof window !== "undefined") {
  // Fetch as soon as the store is first imported in the browser — consumers
  // (sidebar, library, dialogs) just read `playlists`.
  void useSitePlaylists.getState().load();

  // Sign-in/out swaps the account's playlists (and wipes the old ones).
  useSiteUser.subscribe((state, previous) => {
    if (state.user?.userId === previous.user?.userId) return;
    useSitePlaylists.setState({ playlists: [], loaded: false });
    void useSitePlaylists.getState().load();
  });
}
