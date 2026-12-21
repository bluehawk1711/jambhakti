/**
 * Central share URL builders and incoming deep-link route mapping.
 *
 * Share URLs use the public website over HTTPS. Android App Links open the
 * installed app for verified links; other listeners stay on the website.
 * Custom-scheme links are accepted only for backward compatibility with the
 * app's own `jambhbhakti://` route format.
 */

export const SITE_HOST = 'music.jambhbhakti.com';
export const SITE_ORIGIN = `https://${SITE_HOST}`;
export const MUSIC_WEB_URL = `${SITE_ORIGIN}/`;
export const APP_SCHEME = 'jambhbhakti';
export const APP_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.jambhbhakti.app';

export const DEEP_LINK_ROUTE = '/deep-link';

export type DeepLinkType =
  | 'home'
  | 'category'
  | 'song'
  | 'album'
  | 'artist'
  | 'playlist'
  | 'bhajans'
  | 'albums'
  | 'artists'
  | 'playlists'
  | 'library'
  | 'search'
  | 'favorites'
  | 'recent'
  | 'profile'
  | 'privacy'
  | 'terms';

export interface DeepLinkTarget {
  type: DeepLinkType;
  /** Expo Router pathname, including route groups where they are required. */
  pathname: string;
  params?: Record<string, string>;
}

const POSITIVE_ID = /^[1-9]\d{0,9}$/;
const USER_PLAYLIST_ID = /^u-[1-9]\d{0,9}$/;
const SAFE_SEGMENT = /^[^\s/?#]{1,100}$/;

function positiveId(value: number | string, label: string): number {
  const raw = typeof value === 'number' ? String(value) : value.trim();
  if (!POSITIVE_ID.test(raw) || !Number.isSafeInteger(Number(raw))) {
    throw new Error(`Invalid ${label} id`);
  }
  return Number(raw);
}

/** HTTPS handoff URL for one song. */
export function createSongShareUrl(songId: number | string): string {
  return createHandoffShareUrl(`/song/${positiveId(songId, 'song')}`);
}

/** Public website URL for one album. */
export function createAlbumShareUrl(albumId: number | string): string {
  return createHandoffShareUrl(`/album/${positiveId(albumId, 'album')}`);
}

/** Public website URL for one artist. The site route uses the numeric id. */
export function createArtistShareUrl(artistId: number | string): string {
  return createHandoffShareUrl(`/artist/${positiveId(artistId, 'artist')}`);
}

/** Public website URL for one playlist (editorial id or user `u-<id>`). */
export function createPlaylistShareUrl(playlistId: number | string): string {
  const raw = String(playlistId).trim();
  if (!POSITIVE_ID.test(raw) && !USER_PLAYLIST_ID.test(raw)) {
    throw new Error('Invalid playlist id');
  }
  return createHandoffShareUrl(`/playlist/${raw}`);
}

/** Public website URL for a category, opened on the existing library page. */
export function createCategoryShareUrl(categoryId: number | string): string {
  return createHandoffShareUrl(`/library?category=${positiveId(categoryId, 'category')}`);
}

/** Public website search URL, or the home page when there is no query. */
export function createSearchShareUrl(query?: string): string {
  const url = new URL('/search', SITE_ORIGIN);
  const text = query?.trim();
  if (text) url.searchParams.set('q', text);
  return createHandoffShareUrl(`${url.pathname}${url.search}`);
}

/** Public website home URL. */
export function createHomeShareUrl(): string {
  return createHandoffShareUrl('/');
}

/**
 * Website handoff link for a supported content path. The app resolves this
 * same-origin target through the regular incoming-link validator.
 */
export function createHandoffShareUrl(path: string): string {
  if (!isSafeHandoffPath(path)) throw new Error('Invalid share path');
  const url = new URL('/open', SITE_ORIGIN);
  url.searchParams.set('path', path);
  return url.toString();
}

/** Canonicalize a caller-provided content URL into a validated handoff link. */
export function normalizeHandoffShareUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' || url.hostname !== SITE_HOST || url.port) {
      return createHomeShareUrl();
    }
    const path = url.pathname === '/open'
      ? url.searchParams.get('path')
      : `${url.pathname}${url.search}`;
    return path && isSafeHandoffPath(path)
      ? createHandoffShareUrl(path)
      : createHomeShareUrl();
  } catch {
    return createHomeShareUrl();
  }
}

