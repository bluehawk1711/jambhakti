import type { ShareContent as NativeShareContent } from 'react-native';

export const MUSIC_WEB_URL = 'https://music.jambhbhakti.com/';
export const APP_PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app';

export interface ShareContent {
  message?: string;
  url?: string;
  title?: string;
  subject?: string;
}

interface BhajanShareTrack {
  title: string;
  artist?: string;
}

interface BhajanShareLabels {
  listenOnline: string;
  getApp: string;
}

/** Uses the public search route; playback URLs can expire or contain tokens. */
export function createBhajanShareContent(track: BhajanShareTrack, labels: BhajanShareLabels): ShareContent {
  const title = track.title.trim();
  const artist = track.artist?.trim();
  const webUrl = new URL(MUSIC_WEB_URL);
  if (title.length >= 2) {
    webUrl.pathname = '/search';
    webUrl.searchParams.set('q', title);
  }
  return {
    title: title || 'Jambh Bhakti',
    message: [
      [title || 'Jambh Bhakti', artist].filter(Boolean).join(' — '),
      `${labels.listenOnline}\n${webUrl.toString()}`,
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
