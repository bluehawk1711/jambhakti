import { APP_SCHEME, DEEP_LINK_ROUTE } from '@/lib/deepLinks';

/**
 * Route native intents through the single deep-link gate so only supported
 * website/app links can navigate inside the app. Expo dev-client / Expo Go
 * URLs are left untouched.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const raw = path.trim();
  if (!raw || raw === '/') return '/';

  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(raw);

  // Relative path handed over by the linking layer.
  if (!schemeMatch) {
    if (raw.startsWith('//')) return '/';
    const relativePath = raw.startsWith('/') ? raw : `/${raw}`;
    return `${DEEP_LINK_ROUTE}?url=${encodeURIComponent(relativePath)}`;
  }

  const scheme = schemeMatch[1].toLowerCase();

  // Expo Go / development client URLs must keep working in dev.
  if (scheme === 'exp' || scheme === 'exps' || scheme === `exp+${APP_SCHEME}`) {
    return path;
  }

  if (scheme === APP_SCHEME) {
    try {
      const url = new URL(raw);
      if (!url.hostname && (url.pathname === '' || url.pathname === '/') && !url.search) {
        return '/';
      }
    } catch {
      return '/';
    }
    return `${DEEP_LINK_ROUTE}?url=${encodeURIComponent(raw)}`;
  }

  // HTTP(S) links are validated by the gate: only music.jambhbhakti.com routes
  // are accepted; other hosts show an error and never open a browser.
  if (scheme === 'https' || scheme === 'http') {
    return `${DEEP_LINK_ROUTE}?url=${encodeURIComponent(raw)}`;
  }

  return '/';
}
