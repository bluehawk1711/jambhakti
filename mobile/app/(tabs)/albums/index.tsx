import type { ApiAlbum } from '@/types/api';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { useAlbums } from '@/lib/api/queries';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/queryKeys';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');
const CARD_GAP = 16;
const CARD_WIDTH = (width - 40 - CARD_GAP) / 2;

export default function AlbumsScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');

  // Cached; staleTime 15 min so revisiting the tab is instant.
  const albumsQuery = useAlbums(1);
  const albums = albumsQuery.data ?? [];
  const loading = albumsQuery.isLoading;
  const error = albumsQuery.error?.message ?? null;

  const load = useCallback(async () => {
    await queryClient.refetchQueries({ queryKey: queryKeys.albums(1) });
  }, [queryClient]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const renderAlbum = ({ item, index }: { item: ApiAlbum; index: number }) => (
    <AlbumCard
      album={item}
      index={index}
      card={card}
      foreground={foreground}
      muted={muted}
      border={border}
      primary={primary}
      onPress={() =>
        router.push({
          pathname: '/album/[id]',
          params: { id: String(item.aid), name: item.album_name, image: item.album_image },
        })
      }
    />
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerLabel, { color: muted }]}>Browse</Text>
          <Text style={[styles.headerTitle, { color: foreground }]}>Albums</Text>
        </View>
        <View style={[styles.headerIcon, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="disc-outline" size={24} color={primary} />
        </View>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: muted }]}>Loading albums...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={muted} />
          <Text style={[styles.errorText, { color: muted }]}>{error}</Text>
          <TouchableOpacity style={[styles.retryButton, { backgroundColor: primary }]} onPress={load}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Animated.FlatList
          entering={FadeIn.duration(400)}
          data={albums}
          keyExtractor={(item) => `album_${item.aid}`}
          renderItem={renderAlbum}
          numColumns={2}
          columnWrapperStyle={styles.column}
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
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="disc-outline" size={48} color={muted} />
              <Text style={[styles.emptyText, { color: muted }]}>No albums found</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

function AlbumCard({ album, index, onPress, card, foreground, muted, border, primary }: {
  album: ApiAlbum;
  index: number;
  onPress: () => void;
  card: string;
  foreground: string;
  muted: string;
  border: string;
  primary: string;
}) {
  const [pressed, setPressed] = useState(false);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withSpring(pressed ? 0.96 : 1, { damping: 15, stiffness: 400 }) },
    ],
  }));

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).duration(400).springify().damping(14)}
      style={[styles.cardWrapper, animatedStyle]}
    >
      <TouchableOpacity
        style={[styles.card, { width: CARD_WIDTH }]}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        activeOpacity={0.9}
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
              <Ionicons name="musical-notes" size={36} color="rgba(255,255,255,0.9)" />
            </LinearGradient>
          )}
          {/* Shine overlay */}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.55)']}
            style={styles.imageOverlay}
          />
          <View style={[styles.playBadge, { shadowColor: primary }]}>
            <Ionicons name="play" size={14} color="#FFFFFF" />
          </View>
        </View>
        <Text style={[styles.albumName, { color: foreground }]} numberOfLines={2}>
          {album.album_name}
        </Text>
        {album.artist_ids ? (
          <Text style={[styles.albumMeta, { color: muted }]}>Album</Text>
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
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
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  column: {
    gap: CARD_GAP,
    marginBottom: CARD_GAP,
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
    backgroundColor: 'rgba(255, 107, 0, 0.95)',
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
