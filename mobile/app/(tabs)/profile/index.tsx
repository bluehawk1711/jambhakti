import { useAuthStore } from '@/lib/store/useAuthStore';
import { useFavorites } from '@/lib/api/queries';
import { useListeningStats } from '@/hooks/useListeningStats';
import { getAllPlaylists } from '@/lib/api/userPlaylists';
import { useTranslation } from '@/lib/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { playbackController } from '@/lib/player/playbackController';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { MenuItem } from '@/components/MenuItem';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SectionHeading } from '@/components/SectionHeading';
import { AppFooter } from '@/components/AppFooter';
import { LogoutBannerButton } from '@/components/LogoutBannerButton';
import { ModeToggle } from '@/components/ui/mode-toggle';
import { Text } from '@/components/ui/text';
import { AlertDialog, useAlertDialog } from '@/components/ui/alert-dialog';
import { GRADIENTS } from '@/theme/globals';
import {
  Clock,
  Disc,
  Heart,
  ListMusic,
  LogOut,
  MessageSquarePlus,
  Mic,
  Music2,
  Pencil,
  Settings,
} from 'lucide-react-native';

/**
 * Compact "38h"-style label for the Listened stat: hours once past an hour,
 * otherwise minutes — keeps the stat cell a fixed width.
 */
function formatListened(seconds: number): string {
  if (seconds <= 0) return '0m';
  if (seconds < 60) return '<1m';
  const hours = Math.floor(seconds / 3600);
  if (hours > 0) return `${hours}h`;
  return `${Math.floor(seconds / 60)}m`;
}

