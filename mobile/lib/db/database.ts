import * as SQLite from "expo-sqlite";
import type { Song } from "@/types/song";

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  // Memoize the open+init promise so concurrent callers share one connection.
  // A bare `if (!db)` raced and produced `prepareAsync` NPEs on a half-open DB.
  if (!dbPromise) {
    dbPromise = (async () => {
      const database = await SQLite.openDatabaseAsync("jambhakti.db");
      await initDatabase(database);
      return database;
    })().catch((err) => {
      dbPromise = null; // allow retry on next call
      throw err;
    });
  }
  return dbPromise;
}

async function initDatabase(database: SQLite.SQLiteDatabase) {
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    -- WAL + NORMAL: one fsync per checkpoint instead of one per commit.
    PRAGMA synchronous = NORMAL;
    -- SQLite ignores ON DELETE CASCADE unless this is enabled per connection.
    -- Without it, deleting a song left orphan rows in favorites,
    -- playlist_songs and recent_plays.
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS songs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      album TEXT DEFAULT '',
      duration REAL DEFAULT 0,
      genre TEXT DEFAULT '',
      year TEXT DEFAULT '',
      coverArt TEXT DEFAULT '',
      uri TEXT NOT NULL,
      localUri TEXT DEFAULT '',
      size REAL DEFAULT 0,
      playCount INTEGER DEFAULT 0,
      lastPlayedAt INTEGER DEFAULT 0,
      lyrics TEXT DEFAULT '',
      syncedLyrics TEXT DEFAULT '',
      apiId INTEGER,
      streamUrl TEXT DEFAULT '',
      thumbnailUrl TEXT DEFAULT '',
      downloadUrl TEXT DEFAULT '',
      category TEXT DEFAULT '',
      categoryName TEXT DEFAULT '',
      isFavorite INTEGER DEFAULT 0,
      isDownloaded INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      type TEXT DEFAULT 'user',
      createdAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS playlist_songs (
      playlistId TEXT NOT NULL,
      songId TEXT NOT NULL,
      addedAt INTEGER NOT NULL,
      PRIMARY KEY (playlistId, songId),
      FOREIGN KEY (playlistId) REFERENCES playlists(id) ON DELETE CASCADE,
      FOREIGN KEY (songId) REFERENCES songs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favorites (
      songId TEXT PRIMARY KEY,
      addedAt INTEGER NOT NULL,
      FOREIGN KEY (songId) REFERENCES songs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recent_plays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      songId TEXT NOT NULL,
      playedAt INTEGER NOT NULL,
      FOREIGN KEY (songId) REFERENCES songs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS api_cache (
      key TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      expiresAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS listening_stats (
      userId TEXT PRIMARY KEY,
      seconds REAL NOT NULL DEFAULT 0
    );

    -- Hot-path indexes. Without these every recent-play prune and playlist
    -- lookup was a full table scan.
    -- NOTE: idx_playlist_songs_position is created in migratePlaylistPositions
    -- instead -- indexing "position" before that migration adds the column
    -- threw on fresh installs and took the whole DB down with it (playlists
    -- couldn't be created, Recent Plays errored).
    CREATE INDEX IF NOT EXISTS idx_recent_plays_playedAt ON recent_plays(playedAt DESC);
    CREATE INDEX IF NOT EXISTS idx_recent_plays_songId ON recent_plays(songId);
    CREATE INDEX IF NOT EXISTS idx_playlist_songs_playlistId ON playlist_songs(playlistId);
    CREATE INDEX IF NOT EXISTS idx_favorites_addedAt ON favorites(addedAt DESC);
    CREATE INDEX IF NOT EXISTS idx_songs_apiId ON songs(apiId);
    CREATE INDEX IF NOT EXISTS idx_songs_category ON songs(category);
  `);

  await migratePlaylistPositions(database);
}

/**
 * `playlist_songs` originally had no order column, so playlist reordering was
 * impossible. Add one and backfill from `addedAt` (additive, idempotent).
 */
async function migratePlaylistPositions(
  database: SQLite.SQLiteDatabase
): Promise<void> {
  try {
    await database.execAsync(
      "ALTER TABLE playlist_songs ADD COLUMN position INTEGER NOT NULL DEFAULT 0"
    );
  } catch {
    // Column already exists — expected on every launch after the first.
  }
  // position = 0 marks rows that predate the column; seed them from addedAt.
  await database.runAsync(
    "UPDATE playlist_songs SET position = addedAt WHERE position = 0"
  );
  // Only safe AFTER the column exists — see the note in initDatabase.
  await database.execAsync(
    "CREATE INDEX IF NOT EXISTS idx_playlist_songs_position ON playlist_songs(playlistId, position)"
  );
}

export async function addSong(song: Song): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `INSERT OR REPLACE INTO songs (id, title, artist, album, duration, genre, year, coverArt, uri, localUri, size, playCount, lastPlayedAt, lyrics, syncedLyrics, apiId, streamUrl, thumbnailUrl, downloadUrl, category, categoryName, isFavorite, isDownloaded)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      song.id || "",
      song.title,
      song.artist,
      song.album || "",
      song.duration || 0,
      song.genre || "",
      song.year || "",
      song.coverArt || "",
      song.uri,
      song.localUri || "",
      song.size || 0,
      song.playCount || 0,
      song.lastPlayedAt || 0,
      song.lyrics || "",
      song.syncedLyrics || "",
      song.apiId || null,
      song.streamUrl || "",
      song.thumbnailUrl || "",
      song.downloadUrl || "",
      song.category || "",
      song.categoryName || "",
      song.isFavorite ? 1 : 0,
      song.isDownloaded ? 1 : 0,
    ]
  );
}

export async function getAllSongs(): Promise<Song[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<any>(
    "SELECT * FROM songs ORDER BY title ASC"
  );
  return rows.map(rowToSong);
}

export async function getSongById(id: string): Promise<Song | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<any>(
    "SELECT * FROM songs WHERE id = ?",
    [id]
  );
  return row ? rowToSong(row) : null;
}

export async function deleteSong(id: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("DELETE FROM songs WHERE id = ?", [id]);
}

export async function updateSongLocalUri(
  id: string,
  localUri: string
): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("UPDATE songs SET localUri = ? WHERE id = ?", [
    localUri,
    id,
  ]);
}

