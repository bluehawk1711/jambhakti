import { useAuthStore } from '@/lib/store/useAuthStore';
import { useApiStore } from '@/lib/store/useApiStore';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '@/components/ui/toast';
import { useOffline } from '@/hooks/useOffline';

export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const isOffline = useOffline();
  const { user } = useAuthStore();
  const { favorites, isLoading, error, fetchFavorites, toggleFavorite } = useApiStore();
  const { playSong } = usePlayerStore();

  const [refreshing, setRefreshing] = useState(false);

  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      if (!cancelled) await fetchFavorites(userId);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchFavorites, userId]);

  const onRefresh = useCallback(async () => {
    if (!userId) return;
    setRefreshing(true);
    await fetchFavorites(userId);
    setRefreshing(false);
  }, [fetchFavorites, userId]);

  const handleToggleFavorite = async (song: Song) => {
    if (!userId || !song.apiId) return;
    const wasFavorite = song.isFavorite;
    try {
      await toggleFavorite(song, userId);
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
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Hero */}
      <Animated.View entering={FadeInUp.duration(500)}>
        <LinearGradient
          colors={['#FF6B0030', '#0D0D0D00']}
          style={styles.heroGradient}
        >
          <View style={styles.header}>
            <View>
              <Text style={styles.headerLabel}>Your collection</Text>
              <Text style={styles.headerTitle}>Liked Songs</Text>
            </View>
            <View style={styles.headerIcon}>
              <Ionicons name="heart" size={24} color="#FF6B00" />
            </View>
          </View>

          {/* Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{totalSongs}</Text>
              <Text style={styles.statLabel}>Songs</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{user?.name?.split(' ')[0] || 'You'}</Text>
              <Text style={styles.statLabel}>Curator</Text>
            </View>
          </View>

          {/* Actions */}
          {favorites.length > 0 && (
            <Animated.View
              entering={FadeInDown.delay(200).duration(400)}
              style={styles.actionsRow}
            >
              <TouchableOpacity style={styles.playAllButton} onPress={handlePlayAll}>
                <Ionicons name="play" size={18} color="#FFFFFF" />
                <Text style={styles.playAllText}>Play</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.shuffleButton} onPress={handleShuffle}>
                <Ionicons name="shuffle" size={18} color="#FF6B00" />
                <Text style={styles.shuffleText}>Shuffle</Text>
              </TouchableOpacity>
            </Animated.View>
          )}
        </LinearGradient>
      </Animated.View>

      {/* Content */}
      {isLoading && favorites.length === 0 ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#FF6B00" />
          <Text style={styles.loadingText}>Loading favorites...</Text>
        </View>
      ) : error ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color="#555" />
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : favorites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="heart-outline" size={56} color="#FF6B00" />
          </View>
          <Text style={styles.emptyTitle}>
            {isOffline ? "You're offline" : 'No favorites yet'}
          </Text>
          <Text style={styles.emptyText}>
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
              tintColor="#FF6B00"
              colors={['#FF6B00']}
              progressBackgroundColor="#1A1A1A"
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
          <Animated.Image source={{ uri: song.coverArt }} style={styles.cover} />
        ) : (
          <LinearGradient colors={['#FF6B00', '#FF8C33']} style={styles.cover}>
            <Ionicons name="musical-notes" size={22} color="#FFFFFF" />
          </LinearGradient>
        )}

        {/* Info */}
        <View style={styles.songInfo}>
          <Text style={styles.songTitle} numberOfLines={1}>
            {song.title}
          </Text>
          <Text style={styles.songArtist} numberOfLines={1}>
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
              color={song.isFavorite ? '#FF6B00' : '#A0A0A0'}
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
    backgroundColor: '#0D0D0D',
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
    color: '#A0A0A0',
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#2A2A2A',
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
    color: '#FF6B00',
  },
  statLabel: {
    fontSize: 12,
    color: '#A0A0A0',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#2A2A2A',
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
    backgroundColor: '#FF6B00',
    shadowColor: '#FF6B00',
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
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#FF6B0040',
  },
  shuffleText: {
    color: '#FF6B00',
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
    color: '#A0A0A0',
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
    color: '#FFFFFF',
  },
  songArtist: {
    fontSize: 13,
    color: '#A0A0A0',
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
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#FF6B0040',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#A0A0A0',
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#FF6B00',
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
