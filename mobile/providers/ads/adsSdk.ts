import { Platform } from 'react-native';

/**
 * The complete Google Mobile Ads module surface.
 *
 * `typeof import(...)` gives the real typings without a runtime import, so the
 * SDK never gets pulled in on platforms (or builds) that cannot load it.
 */
export type AdsSdk = typeof import('react-native-google-mobile-ads');

function resolveSdk(): AdsSdk | null {
  // The package ships no web implementation.
  if (Platform.OS === 'web') return null;

  try {
    // Lazy `require` on purpose: a build without the native module must degrade
    // to "no ads" rather than crashing at import time.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-google-mobile-ads') as AdsSdk;
  } catch {
    return null;
  }
}

/**
 * Resolved exactly once, so it is constant for the app's lifetime. That matters:
 * every ad component takes the SDK as a prop and calls hooks unconditionally,
 * which keeps hook order stable across renders.
 */
export const adsSdk: AdsSdk | null = resolveSdk();

export const adsAvailable = adsSdk !== null;