/** Persist an app-private download while preserving local listening metadata. */
export async function markSongDownloaded(
  song: Song,
  localUri: string,
  size: number
): Promise<void> {
  const id = song.id?.trim() || (song.apiId ? String(song.apiId) : "");
  if (!id) throw new Error("A song id is required to save a download");
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO songs (id, title, artist, album, duration, coverArt, uri, localUri, size, apiId, streamUrl, downloadUrl, category, categoryName, isFavorite, isDownloaded)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       artist = excluded.artist,
       album = excluded.album,
       duration = excluded.duration,
       coverArt = excluded.coverArt,
       uri = excluded.uri,
       localUri = excluded.localUri,
       size = excluded.size,
       apiId = excluded.apiId,
       streamUrl = excluded.streamUrl,
       downloadUrl = excluded.downloadUrl,
       category = excluded.category,
       categoryName = excluded.categoryName,
       isDownloaded = 1`,
    [
      id,
      song.title,
      song.artist,
      song.album || "",
      song.duration || 0,
      song.coverArt || song.thumbnailUrl || "",
      song.uri,
      localUri,
      size,
      song.apiId || null,
      song.streamUrl || song.uri,
      song.downloadUrl || "",
      song.category || "",
      song.categoryName || "",
      song.isFavorite ? 1 : 0,
    ]
  );
}

export async function clearSongDownload(id: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "UPDATE songs SET localUri = '', size = 0, isDownloaded = 0 WHERE id = ?",
    [id]
  );
}

export async function incrementPlayCount(id: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "UPDATE songs SET playCount = playCount + 1, lastPlayedAt = ? WHERE id = ?",
    [Date.now(), id]
  );
}

export async function addFavorite(songId: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "INSERT OR REPLACE INTO favorites (songId, addedAt) VALUES (?, ?)",
    [songId, Date.now()]
  );
  await database.runAsync("UPDATE songs SET isFavorite = 1 WHERE id = ?", [
    songId,
  ]);
}

export async function removeFavorite(songId: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("DELETE FROM favorites WHERE songId = ?", [songId]);
  await database.runAsync("UPDATE songs SET isFavorite = 0 WHERE id = ?", [
    songId,
  ]);
}

/** Songs saved on the device (downloads tab). */
export async function getDownloadedSongs(): Promise<Song[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<Record<string, unknown>>(
    "SELECT * FROM songs WHERE isDownloaded = 1 AND localUri != '' ORDER BY lastPlayedAt DESC"
  );
  return rows.map(rowToSong);
}

export async function getFavoriteSongs(): Promise<Song[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<any>(
    `SELECT s.* FROM songs s
     INNER JOIN favorites f ON s.id = f.songId
     ORDER BY f.addedAt DESC`
  );
  return rows.map(rowToSong);
}

export async function isFavorite(songId: string): Promise<boolean> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<any>(
    "SELECT 1 FROM favorites WHERE songId = ?",
    [songId]
  );
  return !!row;
}

export async function createPlaylist(
  name: string,
  description?: string
): Promise<string> {
  const database = await getDatabase();
  const id = `playlist_${Date.now()}`;
  await database.runAsync(
    "INSERT INTO playlists (id, name, description, type, createdAt) VALUES (?, ?, ?, 'user', ?)",
    [id, name, description || "", Date.now()]
  );
  return id;
}

export async function deletePlaylist(id: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("DELETE FROM playlists WHERE id = ?", [id]);
  await database.runAsync("DELETE FROM playlist_songs WHERE playlistId = ?", [
    id,
  ]);
}

/**
 * Add songs to a playlist (appended at the end).
 *
 * Persists each song row first: `getPlaylistSongs` INNER JOINs `songs`, so a
 * link row whose song was never written would be invisible forever — the same
 * bug that kept Recent Plays empty.
 */
export async function addSongsToPlaylist(
  playlistId: string,
  songs: Song[]
): Promise<number> {
  const database = await getDatabase();
  const base = Date.now();
  let position = base;

  for (const song of songs) {
    if (!song.id) continue;
    await addSong(song);
    await database.runAsync(
      "INSERT OR REPLACE INTO playlist_songs (playlistId, songId, addedAt, position) VALUES (?, ?, ?, ?)",
      [playlistId, song.id, base, position++]
    );
  }

  return position - base;
}

export async function removeSongFromPlaylist(
  playlistId: string,
  songId: string
): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "DELETE FROM playlist_songs WHERE playlistId = ? AND songId = ?",
    [playlistId, songId]
  );
}

export interface PlaylistRow {
  id: string;
  name: string;
  description: string;
  type: string;
  createdAt: number;
  songCount: number;
}

export async function renamePlaylist(
  id: string,
  name: string
): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("UPDATE playlists SET name = ? WHERE id = ?", [
    name,
    id,
  ]);
}

export async function getAllPlaylists(): Promise<PlaylistRow[]> {
  const database = await getDatabase();
  // songCount comes from the join — the UI used to read a `songIds` column that
  // never existed, so every playlist reported 0 songs.
  return database.getAllAsync<PlaylistRow>(
    `SELECT p.id, p.name, p.description, p.type, p.createdAt,
            COUNT(ps.songId) AS songCount
     FROM playlists p
     LEFT JOIN playlist_songs ps ON p.id = ps.playlistId
     GROUP BY p.id
     ORDER BY p.createdAt DESC`
  );
}

export async function getPlaylistSongs(playlistId: string): Promise<Song[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<Record<string, unknown>>(
    `SELECT s.* FROM songs s
     INNER JOIN playlist_songs ps ON s.id = ps.songId
     WHERE ps.playlistId = ?
     ORDER BY ps.position ASC`,
    [playlistId]
  );
  return rows.map(rowToSong);
}

/**
 * Reorder a song inside a playlist. Positions are rewritten sequentially so the
 * order stays dense and stable even after repeated drags.
 */
export async function moveSongInPlaylist(
  playlistId: string,
  from: number,
  to: number
): Promise<void> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<{ songId: string }>(
    "SELECT songId FROM playlist_songs WHERE playlistId = ? ORDER BY position ASC",
    [playlistId]
  );
  if (from === to || from < 0 || to < 0 || from >= rows.length || to >= rows.length) {
    return;
  }

  const order = rows.map((r) => r.songId);
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);

  await database.withTransactionAsync(async () => {
    for (let i = 0; i < order.length; i++) {
      await database.runAsync(
        "UPDATE playlist_songs SET position = ? WHERE playlistId = ? AND songId = ?",
        [i + 1, playlistId, order[i]]
      );
    }
  });
}

/**
 * Persist an arbitrary drag-produced permutation of a playlist in ONE
 * transaction. `order[i]` is the songId now sitting at position i.
 * (moveSongInPlaylist only handles a single adjacent move — a drag from the
 * SortableList jumps any distance, so it needs the full order.)
 */
export async function reorderPlaylistSongs(
  playlistId: string,
  order: string[]
): Promise<void> {
  const database = await getDatabase();
  await database.withTransactionAsync(async () => {
    for (let i = 0; i < order.length; i++) {
      await database.runAsync(
        "UPDATE playlist_songs SET position = ? WHERE playlistId = ? AND songId = ?",
        [i + 1, playlistId, order[i]]
      );
    }
  });
}

// ---------- Recent Plays ----------

/** Minimal shape the player queue can hand over without importing store types. */
export interface RecentPlayTrack {
  id?: string;
  apiId?: number;
  title: string;
  artist: string;
  uri: string;
  streamUrl?: string;
  localUri?: string;
  downloadUrl?: string;
  coverArt?: string;
  duration?: number;
  category?: string;
  categoryName?: string;
  isFavorite?: boolean;
  isDownloaded?: boolean;
}

/**
 * Record a play for the "Recent" screen.
 *
 * `recent_plays` INNER JOINs `songs`, and nothing ever wrote to `songs` for
 * streamed tracks — so the join always came back empty and Recent was
 * permanently blank. Persist the song row first, then log the play.
 */
export async function recordRecentPlay(track: RecentPlayTrack): Promise<void> {
  const songId = track.id;
  if (!songId) return;

  const existing = await getSongById(songId);
  const uriIsPrivate = track.uri.startsWith("jb-private-audio:");
  await addSong({
    ...existing,
    id: songId,
    apiId: track.apiId ?? existing?.apiId,
    title: track.title,
    artist: track.artist,
    uri: uriIsPrivate ? existing?.uri || existing?.streamUrl || track.uri : track.uri,
    localUri: track.localUri || existing?.localUri || "",
    streamUrl: track.streamUrl || existing?.streamUrl || "",
    downloadUrl: track.downloadUrl || existing?.downloadUrl || "",
    coverArt: track.coverArt || existing?.coverArt,
    duration: track.duration || existing?.duration,
    category: track.category || existing?.category,
    categoryName: track.categoryName || existing?.categoryName,
    isFavorite: track.isFavorite ?? existing?.isFavorite,
    isDownloaded: track.isDownloaded ?? existing?.isDownloaded,
  });
  await logRecentPlay(songId);
}

export async function logRecentPlay(songId: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "INSERT INTO recent_plays (songId, playedAt) VALUES (?, ?)",
    [songId, Date.now()]
  );
  // Keep only last 100 plays
  await database.runAsync(
    "DELETE FROM recent_plays WHERE id NOT IN (SELECT id FROM recent_plays ORDER BY playedAt DESC LIMIT 100)"
  );
}

export async function getRecentPlays(limit = 50): Promise<Song[]> {
  const database = await getDatabase();
  // GROUP BY, not DISTINCT: every play inserts a new row, so DISTINCT (which
  // includes playedAt) returned the same song several times in a row.
  const rows = await database.getAllAsync<Record<string, unknown>>(
    `SELECT s.*, MAX(rp.playedAt) AS playedAt
     FROM songs s
     INNER JOIN recent_plays rp ON s.id = rp.songId
     GROUP BY s.id
     ORDER BY playedAt DESC
     LIMIT ?`,
    [limit]
  );
  return rows.map(rowToSong);
}

export async function clearRecentPlays(): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("DELETE FROM recent_plays");
}

/** Actual playback time on this device, scoped to the signed-in account. */
export interface ListeningStats {
  seconds: number;
}

export async function addListenedSeconds(userId: string, seconds: number): Promise<void> {
  if (!userId || !Number.isFinite(seconds) || seconds <= 0) return;
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO listening_stats (userId, seconds) VALUES (?, ?)
     ON CONFLICT(userId) DO UPDATE SET seconds = seconds + excluded.seconds`,
    [userId, seconds]
  );
}

