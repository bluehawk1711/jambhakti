import { Directory, File, Paths, type DownloadProgress } from "expo-file-system";
import {
  aesDecryptAsync,
  aesEncryptAsync,
  AESEncryptionKey,
  AESKeySize,
  AESSealedData,
  CryptoDigestAlgorithm,
  digestStringAsync,
} from "expo-crypto";
import * as SecureStore from "expo-secure-store";

import { api } from "@/lib/api/apiMethods";
import { clearSongDownload, getDownloadedSongs, markSongDownloaded } from "@/lib/db/database";
import type { Song } from "@/types/song";

const KEY_STORE_NAME = "jambhbhakti.privateAudioKey.v1";
const PRIVATE_URI_PREFIX = "jb-private-audio:";
const MAX_DOWNLOAD_BYTES = 64 * 1024 * 1024;
const VAULT_DIRECTORY = new Directory(Paths.document, "private-audio-vault");
const TEMP_DIRECTORY = new Directory(Paths.cache, "private-audio-work");
const PLAYBACK_DIRECTORY = new Directory(Paths.cache, "private-audio-playback");

const activeDownloads = new Map<string, Promise<void>>();
const downloadListeners = new Set<() => void>();
let playbackFileSequence = 0;
let encryptionKeyPromise: Promise<AESEncryptionKey> | null = null;

export function subscribeToDownloads(listener: () => void): () => void {
  downloadListeners.add(listener);
  return () => downloadListeners.delete(listener);
}

function notifyDownloadsChanged(): void {
  downloadListeners.forEach((listener) => listener());
}

function songId(song: Song): string {
  const id = song.id?.trim() || (song.apiId ? String(song.apiId) : "");
  if (!id || id.length > 128 || /[\u0000-\u001f]/.test(id)) {
    throw new Error("This song cannot be downloaded");
  }
  return id;
}

export function privateDownloadUri(id: string): string {
  return `${PRIVATE_URI_PREFIX}${encodeURIComponent(id)}`;
}

export function isPrivateDownloadUri(uri: string): boolean {
  return uri.startsWith(PRIVATE_URI_PREFIX);
}

function parsePrivateDownloadUri(uri: string): string | null {
  if (!isPrivateDownloadUri(uri)) return null;
  try {
    const id = decodeURIComponent(uri.slice(PRIVATE_URI_PREFIX.length));
    return id && encodeURIComponent(id) === uri.slice(PRIVATE_URI_PREFIX.length)
      ? id
      : null;
  } catch {
    return null;
  }
}

async function fileNameForSong(id: string): Promise<string> {
  return `${await digestStringAsync(CryptoDigestAlgorithm.SHA256, id)}.jba`;
}

async function privateAudioFile(id: string): Promise<File> {
  if (!VAULT_DIRECTORY.exists) VAULT_DIRECTORY.create({ intermediates: true });
  return new File(VAULT_DIRECTORY, await fileNameForSong(id));
}

async function encryptionKey(): Promise<AESEncryptionKey> {
  if (!encryptionKeyPromise) {
    encryptionKeyPromise = (async () => {
      const storedKey = await SecureStore.getItemAsync(KEY_STORE_NAME);
      if (storedKey) return AESEncryptionKey.import(storedKey, "base64");

      const key = await AESEncryptionKey.generate(AESKeySize.AES256);
      const encoded = await key.encoded("base64");
      await SecureStore.setItemAsync(KEY_STORE_NAME, encoded, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      return key;
    })().catch((error: unknown) => {
      encryptionKeyPromise = null;
      throw error;
    });
  }
  return encryptionKeyPromise;
}

function validatedAudioUrl(song: Song): string {
  const raw = song.downloadUrl?.trim() || song.streamUrl?.trim() || song.uri.trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("The download link for this song is unavailable");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && __DEV__)) {
    throw new Error("The download link is not secure");
  }
  return url.toString();
}

