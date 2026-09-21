import { MusicList } from '@/components/MusicList';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFavorites, useHome } from '@/lib/api/queries';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { getRecentPlays } from '@/lib/db/database';

const LIBRARY_TABS = ['All', 'Liked Songs', 'Recent'] as const;

type LibraryTab = (typeof LIBRARY_TABS)[number];

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<LibraryTab>('All');
  const [refreshing, setRefreshing] = useState(false);

  const { user } = useAuthStore();
  const favoritesQuery = useFavorites(user?.id);
  const homeQuery = useHome();
  const favorites = favoritesQuery.data ?? [];
  const allSongs = homeQuery.data?.trending ?? [];
  const isLoading = favoritesQuery.isLoading;
  const [recentSongs, setRecentSongs] = useState<Song[]>([]);

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');

  const userId = user?.id;

  useEffect(() => {
    getRecentPlays(20).then(setRecentSongs).catch(() => {});
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      userId ? favoritesQuery.refetch() : Promise.resolve(),
      getRecentPlays(20).then(setRecentSongs),
    ]);
    setRefreshing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoritesQuery.refetch, userId]);

  const displaySongs: Song[] =
    selectedTab === 'Liked Songs'
      ? favorites
      : selectedTab === 'Recent'
        ? recentSongs
        : allSongs.length > 0
          ? allSongs
          : favorites;

  const stats = {
    songs: allSongs.length || displaySongs.length,
    liked: favorites.length,
    recent: recentSongs.length,
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      {/* Background */}
      <View style={[styles.background, { backgroundColor: card }]} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: foreground }]}>My Music</Text>
        <TouchableOpacity
          style={[styles.menuButton, { backgroundColor: border }]}
          onPress={() => router.push('/settings')}
        >
          <Ionicons name="settings-outline" size={20} color={foreground} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsContainer}
      >
        {LIBRARY_TABS.map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tab,
              { backgroundColor: card, borderColor: border },
              selectedTab === tab && { backgroundColor: primary, borderColor: primary },
            ]}
            onPress={() => setSelectedTab(tab)}
          >
            <Text
              style={[
                styles.tabText,
                { color: muted },
                selectedTab === tab && { color: '#FFFFFF' },
              ]}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: primary }]}>{stats.songs}</Text>
          <Text style={[styles.statLabel, { color: muted }]}>Songs</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: border }]} />
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: primary }]}>{stats.liked}</Text>
          <Text style={[styles.statLabel, { color: muted }]}>Liked</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: border }]} />
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: primary }]}>{stats.recent}</Text>
          <Text style={[styles.statLabel, { color: muted }]}>Recent</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity
          style={[styles.quickAction, { backgroundColor: card, borderColor: border }]}
          onPress={() => router.push('/(tabs)/(home)/playlists' as any)}
        >
          <Ionicons name="list" size={22} color={primary} />
          <Text style={[styles.quickActionText, { color: foreground }]}>Playlists</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.quickAction, { backgroundColor: card, borderColor: border }]}
          onPress={() => router.push('/(tabs)/(home)/recent' as any)}
        >
          <Ionicons name="time" size={22} color={primary} />
          <Text style={[styles.quickActionText, { color: foreground }]}>Recent</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.quickAction, { backgroundColor: card, borderColor: border }]}
          onPress={() => router.push('/(tabs)/(home)/artists' as any)}
        >
          <Ionicons name="mic" size={22} color={primary} />
          <Text style={[styles.quickActionText, { color: foreground }]}>Artists</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {isLoading && displaySongs.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: muted }]}>Loading library...</Text>
        </View>
      ) : displaySongs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons
            name={
              selectedTab === 'Liked Songs'
                ? 'heart-outline'
                : selectedTab === 'Recent'
                  ? 'time-outline'
                  : 'musical-notes-outline'
            }
            size={48}
            color={muted}
          />
          <Text style={[styles.emptyTitle, { color: foreground }]}>
            {selectedTab === 'Liked Songs'
              ? 'No liked songs yet'
              : selectedTab === 'Recent'
                ? 'No recent plays'
                : 'No songs available'}
          </Text>
          <Text style={[styles.emptyText, { color: muted }]}>
            {selectedTab === 'Liked Songs'
              ? 'Tap the heart on any song to add it here.'
              : selectedTab === 'Recent'
                ? 'Songs you play will appear here.'
                : 'Pull down to refresh.'}
          </Text>
        </View>
      ) : (
        <MusicList
          songs={displaySongs}
          showIndex={selectedTab !== 'Liked Songs'}
          showDuration={true}
          showArtist={true}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    ...StyleSheet.absoluteFill,
    height: 200,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsContainer: {
    paddingHorizontal: 20,
    gap: 12,
    paddingVertical: 8,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    gap: 24,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 30,
  },
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 16,
  },
  quickAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickActionText: { fontSize: 13, fontWeight: '600' },
  listContent: {
    paddingHorizontal: 16,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
