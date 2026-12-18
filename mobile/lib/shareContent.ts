import type { ShareContent as NativeShareContent } from 'react-native';

export const MUSIC_WEB_URL = 'https://music.jambhbhakti.com/';
export const APP_PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app';
export const APP_SCHEME = 'jambhbhakti';

/** App deep link that opens one song directly in the installed app. */
export function createSongDeepLink(songId: number): string {
  return `${APP_SCHEME}://song/${songId}`;
}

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

/**
 * Song shares carry a deep link that opens the song in the app. When a song
 * has no server id (or on old callers), fall back to the public search route;
 * playback URLs can expire or contain tokens, so they are never shared.
 */
export function createBhajanShareContent(track: BhajanShareTrack, labels: BhajanShareLabels): ShareContent {
  const title = track.title.trim();
  const artist = track.artist?.trim();
  const songId = Number(track.apiId);
  const hasSongId = Number.isInteger(songId) && songId > 0;
  let listenUrl: string;
  let listenLabel = labels.listenOnline;
  if (hasSongId) {
    listenUrl = createSongDeepLink(songId);
    listenLabel = labels.openInApp ?? labels.listenOnline;
  } else {
    const webUrl = new URL(MUSIC_WEB_URL);
    if (title.length >= 2) {
      webUrl.pathname = '/search';
      webUrl.searchParams.set('q', title);
    }
    listenUrl = webUrl.toString();
  }
  return {
    title: title || 'Jambh Bhakti',
    message: [
      [title || 'Jambh Bhakti', artist].filter(Boolean).join(' — '),
      `${listenLabel}\n${listenUrl}`,
      `${labels.getApp}\n${APP_PLAY_STORE_URL}`,
    ].join('\n\n'),
  };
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
