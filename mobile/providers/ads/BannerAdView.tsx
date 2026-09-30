import type { AdsSdk } from './adsSdk';

interface BannerAdViewProps {
  sdk: AdsSdk;
  unitId: string;
  /**
   * Fired only when an ad actually finished loading (native `onAdLoaded`).
   *
   * NOT `onSizeChange`: on Android that event fires as soon as the size prop
   * is applied (i.e. at mount, with the *requested* size) and on iOS when
   * `load` is called — before any ad exists. Gating on it showed an empty
   * banner-sized rectangle whenever the request failed or returned no fill.
   */
  onAdLoaded?: (size: { width: number; height: number }) => void;
  /** Failed request (error code: 0 internal, 1 invalid, 2 network, 3 no fill). */
  onAdFailedToLoad?: (error: Error) => void;
}

// Anchored adaptive banners size themselves to the device width, which is the
// right default for a fixed slot at the bottom of a screen.
const BANNER_SIZE = 'LARGE_ANCHORED_ADAPTIVE_BANNER';

export function BannerAdView({ sdk, unitId, onAdLoaded, onAdFailedToLoad }: BannerAdViewProps) {
  const BannerAd = sdk.BannerAd;
  const size = sdk.BannerAdSize[BANNER_SIZE];

  return (
    <BannerAd
      unitId={unitId}
      size={size}
      requestOptions={{ requestNonPersonalizedAdsOnly: false }}
      onAdLoaded={onAdLoaded}
      onAdFailedToLoad={onAdFailedToLoad}
    />
  );
}
