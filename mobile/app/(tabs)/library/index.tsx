import { MusicList } from '@/components/MusicList';
import { PlaylistRow } from '@/components/PlaylistRow';
import { Song } from '@/types/song';
import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, { useAnimatedScrollHandler } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { useFavorites, usePlaylists } from '@/lib/api/queries';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import {
  getDownloadedSongs,
  getRecentPlays,
} from '@/lib/db/database';
import { Text } from '@/components/ui/text';
import { ErrorState, SongSkeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';
import {
  ChevronLeft,
  Download,
  Heart,
  ListMusic,
  MoreHorizontal,
} from 'lucide-react-native';

const LIBRARY_TABS = ['All', 'Playlists', 'Liked Songs', 'Downloads'] as const;

type LibraryTab = (typeof LIBRARY_TABS)[number];

/**
 * Mockup-style "My Music": circular back + ⋯ header buttons around a centered
 * title, one row of filter pills, then collection rows — artwork, title,
 * "By Artist • N Songs", circular saffron play button. Song tabs (Liked /
 * Downloads / All's fallback list) reuse the standard song list.
 */
export default function LibraryScreen() {
  const [selectedTab, setSelectedTab] = useState<LibraryTab>('All');
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { onScrollWorklet } = useTabBarScrollSync();
  const listScrollHandler = useAnimatedScrollHandler((event) => {
    onScrollWorklet(event);
  });

  const { user } = useAuthStore();
  const favoritesQuery = useFavorites(user?.id);
  const playlistsQuery = usePlaylists();
  const favorites = favoritesQuery.data ?? [];
  const playlists = playlistsQuery.data ?? [];
  const [downloaded, setDownloaded] = useState<Song[]>([]);
  const [recentSongs, setRecentSongs] = useState<Song[]>([]);

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');

  const error =
    favoritesQuery.error?.message ?? playlistsQuery.error?.message ?? null;

  useEffect(() => {
    getDownloadedSongs().then(setDownloaded).catch(() => {});
    getRecentPlays(20).then(setRecentSongs).catch(() => {});
  }, []);

  const retry = useCallback(() => {
    favoritesQuery.refetch();
    playlistsQuery.refetch();
    getDownloadedSongs().then(setDownloaded).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoritesQuery.refetch, playlistsQuery.refetch]);

  const isLoading =
    (selectedTab === 'Liked Songs' && favoritesQuery.isLoading) ||
    (selectedTab === 'Playlists' && playlistsQuery.isLoading);

  // "All" shows the user's own listening: liked first, then recent plays.
  const allSongs: Song[] = favorites.length > 0 ? favorites : recentSongs;

  const tabLabel = (tab: LibraryTab): string => {
    switch (tab) {
      case 'All':
        return t('library.all');
      case 'Playlists':
        return t('library.playlists');
      case 'Liked Songs':
        return t('library.liked');
      case 'Downloads':
        return t('library.downloads', 'Downloads');
      default:
        return tab;
    }
  };

  const openPlaylistDetail = (pid: number, name: string) => {
    router.push({
      pathname: '/(tabs)/(home)/playlists/[id]',
      params: { id: String(pid), name },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      {/* Mockup header: circular back + ⋯ around a centered title */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={[styles.headerButton, { backgroundColor: card }]}
          onPress={() => router.push('/(tabs)/profile')}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.back', 'Go back')}
        >
          <ChevronLeft size={22} color={foreground} />
        </TouchableOpacity>
        <Text variant="subtitle" style={[styles.headerTitle, { color: foreground }]}>
          {t('library.title')}
        </Text>
        <TouchableOpacity
          style={[styles.headerButton, { backgroundColor: card }]}
          onPress={() => router.push('/(tabs)/(home)/playlists')}
          accessibilityRole="button"
          accessibilityLabel={t('library.managePlaylists', 'Manage playlists')}
        >
          <MoreHorizontal size={22} color={foreground} />
        </TouchableOpacity>
      </View>

      {/* One row of filter pills — fixed height so the horizontal ScrollView
          cannot stretch them on the cross axis (the giant-pill bug) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsContainer}
      >
        {LIBRARY_TABS.map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, selectedTab === tab && { backgroundColor: primary }]}
            onPress={() => {
              triggerHaptic('selection');
              setSelectedTab(tab);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: selectedTab === tab }}
            accessibilityLabel={tabLabel(tab)}
          >
            <Text
              variant="body"
              style={[
                styles.tabText,
                { color: muted },
                selectedTab === tab && { color: '#FFFFFF', fontWeight: '700' },
              ]}
            >
              {tabLabel(tab)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {error && selectedTab !== 'Downloads' ? (
        <ErrorState
          title={t('common.error')}
          message={error}
          retryLabel={t('common.retry')}
          onRetry={retry}
          style={styles.errorState}
        />
      ) : selectedTab === 'Playlists' ? (
        playlistsQuery.isLoading ? (
          <SongSkeleton count={6} style={styles.listContent} />
        ) : playlists.length === 0 ? (
          <View style={styles.emptyContainer}>
            <ListMusic size={48} color={muted} />
            <Text variant="subtitle" style={styles.emptyTitle}>
              {t('library.emptyPlaylists', 'No playlists yet')}
            </Text>
            <Text variant="caption" style={styles.emptyText}>
              {t('library.emptyPlaylistsSub', 'Create one from the Playlists screen.')}
            </Text>
          </View>
        ) : (
          <Animated.ScrollView
            showsVerticalScrollIndicator={false}
            onScroll={listScrollHandler}
            scrollEventThrottle={16}
          >
            {playlists.map((playlist, index) => (
              <PlaylistRow
                key={playlist.pid}
                index={index}
                title={playlist.playlist_name}
                subtitle={
                  playlist.total_records
                    ? t('library.playlistsCount', '{count} songs', {
                        count: Number(playlist.total_records),
                      })
                    : t('library.playlistLabel', 'Playlist')
                }
                imageUrl={playlist.playlist_image}
                onPress={() => openPlaylistDetail(playlist.pid, playlist.playlist_name)}
                onPlayPress={() => openPlaylistDetail(playlist.pid, playlist.playlist_name)}
              />
            ))}
            <View style={styles.bottomSpacer} />
          </Animated.ScrollView>
        )
      ) : isLoading && (selectedTab === 'Liked Songs' ? favorites : downloaded).length === 0 ? (
        <SongSkeleton count={6} style={styles.listContent} />
      ) : selectedTab === 'Liked Songs' && favorites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Heart size={48} color={muted} />
          <Text variant="subtitle" style={styles.emptyTitle}>
            {t('library.emptyLiked')}
          </Text>
          <Text variant="caption" style={styles.emptyText}>
            {t('library.emptyLikedSub')}
          </Text>
        </View>
      ) : selectedTab === 'Downloads' && downloaded.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Download size={48} color={muted} />
          <Text variant="subtitle" style={styles.emptyTitle}>
            {t('library.emptyDownloads', 'Nothing downloaded yet')}
          </Text>
          <Text variant="caption" style={styles.emptyText}>
            {t('library.emptyDownloadsSub', 'Songs you save will appear here.')}
          </Text>
        </View>
      ) : (
        <MusicList
          songs={
            selectedTab === 'Liked Songs'
              ? favorites
              : selectedTab === 'Downloads'
                ? downloaded
                : allSongs
          }
          showIndex={selectedTab === 'All'}
          showDuration
          showArtist
          onScroll={onScrollWorklet}
          contentContainerStyle={[styles.listContent, styles.listFill]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  tabsContainer: {
    paddingHorizontal: 20,
    gap: 10,
    paddingVertical: 8,
    alignItems: 'flex-start',
  },
  tab: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  listFill: {
    // Short lists (few liked/downloaded songs) center in the screen instead
    // of leaving the bottom half blank. Content taller than the viewport
    // grows the container first, so nothing is clipped.
    flexGrow: 1,
    justifyContent: 'center',
  },
  bottomSpacer: {
    height: 120,
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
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
