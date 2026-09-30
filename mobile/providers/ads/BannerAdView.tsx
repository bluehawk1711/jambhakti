import type { AdsSdk } from './adsSdk';

interface BannerAdViewProps {
  sdk: AdsSdk;
  unitId: string;
  /**
   * Fires once the banner reports a real size — the signal that an ad was
   * actually obtained (no fill ⇒ no callback). AdBanner uses it to decide when
   * the placement may take up space.
   */
  onSizeChange?: (size: { width: number | string; height: number | string }) => void;
}

// Anchored adaptive banners size themselves to the device width, which is the
// right default for a fixed slot at the bottom of a screen.
const BANNER_SIZE = 'LARGE_ANCHORED_ADAPTIVE_BANNER';

export function BannerAdView({ sdk, unitId, onSizeChange }: BannerAdViewProps) {
  const BannerAd = sdk.BannerAd;
  const size = sdk.BannerAdSize[BANNER_SIZE];

  return (
    <BannerAd
      unitId={unitId}
      size={size}
      requestOptions={{ requestNonPersonalizedAdsOnly: false }}
      onSizeChange={onSizeChange}
    />
  );
}
