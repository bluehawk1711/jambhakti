import type { ApiAlbum } from '@/types/api';
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';
import { useAlbumsInfinite } from '@/lib/api/queries';
import { flattenPages } from '@/lib/api/pagination';
import { Disc, Music, Play } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/queryKeys';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  FadeIn,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { ScreenHeader } from '@/components/ScreenHeader';
import { AdBanner } from '@/components/AdBanner';
import { Text } from '@/components/ui/text';
import { CardSkeleton, ErrorState } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';
import { withOpacity } from '@/theme/colors';

const { width } = Dimensions.get('window');
const CARD_GAP = 16;
const CARD_WIDTH = (width - 40 - CARD_GAP) / 2;

export default function AlbumsScreen() {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const { t } = useTranslation();
  const { onScrollWorklet } = useTabBarScrollSync();
  const { contentBottomPadding } = useTabBarLayout();
  const scrollHandler = useAnimatedScrollHandler((event) => {
    onScrollWorklet(event);
  });

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');
  const border = useColor('border');

  const albumsQuery = useAlbumsInfinite();
  const albums = useMemo(
    () => flattenPages(albumsQuery.data),
    [albumsQuery.data]
  );
  const loading = albumsQuery.isLoading;
  const error = albumsQuery.error?.message ?? null;

  const load = useCallback(async () => {
    await queryClient.refetchQueries({ queryKey: queryKeys.albumsInfinite() });
  }, [queryClient]);

  const loadMore = useCallback(() => {
    if (albumsQuery.hasNextPage && !albumsQuery.isFetchingNextPage) {
      void albumsQuery.fetchNextPage();
    }
  }, [albumsQuery]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const renderAlbum = useCallback(
    ({ item }: { item: ApiAlbum; index: number }) => (
      <AlbumCard
        album={item}
        card={card}
        foreground={foreground}
        muted={muted}
        border={border}
        primary={primary}
        primaryFg={primaryFg}
        onPress={() =>
          router.push({
            pathname: '/album/[id]',
            params: { id: String(item.aid), name: item.album_name, image: item.album_image },
          })
        }
      />
    ),
    [card, foreground, muted, border, primary, primaryFg]
  );

  // Grid rows (pairs of albums) with a full-width banner slot between every
  // three rows — FlatList's numColumns can't span a cell across a row, so the
  // 2-column layout is grouped manually here.
  const gridRows = useMemo(() => {
    type Row =
      | { kind: 'albums'; key: string; items: ApiAlbum[] }
      | { kind: 'ad'; key: string };
    const rows: Row[] = [];
    let bucket: ApiAlbum[] = [];
    albums.forEach((album, i) => {
      bucket.push(album);
      if (bucket.length === 2) {
        rows.push({ kind: 'albums', key: `row_${i}_${album.aid}`, items: bucket });
        bucket = [];
        // Banner only when more cards follow (no dangling ad after the last row).
        if ((i + 1) % 6 === 0 && i + 1 < albums.length) {
          rows.push({ kind: 'ad', key: `ad_${i + 1}` });
        }
      }
    });
    if (bucket.length > 0) {
      rows.push({ kind: 'albums', key: `row_last_${bucket[0].aid}`, items: bucket });
    }
    return rows;
  }, [albums]);

  const renderGridItem = useCallback(
    ({ item }: { item: (typeof gridRows)[number] }) => {
      if (item.kind === 'ad') {
        // AdBanner returns null (and collapses to nothing) when the ad can't
        // fill, so it owns the spacing — no wrapper row left behind as a gap.
        return <AdBanner style={styles.adRow} />;
      }
      return (
        <View style={styles.column}>
          {item.items.map((album) => (
            // Keyed cell: manual rows don't get FlatList's keyExtractor, so
            // each mapped card needs its own key.
            <View key={`album_${album.aid}`} style={styles.cell}>
              {renderAlbum({ item: album, index: 0 })}
            </View>
          ))}
        </View>
      );
    },
    // renderAlbum closes over the current theme colors.
    [renderAlbum]
  );

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('albums.title')}
        subtitle={t('albums.browse')}
        showSearch
      />

      {loading ? (
        <View style={styles.skeletonGrid}>
          <CardSkeleton count={6} columns={2} variant="square" />
        </View>
      ) : error ? (
        <ErrorState
          title={t('common.error')}
          message={error}
          retryLabel={t('common.retry')}
          onRetry={load}
          style={styles.errorState}
        />
      ) : (
        <Animated.FlatList
          entering={FadeIn.duration(400)}
          data={gridRows}
          keyExtractor={(item) => item.key}
          renderItem={renderGridItem}
          contentContainerStyle={[styles.listContent, { paddingBottom: contentBottomPadding }]}
          showsVerticalScrollIndicator={false}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          ListHeaderComponent={<AdBanner style={styles.adRow} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={primary}
              colors={[primary]}
              progressBackgroundColor={card}
            />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            albumsQuery.isFetchingNextPage ? (
              <ActivityIndicator style={styles.footer} color={primary} />
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Disc size={48} color={muted} />
              <Text variant="body" style={[styles.emptyText, { color: muted }]}>
                {t('albums.empty')}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

function AlbumCard({ album, onPress, card, foreground, muted, border, primary, primaryFg }: {
  album: ApiAlbum;
  onPress: () => void;
  card: string;
  foreground: string;
  muted: string;
  border: string;
  primary: string;
  primaryFg: string;
}) {
  const [pressed, setPressed] = useState(false);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withTiming(pressed ? 0.97 : 1, { duration: 140 }) },
    ],
  }));

  return (
    <Animated.View
      // One subtle fade — the staggered per-index spring stack read as janky.
      entering={FadeIn.duration(250)}
      style={[styles.cardWrapper, animatedStyle]}
    >
      <TouchableOpacity
        style={[styles.card, { width: CARD_WIDTH }]}
        onPress={() => {
          triggerHaptic('impact-light');
          onPress();
        }}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        activeOpacity={0.9}
        accessibilityRole="button"
        accessibilityLabel={album.album_name}
      >
        <View style={[styles.imageContainer, { backgroundColor: card, borderColor: border }]}>
          {album.album_image ? (
            <Image
              source={{ uri: album.album_image }}
              style={styles.image}
              cachePolicy="memory-disk"
              recyclingKey={`album_${album.aid}`}
            />
          ) : (
            <LinearGradient
              colors={[primary, `${primary}CC`]}
              style={styles.image}
            >
              <Music
                size={36}
                color={withOpacity(primaryFg, 0.9)}
              />
            </LinearGradient>
          )}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.55)']}
            style={styles.imageOverlay}
          />
          <View
            style={[
              styles.playBadge,
              { backgroundColor: withOpacity(primary, 0.95), shadowColor: primary },
            ]}
          >
            <Play size={14} color={primaryFg} fill={primaryFg} />
          </View>
        </View>
        <Text variant="body" style={[styles.albumName, { color: foreground }]} numberOfLines={2}>
          {album.album_name}
        </Text>
        {album.artist_ids ? (
          <Text variant="caption" style={[styles.albumMeta, { color: muted }]}>
            Album
          </Text>
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  skeletonGrid: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
  },
  footer: { paddingVertical: 20 },
  column: {
    // FlatList's numColumns wrapper used to inject this; manual rows must set
    // it themselves or cards stack vertically and collapse.
    flexDirection: 'row',
    gap: CARD_GAP,
    marginBottom: CARD_GAP,
  },
  adRow: {
    width: '100%',
    marginVertical: 4,
  },
  cell: {
    flex: 1,
  },
  cardWrapper: {
    flex: 1,
  },
  card: {
    alignSelf: 'flex-start',
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    ...StyleSheet.absoluteFill,
  },
  playBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 6,
  },
  albumName: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  albumMeta: {
    marginTop: 2,
    fontSize: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
  },
});
