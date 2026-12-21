import type { ShareContent as NativeShareContent } from 'react-native';
import {
  APP_PLAY_STORE_URL,
  createSongShareUrl,
  createSearchShareUrl,
  normalizeHandoffShareUrl,
} from './deepLinks';

export {
  APP_PLAY_STORE_URL,
  MUSIC_WEB_URL,
  createAlbumShareUrl,
  createArtistShareUrl,
  createCategoryShareUrl,
  createHomeShareUrl,
  createPlaylistShareUrl,
  createSearchShareUrl,
  createSongShareUrl,
  parseIncomingDeepLink,
} from './deepLinks';

export interface ShareContent {
  message?: string;
  url?: string;
  title?: string;
  subject?: string;
}

interface BhajanShareTrack {
  title: string;
  artist?: string;
  apiId?: number;
}

interface BhajanShareLabels {
  listenOnline: string;
  openInApp?: string;
  getApp: string;
}

export interface EntityShareInput {
  title: string;
  artist?: string;
  url: string;
}

function createShareMessage(
  title: string,
  artist: string | undefined,
  url: string,
  listenLabel: string,
  getApp: string,
  fallbackTitle: string,
): ShareContent {
  return {
    title: title || fallbackTitle,
    message: [
      [title || fallbackTitle, artist].filter(Boolean).join(' — '),
      `${listenLabel}\n${url}`,
      `${getApp}\n${APP_PLAY_STORE_URL}`,
    ].join('\n\n'),
  };
}

/**
 * Shared content for albums, artists, playlists and other shareable pages.
 * The HTTPS link opens the app when installed (verified Android App Link) and
 * falls back to the public website otherwise.
 */
export function createEntityShareContent(
  input: EntityShareInput,
  labels: BhajanShareLabels,
): ShareContent {
  const title = input.title.trim();
  const artist = input.artist?.trim();
  const listenLabel = labels.openInApp ?? labels.listenOnline;
  return createShareMessage(
    title,
    artist,
    normalizeHandoffShareUrl(input.url),
    listenLabel,
    labels.getApp,
    'Jambh Bhakti',
  );
}

/**
 * Song shares use the public website URL. With an Android App Link installed,
 * the same URL opens the song in the app; otherwise it opens the song page on
 * the website. When a song has no server id, fall back to website search;
 * playback URLs can expire or contain tokens, so they are never shared.
 */
export function createBhajanShareContent(track: BhajanShareTrack, labels: BhajanShareLabels): ShareContent {
  const title = track.title.trim();
  const artist = track.artist?.trim();
  const songId = Number(track.apiId);
  const hasSongId = Number.isInteger(songId) && songId > 0;

  if (hasSongId) {
    const listenLabel = labels.openInApp ?? labels.listenOnline;
    return createShareMessage(
      title,
      artist,
      createSongShareUrl(songId),
      listenLabel,
      labels.getApp,
      'Jambh Bhakti',
    );
  }

  return createShareMessage(
    title,
    artist,
    createSearchShareUrl(title.length >= 2 ? title : undefined),
    labels.listenOnline,
    labels.getApp,
    'Jambh Bhakti',
  );
}

export function createSongShareContent(
  track: Pick<BhajanShareTrack, 'title' | 'artist' | 'apiId'>,
  labels: BhajanShareLabels,
): ShareContent {
  return createBhajanShareContent(track, labels);
}

/** Android ignores the url field: include links in its shared message text. */
export function buildNativeShareContent(content: ShareContent, platform: string, fallbackMessage?: string): NativeShareContent {
  const message = content.message || fallbackMessage || '';
  if (platform === 'ios' && content.url) {
    return { url: content.url, ...(message ? { message } : {}) };
  }
  return {
    message: [message, content.url && !message.includes(content.url) ? content.url : '']
      .filter(Boolean).join('\n\n'),
    ...(platform === 'android' && content.title ? { title: content.title } : {}),
  };
}