export async function getListeningStats(userId: string): Promise<ListeningStats> {
  if (!userId) return { seconds: 0 };
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ seconds: number }>(
    'SELECT seconds FROM listening_stats WHERE userId = ?',
    [userId]
  );
  return {
    seconds: Math.max(0, row?.seconds ?? 0),
  };
}

// ---------- API Cache ----------

export async function getCached<T>(key: string): Promise<T | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ data: string; expiresAt: number }>(
    "SELECT data, expiresAt FROM api_cache WHERE key = ?",
    [key]
  );
  if (!row) return null;
  if (Date.now() > row.expiresAt) {
    await database.runAsync("DELETE FROM api_cache WHERE key = ?", [key]);
    return null;
  }
  try {
    return JSON.parse(row.data) as T;
  } catch {
    return null;
  }
}

export async function setCache(key: string, data: unknown, ttlMs: number = 5 * 60 * 1000): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "INSERT OR REPLACE INTO api_cache (key, data, expiresAt) VALUES (?, ?, ?)",
    [key, JSON.stringify(data), Date.now() + ttlMs]
  );
}

export async function clearExpiredCache(): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("DELETE FROM api_cache WHERE expiresAt < ?", [Date.now()]);
}

function rowToSong(row: any): Song {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    album: row.album || "",
    duration: row.duration || 0,
    genre: row.genre || "",
    year: row.year || "",
    coverArt: row.coverArt || "",
    uri: row.uri,
    localUri: row.localUri || "",
    size: row.size || 0,
    playCount: row.playCount || 0,
    lastPlayedAt: row.lastPlayedAt || 0,
    lyrics: row.lyrics || "",
    syncedLyrics: row.syncedLyrics || "",
    apiId: row.apiId,
    streamUrl: row.streamUrl || "",
    thumbnailUrl: row.thumbnailUrl || "",
    downloadUrl: row.downloadUrl || "",
    category: row.category || "",
    categoryName: row.categoryName || "",
    isFavorite: row.isFavorite === 1,
    isDownloaded: row.isDownloaded === 1,
  };
}
