import { useAuthStore } from '@/lib/store/useAuthStore';
import { useFavoritesInfinite, useToggleFavorite } from '@/lib/api/queries';
import { flattenPages } from '@/lib/api/pagination';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, useAnimatedScrollHandler } from 'react-native-reanimated';
import { Image as ExpoImage } from 'expo-image';
import { Heart, Music, Play, Shuffle } from 'lucide-react-native';
import { useToast } from '@/components/ui/toast';
import { useOffline } from '@/hooks/useOffline';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/ui/text';
import { EmptyState, ErrorState } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';

export default function FavoritesScreen() {
  const toast = useToast();
  const isOffline = useOffline();
  const { user } = useAuthStore();
  const playSong = usePlayerStore((s) => s.playSong);
  const { t } = useTranslation();

  const background = useColor('background');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const border = useColor('border');

  const [refreshing, setRefreshing] = useState(false);
  const { onScrollWorklet } = useTabBarScrollSync();
  const scrollHandler = useAnimatedScrollHandler((event) => {
    onScrollWorklet(event);
  });

  const userId = user?.id;

  // Cached + staleTime-managed by React Query; paginated 10 at a time.
  // Deduped defensively: a song listed on two cached pages (or an
  // optimistic add racing a refetch) must not produce duplicate FlatList keys.
  const favoritesQuery = useFavoritesInfinite(userId);
  const favorites = useMemo(() => {
    const rows = flattenPages(favoritesQuery.data);
    const seen = new Set<string>();
    return rows.filter((song) => {
      const key = song.apiId ?? song.id ?? song.uri;
      if (key == null || key === '') return true;
      const k = String(key);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [favoritesQuery.data]);
  const isLoading = favoritesQuery.isLoading;
  const error = favoritesQuery.error?.message ?? null;
  const toggleFavoriteMutation = useToggleFavorite();

  const loadMore = useCallback(() => {
    if (favoritesQuery.hasNextPage && !favoritesQuery.isFetchingNextPage) {
      void favoritesQuery.fetchNextPage();
    }
  }, [favoritesQuery]);

  const onRefresh = useCallback(async () => {
    if (!userId) return;
    setRefreshing(true);
    await favoritesQuery.refetch();
    setRefreshing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoritesQuery.refetch, userId]);

  // Latest data for the stable play callback — keeps row identities stable so
  // memoized rows don't all re-render when the list changes.
  const favoritesRef = useRef(favorites);
  useEffect(() => {
    favoritesRef.current = favorites;
  }, [favorites]);

  const handlePlaySong = useCallback(
    (song: Song) => {
      playSong(song, favoritesRef.current);
    },
    [playSong]
  );

  // Optimistic: cache flips instantly, rolls back on failure.
  const handleToggleFavorite = useCallback(
    async (song: Song) => {
      if (!userId || !song.apiId) return;
      const wasFavorite = song.isFavorite;
      triggerHaptic(wasFavorite ? 'toggle-off' : 'toggle-on');
      try {
        await toggleFavoriteMutation.mutateAsync(song);
        toast.info(
          wasFavorite ? 'Removed' : 'Added',
          wasFavorite
            ? `"${song.title}" removed from favorites`
            : `"${song.title}" added to favorites`
        );
      } catch {
        toast.error('Error', 'Could not update favorite. Try again.');
      }
    },
    [userId, toggleFavoriteMutation, toast]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: Song; index: number }) => (
      <FavoriteItem
        song={item}
        index={index}
        onPress={handlePlaySong}
        onToggleFavorite={handleToggleFavorite}
      />
    ),
    [handlePlaySong, handleToggleFavorite]
  );

  const handlePlayAll = useCallback(() => {
    if (favorites.length > 0) {
      playSong(favorites[0], favorites);
    }
  }, [favorites, playSong]);

  const handleShuffle = useCallback(() => {
    if (favorites.length > 1) {
      const randomIndex = Math.floor(Math.random() * favorites.length);
      playSong(favorites[randomIndex], favorites);
    } else {
      handlePlayAll();
    }
  }, [favorites, playSong, handlePlayAll]);

  const totalSongs = favorites.length;

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('favorites.title')}
        subtitle={t('favorites.subtitle')}
        showBack
        showSearch
      />
      {/* Hero — count + actions only. The old stats row (name/"Curator")
          repeated the header and cluttered the screen. */}
      <Animated.View entering={FadeInUp.duration(500)} style={styles.hero}>
          <View style={styles.header}>
            <View>
              <Text variant="body" style={[styles.headerTitle, { color: primary }]}>
                {totalSongs}
              </Text>
              <Text variant="caption" style={[styles.headerLabel, { color: muted }]}>
                {t('favorites.subtitle')}
              </Text>
            </View>
            <View style={[styles.headerIcon, { backgroundColor: card, borderColor: border }]}>
              <Heart size={24} color={primary} fill={primary} />
            </View>
          </View>

          {/* Actions */}
          {favorites.length > 0 && (
            <Animated.View
              entering={FadeInDown.delay(200).duration(400)}
              style={styles.actionsRow}
            >
              <TouchableOpacity
                style={[styles.playAllButton, { backgroundColor: primary }]}
                onPress={handlePlayAll}
                accessibilityRole="button"
                accessibilityLabel={t('common.playAll')}
              >
                <Play size={18} color={primaryForeground} fill={primaryForeground} />
                <Text variant="body" style={[styles.playAllText, { color: primaryForeground }]}>
                  {t('common.playAll')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.shuffleButton, { backgroundColor: card, borderColor: `${primary}40` }]}
                onPress={handleShuffle}
                accessibilityRole="button"
                accessibilityLabel={t('common.shuffle')}
              >
                <Shuffle size={18} color={primary} />
                <Text variant="body" style={[styles.shuffleText, { color: primary }]}>
                  {t('common.shuffle')}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          )}
      </Animated.View>

      {/* Content */}
      {isLoading && favorites.length === 0 ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text variant="caption" style={{ color: muted }}>
            {t('common.loading')}
          </Text>
        </View>
      ) : error ? (
        <ErrorState
          title={isOffline ? t('favorites.offline') : t('common.error')}
          message={isOffline ? t('favorites.offlineSub') : error}
          onRetry={onRefresh}
          retryLabel={t('common.retry')}
          style={styles.stateFill}
        />
      ) : favorites.length === 0 ? (
        <EmptyState
          icon={<Heart size={32} color={primary} />}
          title={isOffline ? t('favorites.offline') : t('favorites.empty')}
          subtitle={isOffline ? t('favorites.offlineSub') : t('favorites.emptySub')}
          style={styles.stateFill}
        />
      ) : (
        <Animated.FlatList
          entering={FadeIn.duration(400)}
          data={favorites}
          keyExtractor={(item, index) =>
            item.apiId != null
              ? `fav_${item.apiId}`
              : item.id || item.uri || `fav_${index}`
          }
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          initialNumToRender={8}
          maxToRenderPerBatch={10}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          ListFooterComponent={
            favoritesQuery.isFetchingNextPage ? (
              <ActivityIndicator style={styles.footer} color={primary} />
            ) : null
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={primary}
              colors={[primary]}
              progressBackgroundColor={card}
            />
          }
        />
      )}
    </View>
  );
}

