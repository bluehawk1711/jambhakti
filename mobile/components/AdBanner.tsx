import { useState } from 'react';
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
 * Two-stage visibility keeps the layout honest:
 * 1. `adsReady` holds the first paint until the UMP consent flow settles (it
 *    fails open, so the wait is only the consent round-trip) — ad requests must
 *    not fire before consent is resolved.
 * 2. Until the banner reports a real size (only happens when an ad was
 *    actually obtained — a no-fill or rejected unit id never fires it) the
 *    wrapper collapses to zero height and drops the caller's margins, so a
 *    failed request can't leave an empty gap where the ad would have been.
 */
export function AdBanner({ style }: AdBannerProps) {
  const { bannerEnabled, bannerAdUnitId, adsReady } = useAdMob();
  const [sized, setSized] = useState(false);

  if (!adsSdk || !adsReady || !bannerEnabled || !bannerAdUnitId) return null;

  return (
    <View style={[styles.container, sized ? style : styles.hidden]}>
      <BannerAdView
        sdk={adsSdk}
        unitId={bannerAdUnitId}
        onSizeChange={(size) => {
          const width = Number(size.width);
          const height = Number(size.height);
          if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
            setSized(true);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  // Collapsed pre-load state: no height, no padding, and (critically) the
  // caller's margin styles are withheld until `sized`, so nothing shows.
  hidden: {
    height: 0,
    paddingVertical: 0,
    overflow: 'hidden',
  },
});
