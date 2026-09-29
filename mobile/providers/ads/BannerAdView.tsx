import type { AdsSdk } from './adsSdk';

interface BannerAdViewProps {
  sdk: AdsSdk;
  unitId: string;
}

// Anchored adaptive banners size themselves to the device width, which is the
// right default for a fixed slot at the bottom of a screen.
const BANNER_SIZE = 'LARGE_ANCHORED_ADAPTIVE_BANNER';

export function BannerAdView({ sdk, unitId }: BannerAdViewProps) {
  const BannerAd = sdk.BannerAd;
  const size = sdk.BannerAdSize[BANNER_SIZE];

  return (
    <BannerAd
      unitId={unitId}
      size={size}
      requestOptions={{ requestNonPersonalizedAdsOnly: false }}
    />
  );
}