// Memoized so a like-tap only re-renders the row whose song changed instead
// of the whole (multi-thousand-pixel) list.
const FavoriteItem = React.memo(function FavoriteItem({
  song,
  index,
  onPress,
  onToggleFavorite,
}: {
  song: Song;
  index: number;
  onPress: (song: Song) => void;
  onToggleFavorite: (song: Song) => void;
}) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const { t } = useTranslation();

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 8) * 50).duration(300)}
    >
      <TouchableOpacity
        style={styles.songItem}
        onPress={() => onPress(song)}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        {/* Cover */}
        {song.coverArt ? (
          <ExpoImage
            source={{ uri: song.coverArt }}
            style={styles.cover}
            cachePolicy="memory-disk"
            recyclingKey={`fav_${song.id ?? song.uri}`}
          />
        ) : (
          <View style={[styles.cover, { backgroundColor: `${primary}1A` }]}>
            <Music size={22} color={primary} />
          </View>
        )}

        {/* Info */}
        <View style={styles.songInfo}>
          <Text variant="body" style={[styles.songTitle, { color: foreground }]} numberOfLines={1}>
            {song.title}
          </Text>
          <Text variant="caption" style={[styles.songArtist, { color: muted }]} numberOfLines={1}>
            {song.artist}
          </Text>
        </View>

        {/* Heart toggle */}
        <TouchableOpacity
          onPress={() => {
            onToggleFavorite(song);
          }}
          style={styles.heartButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={
            song.isFavorite
              ? t('contextMenu.removeFromFavorites')
              : t('contextMenu.addToFavorites')
          }
          accessibilityState={{ selected: song.isFavorite }}
        >
          <Heart
            size={22}
            color={song.isFavorite ? primary : muted}
            fill={song.isFavorite ? primary : 'none'}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  hero: {
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: 'bold',
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  playAllButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  playAllText: {
    fontSize: 15,
    fontWeight: '700',
  },
  shuffleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
  },
  shuffleText: {
    fontSize: 15,
    fontWeight: '700',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  stateFill: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 80,
  },
  listContent: {
    paddingBottom: 120,
  },
  footer: { paddingVertical: 20 },
  songItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 14,
  },
  cover: {
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  songInfo: {
    flex: 1,
    gap: 3,
  },
  songTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  songArtist: {
    fontSize: 13,
  },
  heartButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
