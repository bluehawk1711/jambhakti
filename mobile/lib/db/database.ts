import * as SQLite from "expo-sqlite";
import { Song } from "@/types/song";

let db: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    db = await SQLite.openDatabaseAsync("jambhakti.db");
    await initDatabase(db);
  }
  return db;
}

async function initDatabase(database: SQLite.SQLiteDatabase) {
  await database.execAsync(`
    PRAGMA journal_mode = WAL;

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
  `);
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

export async function addSongToPlaylist(
  playlistId: string,
  songId: string
): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "INSERT OR REPLACE INTO playlist_songs (playlistId, songId, addedAt) VALUES (?, ?, ?)",
    [playlistId, songId, Date.now()]
  );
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

export async function getAllPlaylists(): Promise<any[]> {
  const database = await getDatabase();
  return database.getAllAsync("SELECT * FROM playlists ORDER BY createdAt DESC");
}

export async function getPlaylistSongs(playlistId: string): Promise<Song[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<any>(
    `SELECT s.* FROM songs s
     INNER JOIN playlist_songs ps ON s.id = ps.songId
     WHERE ps.playlistId = ?
     ORDER BY ps.addedAt DESC`,
    [playlistId]
  );
  return rows.map(rowToSong);
}

// ---------- Recent Plays ----------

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
  const rows = await database.getAllAsync<any>(
    `SELECT DISTINCT s.*, rp.playedAt FROM songs s
     INNER JOIN recent_plays rp ON s.id = rp.songId
     ORDER BY rp.playedAt DESC
     LIMIT ?`,
    [limit]
  );
  return rows.map(rowToSong);
}

export async function clearRecentPlays(): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("DELETE FROM recent_plays");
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
