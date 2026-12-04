import { api } from './apiMethods';
import { adaptApiSongs } from './apiAdapter';
import { useAuthStore } from '@/lib/store/useAuthStore';
import type { Song } from '@/types/song';

/**
 * User-created playlists — server-backed so a playlist made on the web
 * player shows up here and vice versa (the previous implementation kept them
 * in this device's SQLite only).
 *
 * Function signatures intentionally mirror `lib/db/database.ts`'s playlist
 * helpers, so screens keep calling `createPlaylist` / `getAllPlaylists` /
 * `getPlaylistSongs` … they just import them from here.
 *
 * id scheme: `u-<server id>` — the same prefix the web player uses, so both
 * platforms can tell a user playlist apart from a numeric editorial `pid`
 * (mobile's /playlists/[id] route serves both kinds).
 *
 * NOTE: the SQLite playlist helpers in lib/db/database.ts are now unused by
 * the app; they remain only for old local data / future offline work.
 */

const ID_PREFIX = 'u-';

/** `u-12` → 12; null for anything that isn't a user playlist id. */
function serverId(id: string): number | null {
  if (!id.startsWith(ID_PREFIX)) return null;
  const n = parseInt(id.slice(ID_PREFIX.length), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function requireUserId(): string {
  const userId = useAuthStore.getState().userId;
  if (!userId) throw new Error('Not signed in');
  return userId;
}

export interface PlaylistRow {
  id: string;
  name: string;
  description: string;
  type: string;
  createdAt: number;
  songCount: number;
}

export async function createPlaylist(
  name: string,
  _description?: string
): Promise<string> {
  const result = await api.createUserPlaylist(requireUserId(), name);
  if (!result.playlist_id) {
    throw new Error(result.msg || 'Could not create playlist');
  }
  return `${ID_PREFIX}${result.playlist_id}`;
}

export async function deletePlaylist(id: string): Promise<void> {
  const pid = serverId(id);
  if (!pid) return;
  await api.deleteUserPlaylist(requireUserId(), pid);
}

export async function renamePlaylist(id: string, name: string): Promise<void> {
  const pid = serverId(id);
  if (!pid) return;
  await api.renameUserPlaylist(requireUserId(), pid, name);
}

/**
 * Append songs (server dedupes); returns how many were actually added.
 * Songs without a server id can't be persisted and are skipped — mirrors the
 * old SQLite loop's `if (!song.id) continue`.
 */
export async function addSongsToPlaylist(
  playlistId: string,
  songs: Song[]
): Promise<number> {
  const pid = serverId(playlistId);
  if (!pid) return 0;
  const ids = songs
    .map((s) => s.apiId)
    .filter((n): n is number => typeof n === 'number' && n > 0);
  if (ids.length === 0) return 0;
  const result = await api.addUserPlaylistSongs(requireUserId(), pid, ids);
  return typeof result.added === 'number' ? result.added : ids.length;
}

export async function removeSongFromPlaylist(
  playlistId: string,
  songId: string
): Promise<void> {
  const pid = serverId(playlistId);
  const sid = parseInt(songId, 10);
  if (!pid || !Number.isFinite(sid)) return;
  await api.removeUserPlaylistSong(requireUserId(), pid, sid);
}

export async function getAllPlaylists(): Promise<PlaylistRow[]> {
  const rows = await api.getUserPlaylists(requireUserId());
  return rows.map((row) => ({
    id: `${ID_PREFIX}${row.playlist_id}`,
    name: row.playlist_name,
    description: '',
    type: 'user',
    // Server stores seconds; SQLite used milliseconds — keep ms for callers.
    createdAt: Number(row.created_at || 0) * 1000,
    songCount: Number(row.total_songs) || 0,
  }));
}

/**
 * Songs of a playlist. `u-…` reads a user playlist; a bare numeric id is an
 * editorial playlist (the Library tab opens those through this same route).
 */
export async function getPlaylistSongs(playlistId: string): Promise<Song[]> {
  const userId = useAuthStore.getState().userId ?? undefined;
  const pid = serverId(playlistId);
  if (pid) {
    const detail = await api.getUserPlaylistSongs(requireUserId(), pid);
    return adaptApiSongs(detail.songs_list || []);
  }
  const editorialId = parseInt(playlistId, 10);
  if (!Number.isFinite(editorialId)) return [];
  const detail = await api.getPlaylistSongs(editorialId, 1, userId);
  return adaptApiSongs(detail.songs_list || []);
}

/** Single adjacent move — kept for API parity with the SQLite helper. */
export async function moveSongInPlaylist(
  playlistId: string,
  from: number,
  to: number
): Promise<void> {
  const songs = await getPlaylistSongs(playlistId);
  if (from === to || from < 0 || to < 0 || from >= songs.length || to >= songs.length) {
    return;
  }
  const order: string[] = [];
  for (const s of songs) {
    if (!s.id) return; // a song without an id can't be persisted — abort
    order.push(s.id);
  }
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  await reorderPlaylistSongs(playlistId, order);
}

/** Persist a full drag-produced permutation (`order[i]` = song id at rank i). */
export async function reorderPlaylistSongs(
  playlistId: string,
  order: string[]
): Promise<void> {
  const pid = serverId(playlistId);
  if (!pid) return;
  const ids = order
    .map((s) => parseInt(s, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (ids.length === 0) return;
  const result = await api.reorderUserPlaylist(requireUserId(), pid, ids);
  if (Number(result.success) !== 1) throw new Error(result.msg || 'Could not reorder playlist');
}
