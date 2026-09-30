import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useAdMob } from '@/providers/admob-provider';
import { adsSdk } from '@/providers/ads/adsSdk';
import { BannerAdView } from '@/providers/ads/BannerAdView';

interface AdBannerProps {
  style?: ViewStyle;
}

/**
 * Single entry point for banner placement. Renders nothing when ads are
 * disabled by remote config, unconfigured, or running on a platform without the
 * ads SDK — so callers never need their own guards.
 *
 * `adsReady` holds the first paint until the UMP consent flow settles (it fails
 * open, so the wait is only the consent round-trip) — ad requests must not fire
 * before consent is resolved.
 */
export function AdBanner({ style }: AdBannerProps) {
  const { bannerEnabled, bannerAdUnitId, adsReady } = useAdMob();

  if (!adsSdk || !adsReady || !bannerEnabled || !bannerAdUnitId) return null;

  return (
    <View style={[styles.container, style]}>
      <BannerAdView sdk={adsSdk} unitId={bannerAdUnitId} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
});
