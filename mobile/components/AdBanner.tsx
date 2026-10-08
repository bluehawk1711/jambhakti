import { useEffect, useState } from 'react';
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
 * 2. The wrapper only takes up space (its own padding + the caller's margins)
 *    after the native `onAdLoaded` event — i.e. when a creative actually
 *    arrived. `onSizeChange` is NOT a load signal: it fires at mount with the
 *    *requested* size, which used to leave a banner-sized empty rectangle
 *    whenever the request failed or returned no fill.
 */
export function AdBanner({ style }: AdBannerProps) {
  const { bannerEnabled, bannerAdUnitId, adsReady } = useAdMob();
  const [loaded, setLoaded] = useState(false);

  // Dev-only: name the exact gate when the slot stays hidden, so an empty
  // placement is never a mystery (mirrors the [ads] logs in AdMobProvider).
  const hiddenReason = !adsSdk
    ? 'native ads SDK missing (Expo Go / web?)'
    : !adsReady
      ? 'waiting for consent/init (adsReady=false)'
      : !bannerEnabled
        ? 'banner disabled by config'
        : !bannerAdUnitId
          ? 'no banner unit id'
          : null;
  useEffect(() => {
    if (__DEV__ && hiddenReason) console.log('[ads] banner not mounted:', hiddenReason);
  }, [hiddenReason]);

  // `!adsSdk` re-stated for TS narrowing (hiddenReason already covers it).
  if (!adsSdk || hiddenReason) return null;

  return (
    <View style={[styles.container, loaded ? style : styles.hidden]}>
      <BannerAdView
        sdk={adsSdk}
        unitId={bannerAdUnitId}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={(error) => {
          // Error codes: 0 internal, 1 invalid request, 2 network, 3 no fill.
          // Surfaces *why* a slot stays hidden instead of leaving a dead gap.
          if (__DEV__) {
            const code = (error as { code?: string | number } | null)?.code;
            console.log(
              '[ads] banner failed to load:',
              code != null ? `code=${code}` : '',
              error?.message ?? error
            );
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
  // caller's margin styles are withheld until the ad has loaded, so a failed
  // or unfilled request shows nothing at all.
  hidden: {
    height: 0,
    paddingVertical: 0,
    overflow: 'hidden',
  },
});
