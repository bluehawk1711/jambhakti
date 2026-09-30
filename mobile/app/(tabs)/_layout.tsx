import { AnimatedTabBar } from '@/components/AnimatedTabBar';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Redirect, Tabs } from 'expo-router';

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
  if (!userId) {
    return <Redirect href="/auth" />;
  }

  return (
    <Tabs
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="(home)" options={{ title: 'Home' }} />
      <Tabs.Screen name="albums" options={{ title: 'Albums' }} />
      <Tabs.Screen name="library" options={{ title: 'Library' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      {/* Hidden from tab bar — opened from headers / profile */}
      <Tabs.Screen name="favorites" options={{ href: null }} />
      <Tabs.Screen name="search" options={{ href: null }} />
    </Tabs>
  );
}
