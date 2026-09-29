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
 */
export function AdBanner({ style }: AdBannerProps) {
  const { bannerEnabled, bannerAdUnitId } = useAdMob();

  if (!adsSdk || !bannerEnabled || !bannerAdUnitId) return null;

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