export async function downloadSongForOfflineUse(
  song: Song,
  onProgress?: (progress: DownloadProgress) => void
): Promise<void> {
  const id = songId(song);
  const existing = activeDownloads.get(id);
  if (existing) return existing;

  const operation = (async () => {
    const sourceUrl = validatedAudioUrl(song);
    if (!TEMP_DIRECTORY.exists) TEMP_DIRECTORY.create({ intermediates: true });
    const name = await fileNameForSong(id);
    const source = new File(TEMP_DIRECTORY, `${name}.${Date.now()}.part`);
    let encrypted: File | null = null;
    let encryptedWriteCompleted = false;
    let exceededSizeLimit = false;

    try {
      const controller = new AbortController();
      const downloaded = await File.downloadFileAsync(sourceUrl, source, {
        signal: controller.signal,
        onProgress: (progress) => {
          onProgress?.(progress);
          if (progress.bytesWritten > MAX_DOWNLOAD_BYTES || progress.totalBytes > MAX_DOWNLOAD_BYTES) {
            exceededSizeLimit = true;
            controller.abort();
          }
        },
      });
      if (downloaded.size <= 0 || downloaded.size > MAX_DOWNLOAD_BYTES) {
        throw new Error("This song is too large to save for offline listening");
      }
      const plaintext = await downloaded.bytes();
      const key = await encryptionKey();
      const sealed = await aesEncryptAsync(plaintext, key);
      const ciphertext = await sealed.combined();
      encrypted = await privateAudioFile(id);
      encrypted.create({ intermediates: true, overwrite: true });
      encrypted.write(ciphertext);
      encryptedWriteCompleted = true;

      await markSongDownloaded(
        song,
        privateDownloadUri(id),
        downloaded.size
      );
      notifyDownloadsChanged();
      if (song.apiId) void api.trackDownload(song.apiId).catch(() => {});
    } catch (error) {
      if (encrypted && !encryptedWriteCompleted && encrypted.exists) encrypted.delete();
      if (exceededSizeLimit) {
        throw new Error("This song is too large to save for offline listening");
      }
      throw error;
    } finally {
      if (source.exists) source.delete();
    }
  })();

  activeDownloads.set(id, operation);
  try {
    await operation;
  } finally {
    activeDownloads.delete(id);
  }
}

export async function removeOfflineSong(id: string): Promise<void> {
  const file = await privateAudioFile(id);
  if (file.exists) file.delete();
  await clearSongDownload(id);
  notifyDownloadsChanged();
}

export async function getAvailableOfflineSongs(): Promise<Song[]> {
  const songs = await getDownloadedSongs();
  const available: Song[] = [];
  for (const song of songs) {
    const id = song.id;
    if (!id) continue;
    const file = await privateAudioFile(id);
    if (file.exists && song.localUri && parsePrivateDownloadUri(song.localUri) === id) {
      available.push(song);
    } else {
      await clearSongDownload(id);
    }
  }
  return available;
}

/** Find a verified private copy by the stable app song id. */
export async function getPrivateDownloadUri(songId: string): Promise<string | null> {
  const savedSong = (await getDownloadedSongs()).find((song) => song.id === songId);
  const uri = savedSong?.localUri;
  const parsedId = uri ? parsePrivateDownloadUri(uri) : null;
  if (!uri) return null;
  if (parsedId !== songId) {
    await clearSongDownload(songId);
    notifyDownloadsChanged();
    return null;
  }

  const file = await privateAudioFile(parsedId);
  if (file.exists) return uri;

  await clearSongDownload(songId);
  notifyDownloadsChanged();
  return null;
}

/** Decrypt to the app cache only for the native audio player to read. */
export async function prepareOfflinePlayback(uri: string): Promise<string> {
  const id = parsePrivateDownloadUri(uri);
  if (!id) throw new Error("The saved song is unavailable");
  const encrypted = await privateAudioFile(id);
  if (!encrypted.exists) throw new Error("This song is no longer saved on this device");

  if (!PLAYBACK_DIRECTORY.exists) PLAYBACK_DIRECTORY.create({ intermediates: true });
  const ciphertext = await encrypted.bytes();
  const sealed = AESSealedData.fromCombined(ciphertext);
  const plaintext = await aesDecryptAsync(sealed, await encryptionKey());
  const playbackFile = new File(
    PLAYBACK_DIRECTORY,
    `${await fileNameForSong(id)}-${Date.now()}-${playbackFileSequence++}.mp3`
  );
  try {
    playbackFile.create({ intermediates: true, overwrite: true });
    playbackFile.write(plaintext);
  } catch (error) {
    if (playbackFile.exists) playbackFile.delete();
    throw error;
  }
  return playbackFile.uri;
}

export function deleteTemporaryPlayback(uri: string): void {
  if (!uri.startsWith(PLAYBACK_DIRECTORY.uri)) return;
  const file = new File(uri);
  if (file.exists) file.delete();
}

/** Remove clear audio left in cache after an app process was killed. */
export function clearTemporaryPlaybackCache(): void {
  for (const directory of [TEMP_DIRECTORY, PLAYBACK_DIRECTORY]) {
    if (!directory.exists) continue;
    for (const entry of directory.list()) {
      if (entry instanceof File && entry.exists) entry.delete();
    }
  }
}
