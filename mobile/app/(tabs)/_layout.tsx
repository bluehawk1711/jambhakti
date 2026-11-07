import { AnimatedTabBar } from '@/components/AnimatedTabBar';
import { OfflineScreen } from '@/components/OfflineScreen';
import { useColor } from '@/hooks/useColor';
import { useOffline } from '@/hooks/useOffline';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Redirect, Tabs } from 'expo-router';
import { Easing, StyleSheet, useWindowDimensions, View, type Animated } from 'react-native';

/**
 * Horizontal page-slide for tab scenes: each scene travels exactly one
 * viewport width, so the outgoing and incoming pages tile with no gap
 * mid-transition (the incoming page sits on top via the navigator's
 * focus-based zIndex).
 *
 * The vendored bottom-tabs progress model is -1 = left of the active tab,
 * 0 = active, +1 = right of it — direction therefore follows tab order for
 * free: switching forward slides the new page in from the right, backward
 * from the left, like a strip of pages being paged through.
 */
function makeSlideInterpolator(width: number) {
  return ({ current }: { current: { progress: Animated.Value } }) => ({
    sceneStyle: {
      transform: [
        {
          translateX: current.progress.interpolate({
            inputRange: [-1, 0, 1],
            outputRange: [-width, 0, width],
          }),
        },
      ],
    },
  });
}

/** Matched to the tab-bar pill (280ms ease-out-cubic) so both move as one. */
const TAB_SLIDE_SPEC = {
  animation: 'timing' as const,
  config: { duration: 280, easing: Easing.out(Easing.cubic) },
};

/**
 * 4-tab bar (Home / Albums / Library / Profile).
 * Search lives in each screen's header; Favorites/Playlists/Recent live under Profile.
 * Custom AnimatedTabBar replaces NativeTabs for a premium animated look.
 * The mini player (PlayerBar) lives in the root layout so it also shows on
 * pushed screens (album, artist, settings, …).
 */
export default function TabsLayout() {
  // Signed out → the tab shell must not stay reachable (back gesture / task
  // restore used to reopen it after logout, which looked like "logout does
  // nothing"). Redirects to auth the moment the store clears.
  const userId = useAuthStore((s) => s.userId);
  // Fresh width on rotate/fold — scenes slide by one viewport width.
  const { width } = useWindowDimensions();
  const isOffline = useOffline();
  const backgroundColor = useColor('background');

  if (!userId) {
    return <Redirect href="/auth" />;
  }

  return (
    <View style={styles.root}>
      <Tabs
        tabBar={(props) => <AnimatedTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          // `transitionSpec` is what arms the animation in the vendored
          // navigator (hasAnimation checks it) — a sceneStyleInterpolator
          // alone would run with duration 0 and never be seen.
          transitionSpec: TAB_SLIDE_SPEC,
          sceneStyleInterpolator: makeSlideInterpolator(width),
        }}
      >
        <Tabs.Screen name="(home)" options={{ title: 'Home' }} />
        <Tabs.Screen name="albums" options={{ title: 'Albums' }} />
        <Tabs.Screen name="library" options={{ title: 'Library' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        {/* Hidden from tab bar — opened from headers / profile */}
        <Tabs.Screen name="favorites" options={{ href: null }} />
        <Tabs.Screen name="search" options={{ href: null }} />
      </Tabs>

      {/* Offline guard for the whole tab shell. Rendered as an overlay rather
          than an early return so the navigator stays mounted: a NetInfo flap
          (e.g. attaching a captive portal) no longer resets the active tab or
          the scroll position, and audio keeps playing underneath. The mini
          player lives in the root layout, so it stays usable above this. */}
      {isOffline && (
        <View
          style={[styles.offlineOverlay, { backgroundColor }]}
          accessibilityViewIsModal
        >
          <OfflineScreen />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  offlineOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    elevation: 20,
  },
});
