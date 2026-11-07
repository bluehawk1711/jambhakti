import { MusicList } from '@/components/MusicList';
import { PlaylistRow } from '@/components/PlaylistRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, SongSkeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useOffline } from '@/hooks/useOffline';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { useFavorites, usePlaylists } from '@/lib/api/queries';
import { getDownloadedSongs, getRecentPlays } from '@/lib/db/database';
import { useTranslation } from '@/lib/i18n';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Song } from '@/types/song';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, { useAnimatedScrollHandler } from 'react-native-reanimated';
import { Download, Heart, ListMusic, Music } from 'lucide-react-native';

const LIBRARY_TABS = ['All', 'Playlists', 'Liked Songs', 'Downloads'] as const;

type LibraryTab = (typeof LIBRARY_TABS)[number];

/**
 * My Music: large title + live counts subtitle, one fixed row of section
 * pills, then the section content. Every state (loading / empty / error)
 * fills the content area so the pill row never absorbs free space.
 */
export default function LibraryScreen() {
  const [selectedTab, setSelectedTab] = useState<LibraryTab>('All');
  const { t } = useTranslation();
  const isOffline = useOffline();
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
  const border = useColor('border');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');

  useEffect(() => {
    getDownloadedSongs().then(setDownloaded).catch(() => {});
    getRecentPlays(20).then(setRecentSongs).catch(() => {});
  }, []);

  const retry = useCallback(() => {
    favoritesQuery.refetch();
    playlistsQuery.refetch();
    getDownloadedSongs().then(setDownloaded).catch(() => {});
    getRecentPlays(20).then(setRecentSongs).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoritesQuery.refetch, playlistsQuery.refetch]);

  // "All" shows the user's own listening: liked first, then recent plays.
  const allSongs: Song[] = favorites.length > 0 ? favorites : recentSongs;

  const isLoading =
    selectedTab === 'Playlists'
      ? playlistsQuery.isLoading
      : selectedTab === 'Liked Songs'
        ? favoritesQuery.isLoading
        : selectedTab === 'All'
          ? favoritesQuery.isLoading && allSongs.length === 0
          : false;

  const favError = favoritesQuery.error?.message ?? null;
  const plError = playlistsQuery.error?.message ?? null;
  const queryError =
    selectedTab === 'Downloads'
      ? null
      : selectedTab === 'Playlists'
        ? plError
        : favError;

  const subtitle = isLoading
    ? undefined
    : selectedTab === 'Playlists'
      ? `${playlists.length} ${t('library.playlists')}`
      : selectedTab === 'Liked Songs'
        ? `${favorites.length} ${t('library.songs')}`
        : selectedTab === 'Downloads'
          ? `${downloaded.length} ${t('library.songs')}`
          : `${favorites.length} ${t('library.likedStat')} · ${recentSongs.length} ${t('library.recentStat')}`;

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
    // navigate: the detail lives in the Home tab's stack (see header button).
    router.navigate({
      pathname: '/(tabs)/(home)/playlists/[id]',
      params: { id: String(pid), name },
    });
  };

  const browseCta = (
    <Button size="sm" onPress={() => router.navigate('/(tabs)/search')}>
      {t('library.browseSongs', 'Browse songs')}
    </Button>
  );

  const skeleton = <SongSkeleton count={6} style={styles.skeletonFill} />;

  const renderList = (songs: Song[], showIndex = false) => (
    <MusicList
      songs={songs}
      showIndex={showIndex}
      showDuration
      showArtist
      onScroll={onScrollWorklet}
      contentContainerStyle={styles.listFill}
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('library.title')}
        subtitle={subtitle}
        showSearch
        right={
          <TouchableOpacity
            style={[styles.headerBtn, { backgroundColor: card, borderColor: border }]}
            onPress={() => {
              triggerHaptic('impact-light');
              // navigate, not push: playlists live in the Home tab's stack —
              // push flashes Home first, then the playlists screen.
              router.navigate('/(tabs)/(home)/playlists');
            }}
            accessibilityRole="button"
            accessibilityLabel={t('library.managePlaylists', 'Manage playlists')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            {/* ListMusic (not MoreVertical): the button opens the playlists
                screen — a 3-dot "more options" glyph promised a menu. */}
            <ListMusic size={20} color={primary} />
          </TouchableOpacity>
        }
      />

      {/* Section pills — flexGrow/flexShrink pinned to 0 so the horizontal
          ScrollView never competes with content for vertical free space. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsRow}
        contentContainerStyle={styles.tabsContainer}
      >
        {LIBRARY_TABS.map((tab) => {
          const isSelected = selectedTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={[
                styles.tab,
                { backgroundColor: card, borderColor: border },
                isSelected && { backgroundColor: primary, borderColor: primary },
              ]}
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic('selection');
                setSelectedTab(tab);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={tabLabel(tab)}
            >
              <Text
                variant="body"
                style={[
                  styles.tabText,
                  { color: foreground },
                  isSelected && { color: primaryForeground, fontWeight: '700' },
                ]}
              >
                {tabLabel(tab)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.contentArea}>
        {queryError ? (
          <ErrorState
            title={isOffline ? t('common.offline') : t('common.error')}
            message={isOffline ? t('common.offlineSub') : queryError}
            onRetry={retry}
            retryLabel={t('common.retry')}
            style={styles.stateFill}
          />
        ) : selectedTab === 'Playlists' ? (
          isLoading ? (
            skeleton
          ) : playlists.length === 0 ? (
            <EmptyState
              icon={<ListMusic size={32} color={primary} />}
              title={t('library.emptyPlaylists')}
              subtitle={t('library.emptyPlaylistsSub')}
              action={
                <Button
                  size="sm"
                  onPress={() => router.navigate('/(tabs)/(home)/playlists')}
                >
                  {t('library.createPlaylist', 'Create playlist')}
                </Button>
              }
              style={styles.stateFill}
            />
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
                  onPress={() =>
                    openPlaylistDetail(playlist.pid, playlist.playlist_name)
                  }
                  onPlayPress={() =>
                    openPlaylistDetail(playlist.pid, playlist.playlist_name)
                  }
                />
              ))}
              <View style={styles.bottomSpacer} />
            </Animated.ScrollView>
          )
        ) : selectedTab === 'Liked Songs' ? (
          isLoading ? (
            skeleton
          ) : favorites.length === 0 ? (
            <EmptyState
              icon={<Heart size={32} color={primary} />}
              title={t('library.emptyLiked')}
              subtitle={t('library.emptyLikedSub')}
              action={browseCta}
              style={styles.stateFill}
            />
          ) : (
            renderList(favorites)
          )
        ) : selectedTab === 'Downloads' ? (
          downloaded.length === 0 ? (
            <EmptyState
              icon={<Download size={32} color={primary} />}
              title={t('library.emptyDownloads')}
              subtitle={t('library.emptyDownloadsSub')}
              action={browseCta}
              style={styles.stateFill}
            />
          ) : (
            renderList(downloaded)
          )
        ) : isLoading ? (
          skeleton
        ) : allSongs.length === 0 ? (
          <EmptyState
            icon={<Music size={32} color={primary} />}
            title={t('library.emptyAllTitle', 'Start your library')}
            subtitle={t('library.emptyAllNewSub')}
            action={browseCta}
            style={styles.stateFill}
          />
        ) : (
          renderList(allSongs, true)
        )}
      </View>

      {/* Keeps screen readers on live content while skeletons are hidden. */}
      {isLoading && (
        <Text
          variant="caption"
          style={styles.srLoading}
          accessibilityLiveRegion="polite"
        >
          {t('library.loading')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexGrow: 0,
    flexShrink: 0,
  },
  tabsContainer: {
    paddingHorizontal: 20,
    gap: 10,
    paddingVertical: 8,
  },
  tab: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  contentArea: {
    flex: 1,
  },
  skeletonFill: {
    flexGrow: 1,
    paddingHorizontal: 16,
  },
  listFill: {
    paddingHorizontal: 16,
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingBottom: 120,
  },
  stateFill: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 80,
  },
  bottomSpacer: {
    height: 120,
  },
  srLoading: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
});