function isSafeHandoffPath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return false;
  const rawPath = path.split(/[?#]/, 1)[0] ?? '';
  if (/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(rawPath)) return false;
  try {
    const url = new URL(path, SITE_ORIGIN);
    if (url.origin !== SITE_ORIGIN || url.hash) return false;
    return /^\/(?:|song\/[1-9]\d{0,9}|album\/[1-9]\d{0,9}|artist\/[a-zA-Z0-9_%.-]{1,100}|playlist\/(?:[1-9]\d{0,9}|u-[1-9]\d{0,9})|category\/[1-9]\d{0,9}|bhajans|popular|albums|artists|songs|search|favourites|favorites|recent|profile|privacy|terms|playlists|library(?:\/(?:songs|albums|artists|playlists|favourites|favorites))?)$/.test(url.pathname);
  } catch {
    return false;
  }
}

function decodeSegment(segment: string): string | null {
  try {
    const decoded = decodeURIComponent(segment);
    if (!decoded || decoded === '.' || decoded === '..') return null;
    if (decoded.includes('/') || decoded.includes('\\')) return null;
    return decoded;
  } catch {
    return null;
  }
}

function parsePositiveSegment(segment: string | undefined): string | null {
  const decoded = segment ? decodeSegment(segment) : null;
  if (!decoded || !POSITIVE_ID.test(decoded) || !Number.isSafeInteger(Number(decoded))) {
    return null;
  }
  return decoded;
}

function parsePlaylistSegment(segment: string | undefined): string | null {
  const decoded = segment ? decodeSegment(segment) : null;
  if (!decoded) return null;
  if (POSITIVE_ID.test(decoded) || USER_PLAYLIST_ID.test(decoded)) return decoded;
  return null;
}

function parseArtistSegment(segment: string | undefined): string | null {
  const decoded = segment ? decodeSegment(segment) : null;
  if (!decoded || !SAFE_SEGMENT.test(decoded)) return null;
  return decoded;
}

/**
 * Parse a supported incoming link into an app route. Only the production
 * website host and the app's own scheme are accepted. Unknown routes,
 * invalid ids and arbitrary external URLs return null.
 */
export function parseIncomingDeepLink(rawUrl: string): DeepLinkTarget | null {
  const raw = rawUrl.trim();
  if (!raw) return null;

  // Reject path traversal before URL normalisation hides it (e.g. /artist/%2e%2e).
  const rawPathPart = raw.split(/[?#]/)[0] ?? '';
  if (/\.\.|%2e%2e|%2e\.|\.%2e/i.test(rawPathPart) || rawPathPart.includes('\\')) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(raw, SITE_ORIGIN);
  } catch {
    return null;
  }

  const protocol = url.protocol.toLowerCase();
  let isSite = protocol === 'https:';
  let isCustom = protocol === `${APP_SCHEME}:`;

  if (!isSite && !isCustom) return null;
  if (url.username || url.password) return null;

  if (isSite) {
    if (url.hostname.toLowerCase() !== SITE_HOST || url.port !== '') return null;
  }

  // The website's /open handoff carries a same-origin content path. Resolve
  // it here too, because verified Android App Links can send /open directly
  // into the app before a browser page has a chance to run its fallback.
  const preHandoffPath = isCustom && url.hostname
    ? `/${url.hostname}${url.pathname}`
    : url.pathname;
  const normalizedPath = preHandoffPath.replace(/\/$/, '') || '/';
  if (normalizedPath === '/open') {
    const handoffPath = url.searchParams.get('path');
    if (!handoffPath || !isSafeHandoffPath(handoffPath)) return null;
    url = new URL(handoffPath, SITE_ORIGIN);
    isSite = true;
    isCustom = false;
  }

  // `jambhbhakti://song/42` puts "song" in the hostname; the empty-host form
  // `jambhbhakti:///song/42` keeps everything in the pathname.
  const rawPath =
    isCustom && url.hostname
      ? `/${url.hostname}${url.pathname}`
      : url.pathname;

  const parts = rawPath.split('/').filter(Boolean);
  const segments = parts.map(decodeSegment);
  if (segments.some((segment) => segment === null)) return null;
  const path = segments as string[];

  if (path.length === 0) {
    return { type: 'home', pathname: '/(tabs)/(home)' };
  }

  if (path[0] === 'song') {
    if (path.length !== 2) return null;
    const id = parsePositiveSegment(parts[1]);
    if (!id) return null;
    return { type: 'song', pathname: '/song/[id]', params: { id } };
  }

  if (path[0] === 'album') {
    if (path.length !== 2) return null;
    const id = parsePositiveSegment(parts[1]);
    if (!id) return null;
    return { type: 'album', pathname: '/album/[id]', params: { id } };
  }

  if (path[0] === 'artist') {
    if (path.length !== 2) return null;
    const name = parseArtistSegment(parts[1]);
    if (!name) return null;
    return { type: 'artist', pathname: '/artist/[name]', params: { name } };
  }

  if (path[0] === 'playlist') {
    if (path.length !== 2) return null;
    const id = parsePlaylistSegment(parts[1]);
    if (!id) return null;
    return {
      type: 'playlist',
      pathname: '/(tabs)/(home)/playlists/[id]',
      params: { id },
    };
  }

  if (path[0] === 'category') {
    if (path.length !== 2) return null;
    const id = parsePositiveSegment(parts[1]);
    if (!id) return null;
    return {
      type: 'category',
      pathname: '/(tabs)/(home)',
      params: { category: id },
    };
  }

  if (path[0] === 'bhajans') {
    if (path.length !== 1) return null;
    return { type: 'bhajans', pathname: '/(tabs)/(home)/bhajans' };
  }

  if (path[0] === 'popular') {
    if (path.length !== 1) return null;
    return { type: 'home', pathname: '/(tabs)/(home)' };
  }

  if (path[0] === 'albums') {
    if (path.length !== 1) return null;
    return { type: 'albums', pathname: '/(tabs)/albums' };
  }

  if (path[0] === 'artists') {
    if (path.length !== 1) return null;
    return { type: 'artists', pathname: '/(tabs)/(home)/artists' };
  }

  if (path[0] === 'songs') {
    if (path.length !== 1) return null;
    return { type: 'bhajans', pathname: '/(tabs)/(home)/bhajans' };
  }

  if (path[0] === 'search') {
    if (path.length !== 1) return null;
    const query = url.searchParams.get('q')?.trim().slice(0, 100);
    return query
      ? { type: 'search', pathname: '/(tabs)/search', params: { q: query } }
      : { type: 'search', pathname: '/(tabs)/search' };
  }

  if (path[0] === 'favourites' || path[0] === 'favorites') {
    if (path.length !== 1) return null;
    return { type: 'favorites', pathname: '/(tabs)/favorites' };
  }

  if (path[0] === 'recent') {
    if (path.length !== 1) return null;
    return { type: 'recent', pathname: '/(tabs)/(home)/recent' };
  }

  if (path[0] === 'profile') {
    if (path.length !== 1) return null;
    return { type: 'profile', pathname: '/(tabs)/profile' };
  }

  if (path[0] === 'privacy') {
    if (path.length !== 1) return null;
    return { type: 'privacy', pathname: '/privacy' };
  }

  if (path[0] === 'terms') {
    if (path.length !== 1) return null;
    return { type: 'terms', pathname: '/terms' };
  }

  if (path[0] === 'playlists') {
    if (path.length !== 1) return null;
    return { type: 'playlists', pathname: '/(tabs)/(home)/playlists' };
  }

  if (path[0] === 'library') {
    if (path.length === 1) {
      const category = url.searchParams.get('category');
      if (category && POSITIVE_ID.test(category)) {
        return {
          type: 'category',
          pathname: '/(tabs)/(home)',
          params: { category },
        };
      }
      return { type: 'library', pathname: '/(tabs)/library' };
    }
    if (path.length !== 2) return null;
    if (path[1] === 'songs') {
      return { type: 'bhajans', pathname: '/(tabs)/(home)/bhajans' };
    }
    if (path[1] === 'albums') {
      return { type: 'albums', pathname: '/(tabs)/albums' };
    }
    if (path[1] === 'artists') {
      return { type: 'artists', pathname: '/(tabs)/(home)/artists' };
    }
    if (path[1] === 'playlists') {
      return {
        type: 'playlists',
        pathname: '/(tabs)/library',
        params: { tab: 'Playlists' },
      };
    }
    if (path[1] === 'favourites' || path[1] === 'favorites') {
      return { type: 'favorites', pathname: '/(tabs)/favorites' };
    }
    return null;
  }

  return null;
}

/** Stable key for comparing two identical link targets. */
export function deepLinkTargetKey(target: DeepLinkTarget): string {
  const params = target.params
    ? Object.keys(target.params)
        .sort()
        .map((key) => `${key}=${target.params?.[key] ?? ''}`)
        .join('&')
    : '';
  return `${target.pathname}${params ? `?${params}` : ''}`;
}
