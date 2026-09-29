import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

import { useModeContext } from '@/providers/mode-provider';

/** Nothing ever notifies: the hydration flag only flips once, on mount. */
const subscribe = () => () => {};

/**
 * `false` while static rendering, `true` on the client.
 *
 * `useSyncExternalStore` gives the same two-pass hydration behaviour as the
 * previous `useState` + `useEffect` flag, but without a synchronous setState in
 * an effect (which triggers a cascading re-render, and is flagged by the
 * `react-hooks` lint rule).
 */
function useHasHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 *
 * Mirrors the native variant: a mounted `ModeProvider` wins, falling back to the
 * OS scheme. The provider is what makes the toggle work here at all —
 * react-native-web's `Appearance` is read-only, exposing `getColorScheme` and
 * `addChangeListener` but no setter, so nothing can push an override into the
 * value `useRNColorScheme()` reports.
 *
 * React Native 0.86's `ColorSchemeName` includes `'unspecified'`, which the
 * binary theme has no slot for, so it collapses here.
 */
export function useColorScheme(): 'light' | 'dark' {
  const hasHydrated = useHasHydrated();

  const system = useRNColorScheme() === 'dark' ? 'dark' : 'light';
  const scheme = useModeContext()?.scheme ?? system;

  if (hasHydrated) {
    return scheme;
  }

  return 'light';
}
