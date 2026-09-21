import { useAuthStore } from '@/lib/store/useAuthStore';
import { useFavorites, useToggleFavorite } from '@/lib/api/queries';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '@/components/ui/toast';
import { useOffline } from '@/hooks/useOffline';
import { useColor } from '@/hooks/useColor';

export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const isOffline = useOffline();
  const { user } = useAuthStore();
  const { playSong } = usePlayerStore();

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');

  const [refreshing, setRefreshing] = useState(false);

  const userId = user?.id;

  // Cached + staleTime-managed by React Query.
  const favoritesQuery = useFavorites(userId);
  const favorites = favoritesQuery.data ?? [];
  const isLoading = favoritesQuery.isLoading;
  const error = favoritesQuery.error?.message ?? null;
  const toggleFavoriteMutation = useToggleFavorite();

  const onRefresh = useCallback(async () => {
    if (!userId) return;
    setRefreshing(true);
    await favoritesQuery.refetch();
    setRefreshing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoritesQuery.refetch, userId]);

  // Optimistic: cache flips instantly, rolls back on failure.
  const handleToggleFavorite = async (song: Song) => {
    if (!userId || !song.apiId) return;
    const wasFavorite = song.isFavorite;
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
  };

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
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      {/* Hero */}
      <Animated.View entering={FadeInUp.duration(500)}>
        <LinearGradient
          colors={[`${primary}30`, `${background}00`]}
          style={styles.heroGradient}
        >
          <View style={styles.header}>
            <View>
              <Text style={[styles.headerLabel, { color: muted }]}>Your collection</Text>
              <Text style={[styles.headerTitle, { color: foreground }]}>Liked Songs</Text>
            </View>
            <View style={[styles.headerIcon, { backgroundColor: card, borderColor: border }]}>
              <Ionicons name="heart" size={24} color={primary} />
            </View>
          </View>

          {/* Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: primary }]}>{totalSongs}</Text>
              <Text style={[styles.statLabel, { color: muted }]}>Songs</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: primary }]}>{user?.name?.split(' ')[0] || 'You'}</Text>
              <Text style={[styles.statLabel, { color: muted }]}>Curator</Text>
            </View>
          </View>

          {/* Actions */}
          {favorites.length > 0 && (
            <Animated.View
              entering={FadeInDown.delay(200).duration(400)}
              style={styles.actionsRow}
            >
              <TouchableOpacity style={[styles.playAllButton, { backgroundColor: primary }]} onPress={handlePlayAll}>
                <Ionicons name="play" size={18} color="#FFFFFF" />
                <Text style={styles.playAllText}>Play</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.shuffleButton, { backgroundColor: card, borderColor: `${primary}40` }]} onPress={handleShuffle}>
                <Ionicons name="shuffle" size={18} color={primary} />
                <Text style={[styles.shuffleText, { color: primary }]}>Shuffle</Text>
              </TouchableOpacity>
            </Animated.View>
          )}
        </LinearGradient>
      </Animated.View>

      {/* Content */}
      {isLoading && favorites.length === 0 ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: muted }]}>Loading favorites...</Text>
        </View>
      ) : error ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={muted} />
          <Text style={[styles.emptyText, { color: muted }]}>{error}</Text>
          <TouchableOpacity style={[styles.retryButton, { backgroundColor: primary }]} onPress={onRefresh}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : favorites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconWrap, { backgroundColor: card, borderColor: `${primary}40` }]}>
            <Ionicons name="heart-outline" size={56} color={primary} />
          </View>
          <Text style={[styles.emptyTitle, { color: foreground }]}>
            {isOffline ? "You're offline" : 'No favorites yet'}
          </Text>
          <Text style={[styles.emptyText, { color: muted }]}>
            {isOffline
              ? 'Favorites will load when you reconnect.'
              : 'Tap the heart on any song to add it here.'}
          </Text>
        </View>
      ) : (
        <Animated.FlatList
          entering={FadeIn.duration(400)}
          data={favorites}
          keyExtractor={(item) => item.id || item.uri}
          renderItem={({ item, index }) => (
            <FavoriteItem
              song={item}
              index={index}
              onPress={() => playSong(item, favorites)}
              onToggleFavorite={() => handleToggleFavorite(item)}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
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

function FavoriteItem({
  song,
  index,
  onPress,
  onToggleFavorite,
}: {
  song: Song;
  index: number;
  onPress: () => void;
  onToggleFavorite: () => void;
}) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');

  const [pressed, setPressed] = useState(false);
  const [liked, setLiked] = useState(false);

  const itemStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withSpring(pressed ? 0.98 : 1, { damping: 15, stiffness: 400 }) },
    ],
  }));

  const heartStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withSpring(liked ? 1.4 : 1, { damping: 8, stiffness: 300 }) },
    ],
  }));

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 50).duration(350).springify().damping(15)}
      style={itemStyle}
    >
      <TouchableOpacity
        style={styles.songItem}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        activeOpacity={0.85}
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
          <LinearGradient colors={[primary, `${primary}CC`]} style={styles.cover}>
            <Ionicons name="musical-notes" size={22} color="#FFFFFF" />
          </LinearGradient>
        )}

        {/* Info */}
        <View style={styles.songInfo}>
          <Text style={[styles.songTitle, { color: foreground }]} numberOfLines={1}>
            {song.title}
          </Text>
          <Text style={[styles.songArtist, { color: muted }]} numberOfLines={1}>
            {song.artist}
          </Text>
        </View>

        {/* Heart toggle */}
        <TouchableOpacity
          onPress={() => {
            setLiked(true);
            setTimeout(() => setLiked(false), 250);
            onToggleFavorite();
          }}
          style={styles.heartButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Animated.View style={heartStyle}>
            <Ionicons
              name={song.isFavorite ? 'heart' : 'heart-outline'}
              size={22}
              color={song.isFavorite ? primary : muted}
            />
          </Animated.View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  heroGradient: {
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
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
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
    color: '#FFFFFF',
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
  loadingText: {
    fontSize: 14,
  },
  listContent: {
    paddingBottom: 120,
  },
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
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
    paddingBottom: 80,
  },
  emptyIconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
