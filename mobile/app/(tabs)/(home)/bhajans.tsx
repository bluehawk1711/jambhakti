import { Music2, Play } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';

import { MusicList } from '@/components/MusicList';
import { RecentBhajanStrip } from '@/components/RecentBhajanStrip';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, SongSkeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { getRecentPlays } from '@/lib/db/database';
import { playRecentSong } from '@/lib/player/recentPlayback';
import { flattenPages } from '@/lib/api/pagination';
import { useAllSongsInfinite } from '@/lib/api/queries';
import { useTranslation } from '@/lib/i18n';
import type { Song } from '@/types/song';

/**
 * The complete catalogue — mobile counterpart of the web /bhajans page.
 * Header, Play all, recently played, then an infinite list.
 */
export default function AllBhajansScreen() {
  const query = useAllSongsInfinite();
  const playSong = usePlayerStore((s) => s.playSong);
  const { t } = useTranslation();
  const { onScrollWorklet } = useTabBarScrollSync();
  const { contentBottomPadding } = useTabBarLayout();

  const background = useColor('background');
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const card = useColor('card');
  const border = useColor('border');
  const muted = useColor('mutedForeground');

  const [recentSongs, setRecentSongs] = useState<Song[]>([]);

  const loadRecent = useCallback(() => {
    getRecentPlays(12).then(setRecentSongs).catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecent();
    }, [loadRecent]),
  );

  const songs = flattenPages(query.data);
  const total = query.data?.pages[0]?.total ?? 0;

  const playAll = () => {
    if (songs.length > 0) playSong(songs[0], songs);
  };

  const onRefresh = useCallback(() => {
    void query.refetch();
    loadRecent();
  }, [query, loadRecent]);

  const countLine = query.isPending
    ? t('bhajans.loading', 'Loading the library…')
    : total > 0
      ? t('bhajans.count', '{count} tracks in one list', { count: total })
      : t('bhajans.emptySub', 'The complete library in one list');

  const header = (
    <View>
      <View style={[styles.hero, { backgroundColor: card, borderColor: border }]}>
        <View style={[styles.heroIcon, { backgroundColor: primary }]}>
          <Music2 size={30} color={primaryForeground} />
        </View>
        <View style={styles.heroBody}>
          <Text variant="caption" style={[styles.eyebrow, { color: muted }]}>
            {t('bhajans.eyebrow', 'THE WHOLE LIBRARY')}
          </Text>
          <Text variant="subtitle" style={[styles.heroTitle, { color: foreground }]}>
            {t('bhajans.title', 'All Bhajans')}
          </Text>
          <Text variant="caption" style={{ color: muted }}>
            {countLine}
          </Text>
        </View>
        <Button
          size="sm"
          icon={Play}
          onPress={playAll}
          disabled={songs.length === 0}
          accessibilityLabel={t('bhajans.playAll', 'Play all bhajans')}
        >
          {t('common.playAll')}
        </Button>
      </View>

      <RecentBhajanStrip
        songs={recentSongs}
        onPlay={(song, index) => void playRecentSong(song, recentSongs, index)}
      />
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('bhajans.title', 'All Bhajans')}
        subtitle={countLine}
        showBack
      />

      {query.isError ? (
        <ErrorState
          title={t('bhajans.error', "The library didn't load")}
          message={t('common.offlineSub')}
          onRetry={() => void query.refetch()}
          retryLabel={t('common.retry')}
          style={styles.state}
        />
      ) : query.isPending ? (
        <SongSkeleton count={8} style={styles.skeleton} />
      ) : songs.length === 0 ? (
        <EmptyState
          icon={<Music2 size={32} color={primary} />}
          title={t('bhajans.empty', 'No bhajans yet')}
          subtitle={t('bhajans.emptySub', 'Tracks appear here as soon as they are published.')}
          style={styles.state}
        />
      ) : (
        <MusicList
          songs={songs}
          showIndex
          showArtist
          showDuration={false}
          ListHeaderComponent={header}
          onScroll={onScrollWorklet}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) {
              void query.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.6}
          contentContainerStyle={[styles.listContent, { paddingBottom: contentBottomPadding }]}
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <ActivityIndicator style={styles.footer} color={primary} />
            ) : query.hasNextPage ? undefined : (
              <Text variant="caption" style={[styles.end, { color: muted }]}>
                {t('bhajans.end', "That's all of them — {count} bhajans", {
                  count: songs.length,
                })}
              </Text>
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching && !query.isFetchingNextPage}
              onRefresh={onRefresh}
              tintColor={primary}
              colors={[primary]}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 4,
    padding: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBody: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  listContent: {},
  skeleton: {
    paddingHorizontal: 20,
    marginTop: 12,
  },
  state: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 80,
  },
  footer: {
    paddingVertical: 20,
  },
  end: {
    textAlign: 'center',
    paddingVertical: 20,
  },
});
