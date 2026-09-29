import { useEffect } from 'react';
import type { AdsSdk } from './adsSdk';

export interface InterstitialAdController {
  isLoaded: boolean;
  show: () => void;
}

interface InterstitialAdHostProps {
  /** Non-null by construction — the provider only renders this when ads resolved. */
  sdk: AdsSdk;
  adUnitId: string;
  onReady: (controller: InterstitialAdController) => void;
}

/**
 * Owns the interstitial ad lifecycle.
 *
 * The previous implementation invoked `useInterstitialAd` from inside a
 * `useEffect` in the provider, which is an invalid hook call — React threw, the
 * error was swallowed by a `try/catch`, and no ad ever loaded. Hooks can only be
 * called at the top level of a component, so the hook lives in this component
 * and the provider mounts it.
 */
export function InterstitialAdHost({
  sdk,
  adUnitId,
  onReady,
}: InterstitialAdHostProps) {
  const { isLoaded, isClosed, load, show } = sdk.useInterstitialAd(adUnitId, {
    requestNonPersonalizedAdsOnly: false,
  });

  // Prime the first ad, and re-arm after each one is dismissed.
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isClosed) load();
  }, [isClosed, load]);

  useEffect(() => {
    onReady({ isLoaded, show });
  }, [isLoaded, show, onReady]);

  return null;
}