export default function ProfileScreen() {
  const { user, logout } = useAuthStore();
  const favorites = useFavorites(user?.id).data ?? [];
  const { t } = useTranslation();
  const logoutDialog = useAlertDialog();
  const queryClient = useQueryClient();
  const appDetails = useConfigStore((s) => s.appDetails);
  const { contentBottomPadding } = useTabBarLayout();

  // Real, user-owned counts only. The old "Songs" stat showed the backend's
  // whole catalogue size — meaningless on a personal profile — and playlists
  // was a hardcoded ∞.
  const [playlistCount, setPlaylistCount] = useState(0);
  const listenedSeconds = useListeningStats(user?.id);
  // Counts change on other screens (create/delete playlist) and on the web.
  // Refresh on focus so the profile never shows a stale library size.
  useFocusEffect(
    useCallback(() => {
      getAllPlaylists()
        .then((rows) => setPlaylistCount(rows.length))
        .catch(() => {});
    }, [])
  );

  const background = useColor('background');
  const card = useColor('card');
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');
  const border = useColor('border');
  const destructive = useColor('destructive');
  const green = useColor('green');
  const blue = useColor('blue');
  const purple = useColor('purple');
  const orange = useColor('orange');

  const nav = (path: Parameters<typeof router.push>[0]) => {
    triggerHaptic('impact-light');
    // navigate, not push: destinations like /(tabs)/(home)/playlists and
    // /(tabs)/(home)/recent live in ANOTHER tab's stack — push switches to
    // the Home tab first, so the user briefly lands on Home before the pushed
    // screen slides in. navigate resolves the nested screen in one
    // transaction and opens it directly.
    router.navigate(path);
  };

  const handleLogout = useCallback(() => {
    triggerHaptic('impact-light');
    logoutDialog.open();
  }, [logoutDialog]);

  const confirmLogout = useCallback(() => {
    triggerHaptic('impact-light');
    // Full teardown per AGENTS "Clear all data on logout": stop playback,
    // drop every cached API list (favorites/home/search), then sign out.
    try {
      playbackController.stopAndClear();
    } catch {
      // Player may not be initialised — logout must not depend on it.
    }
    queryClient.clear();
    logout();
    router.replace('/auth');
  }, [logout, queryClient]);

  const initial = (user?.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('profile.title')}
        subtitle={t('profile.eyebrow')}
        showSearch
        right={<ModeToggle />}
      />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInUp.duration(500)} style={styles.hero}>
            <View style={styles.avatarWrap}>
              {user?.avatarUrl ? (
                <Image
                  source={{ uri: user.avatarUrl }}
                  style={[styles.avatar, { borderColor: `${primary}60`, shadowColor: primary }]}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  accessibilityIgnoresInvertColors
                />
              ) : (
                <LinearGradient
                  colors={GRADIENTS.brand}
                  style={[styles.avatar, { borderColor: `${primary}60`, shadowColor: primary }]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Text variant="body" style={[styles.avatarText, { color: primaryFg }]}>
                    {initial}
                  </Text>
                </LinearGradient>
              )}
              <View style={[styles.onlineDot, { borderColor: background, backgroundColor: green }]} />
            </View>

            <Text variant="title" style={styles.userName}>
              {user?.name || t('common.guest')}
            </Text>
            <Text variant="caption" style={styles.userEmail}>
              {user?.email || t('common.notSignedIn')}
            </Text>

            <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.editButton, { backgroundColor: primary, shadowColor: primary }]}
                onPress={() => nav('/(tabs)/profile/edit')}
                accessibilityRole="button"
                accessibilityLabel={t('profile.edit')}
              >
                <Pencil size={16} color={primaryFg} />
                <Text variant="body" style={[styles.editText, { color: primaryFg }]}>
                  {t('profile.edit')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.logoutButton, { backgroundColor: card, borderColor: `${destructive}40` }]}
                onPress={handleLogout}
                accessibilityRole="button"
                accessibilityLabel={t('common.logout')}
              >
                <LogOut size={16} color={destructive} />
                <Text variant="body" style={[styles.logoutText, { color: destructive }]}>
                  {t('common.logout')}
                </Text>
              </TouchableOpacity>
            </Animated.View>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(200).duration(400)}
          style={[styles.statsCard, { backgroundColor: card, borderColor: border }]}
        >
          <View style={styles.statItem}>
            <Heart size={20} color={primary} />
            <Text variant="body" style={styles.statValue}>
              {favorites.length}
            </Text>
            <Text variant="caption" style={styles.statLabel}>
              {t('profile.statFavorites')}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: border }]} />
          <View style={styles.statItem}>
            <ListMusic size={20} color={purple} />
            <Text variant="body" style={styles.statValue}>
              {playlistCount}
            </Text>
            <Text variant="caption" style={styles.statLabel}>
              {t('profile.playlists')}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: border }]} />
          <View style={styles.statItem}>
            <Clock size={20} color={orange} />
            <Text variant="body" style={styles.statValue}>
              {formatListened(listenedSeconds)}
            </Text>
            <Text variant="caption" style={styles.statLabel}>
              {t('profile.statListened')}
            </Text>
          </View>
        </Animated.View>

        <SectionHeading label={t('profile.myMusic')} />
        <Animated.View
          entering={FadeInDown.delay(260).duration(400)}
          style={[styles.menuCard, { backgroundColor: card, borderColor: border }]}
        >
          <MenuItem
            icon={Music2}
            color={orange}
            label={t('profile.allBhajans', 'All Bhajans')}
            subtext={t('profile.allBhajansSub', 'The complete catalogue')}
            onPress={() => nav('/(tabs)/(home)/bhajans' as Href)}
          />
          <MenuItem
            icon={Heart}
            color={primary}
            label={t('profile.favorites')}
            subtext={`${favorites.length} ${t('profile.favoritesSub')}`}
            onPress={() => nav('/(tabs)/favorites')}
          />
          <MenuItem
            icon={ListMusic}
            color={purple}
            label={t('profile.myPlaylists', 'My Playlists')}
            subtext={t('profile.myPlaylistsSub', 'Your created playlists')}
            onPress={() => nav('/(tabs)/(home)/playlists')}
          />
          <MenuItem
            icon={Clock}
            color={blue}
            label={t('profile.recent')}
            subtext={t('profile.recentSub')}
            onPress={() => nav('/(tabs)/(home)/recent')}
          />
          <MenuItem
            icon={Disc}
            color={green}
            label={t('profile.albums')}
            subtext={t('profile.albumsSub')}
            onPress={() => nav('/(tabs)/albums')}
          />
          <MenuItem
            icon={Mic}
            color={primary}
            label={t('profile.artists')}
            subtext={t('profile.artistsSub')}
            onPress={() => nav('/(tabs)/(home)/artists')}
            last
          />
        </Animated.View>

        <SectionHeading label={t('profile.community')} />
        <Animated.View
          entering={FadeInDown.delay(300).duration(400)}
          style={[styles.menuCard, { backgroundColor: card, borderColor: border }]}
        >
          <MenuItem
            icon={MessageSquarePlus}
            color={primary}
            label={t('suggest.menuTitle')}
            subtext={t('suggest.menuSubtitle')}
            onPress={() => nav('/(tabs)/profile/suggest-bhajan' as Href)}
            last
          />
        </Animated.View>

        <SectionHeading label={t('profile.preferences')} />
        <Animated.View
          entering={FadeInDown.delay(320).duration(400)}
          style={[styles.menuCard, { backgroundColor: card, borderColor: border }]}
        >
          {/* Terms & Privacy live in Settings — repeating them here just
              cluttered the profile. */}
          <MenuItem
            icon={Settings}
            color={blue}
            label={t('profile.settings')}
            subtext={t('profile.settingsSub')}
            onPress={() => nav('/settings')}
            last
          />
        </Animated.View>

        <LogoutBannerButton label={t('profile.logoutAll')} onPress={handleLogout} />
        <AppFooter brandName={appDetails?.app_name || 'Jambh Bhakti'} />

        <View style={{ height: contentBottomPadding }} />
      </ScrollView>

      <AlertDialog
        isVisible={logoutDialog.isVisible}
        onClose={logoutDialog.close}
        title={t('common.logoutTitle')}
        description={t('common.logoutMsg')}
        confirmText={t('common.logout')}
        cancelText={t('common.cancel')}
        onConfirm={() => {
          logoutDialog.close();
          confirmLogout();
        }}
        onCancel={logoutDialog.close}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },
  hero: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  avatarWrap: { position: 'relative', marginBottom: 14 },
  avatar: {
    width: 108,
    height: 108,
    borderRadius: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 12,
  },
  avatarText: { fontSize: 42, fontWeight: 'bold' },
  onlineDot: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
  },
  userName: { fontSize: 24, fontWeight: 'bold' },
  userEmail: { fontSize: 14, marginTop: 4 },
  actionsRow: { flexDirection: 'row', gap: 12, marginTop: 20 },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    height: 42,
    borderRadius: 21,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  editText: { fontSize: 14, fontWeight: '600' },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
  },
  logoutText: { fontSize: 14, fontWeight: '500' },
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 16,
    justifyContent: 'space-around',
  },
  statItem: { alignItems: 'center', gap: 4 },
  statValue: { fontSize: 20, fontWeight: 'bold' },
  statLabel: { fontSize: 12 },
  statDivider: { width: 1, height: '80%', alignSelf: 'center' },
  menuCard: {
    marginHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
});
