import { useAuthStore } from '@/lib/store/useAuthStore';
import { useHome, useCategories, useBannerSongsBatch, useCategorySongs, type HomeData } from '@/lib/api/queries';
import { HomeHeader } from '@/components/HomeHeader';
import { CategoryTabs } from '@/components/CategoryTabs';
import { FeaturedCard } from '@/components/FeaturedCard';
import { PlaylistCard } from '@/components/PlaylistCard';
import { MusicList } from '@/components/MusicList';
import { Song } from '@/types/song';
import type { ApiAlbum, ApiCategory } from '@/types/api';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useMemo, useState } from 'react';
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
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/queryKeys';

const FALLBACK_CATEGORIES = ['All', 'Trending'];

// Stable identities for empty query results. Inline `?? []` created a new
// array on every render, which invalidated every useMemo below (and churned
// the FlatLists consuming them).
const EMPTY_BANNERS: HomeData['banners'] = [];
const EMPTY_TRENDING: Song[] = [];
const EMPTY_ALBUMS: ApiAlbum[] = [];
const EMPTY_CATEGORIES: ApiCategory[] = [];
const EMPTY_BANNER_SONGS: Record<number, Song[]> = {};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const homeQuery = useHome();
  const categoriesQuery = useCategories();

  // "All" tab shows trending; a real category shows its songs (cached, deduped).
  const [selectedCategory, setSelectedCategory] = useState(0);
  const selectedCat = categoriesQuery.data?.[selectedCategory - 1];
  const categorySongsQuery = useCategorySongs(selectedCategory > 0 ? selectedCat?.cid ?? null : null);

  // Banner songs for banners without embedded lists — ONE parallel batch query.
  const emptyBannerIds = useMemo(
    () => (homeQuery.data?.banners ?? []).filter((b) => b.songs.length === 0).map((b) => b.bid),
    [homeQuery.data?.banners]
  );
  const bannerSongsQuery = useBannerSongsBatch(emptyBannerIds);

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const destructive = useColor('destructive');
  const green = useColor('green');
  const blue = useColor('blue');
  const purple = useColor('purple');

  const isLoading = homeQuery.isLoading;
  const error = homeQuery.error?.message ?? null;

  // Pull to refresh: refetch the exact queries on screen.
  const onRefresh = useCallback(async () => {
    await Promise.all([
      queryClient.refetchQueries({ queryKey: queryKeys.home(user?.id) }),
      queryClient.refetchQueries({ queryKey: queryKeys.categories() }),
      queryClient.refetchQueries({ queryKey: ['bannerSongsBatch'] }),
    ]);
  }, [queryClient, user?.id]);

  const homeBanners = homeQuery.data?.banners ?? EMPTY_BANNERS;
  const latestAlbums = homeQuery.data?.albums ?? EMPTY_ALBUMS;
  const allSongs = homeQuery.data?.trending ?? EMPTY_TRENDING;
  const categories = categoriesQuery.data ?? EMPTY_CATEGORIES;
  const bannerSongs = bannerSongsQuery.data ?? EMPTY_BANNER_SONGS;

  // Category tabs: "All" + real backend categories
  const categoryNames = useMemo(
    () => ['All', ...categories.map((c) => c.category_name)],
    [categories]
  );

  const handleCategorySelect = (index: number) => {
    setSelectedCategory(index);
  };

  // Featured song: first song of first banner, else first trending song
  const featuredSong = useMemo<Song | undefined>(() => {
    const bannerWithSongs = homeBanners.find((b) => b.songs.length > 0);
    if (bannerWithSongs?.songs[0]) return bannerWithSongs.songs[0];
    const bannerWithFetched = homeBanners.find((b) => bannerSongs[b.bid]?.length > 0);
    if (bannerWithFetched) return bannerSongs[bannerWithFetched.bid][0];
    return allSongs[0];
  }, [homeBanners, bannerSongs, allSongs]);

  const playlistCards = useMemo(() => {
    const fromBanners = homeBanners
      .filter((b) => b.songs.length > 0 || bannerSongs[b.bid]?.length > 0)
      .map((b) => ({
        id: `banner_${b.bid}`,
        title: b.title,
        artist: b.subtitle || 'Jambhakti',
        songCount: (b.songs.length > 0 ? b.songs : bannerSongs[b.bid] || []).length,
        imageUrl: b.image,
        songs: b.songs.length > 0 ? b.songs : bannerSongs[b.bid] || [],
      }));
    if (fromBanners.length > 0) return fromBanners;

    return allSongs.slice(0, 6).map((song) => ({
      id: song.id ?? '',
      title: song.title,
      artist: song.artist,
      songCount: 1,
      imageUrl: song.coverArt,
      songs: [song],
    }));
  }, [homeBanners, bannerSongs, allSongs]);

  const displaySongs =
    selectedCategory === 0 ? allSongs.slice(0, 8) : categorySongsQuery.data ?? [];

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      {/* Background Gradient Effect */}
      <View style={[styles.backgroundEffect, { backgroundColor: card }]} />

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={(homeQuery.isFetching && !!homeQuery.data) || categoriesQuery.isFetching}
            onRefresh={onRefresh}
            tintColor={primary}
            colors={[primary]}
            progressBackgroundColor={card}
          />
        }
      >
        {/* Header */}
        <HomeHeader
          userName={user?.name || 'Guest'}
          avatarUrl={
            user?.name
              ? `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=FF6B00&color=fff`
              : undefined
          }
        />

        {/* Error banner */}
        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="cloud-offline-outline" size={16} color={destructive} />
            <Text style={[styles.errorText, { color: destructive }]}>{error}</Text>
            <TouchableOpacity onPress={() => onRefresh()}>
              <Text style={[styles.errorRetry, { color: primary }]}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Category Tabs */}
        <CategoryTabs
          categories={categories.length > 0 ? categoryNames : FALLBACK_CATEGORIES}
          selectedIndex={selectedCategory}
          onSelect={handleCategorySelect}
        />

        {/* Inspired for you Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: foreground }]}>Inspired for you</Text>
          {featuredSong ? (
            <FeaturedCard
              title={featuredSong.title}
              subtitle={`Listen to ${featuredSong.artist} and more devotional hits`}
              imageUrl={featuredSong.coverArt}
              song={featuredSong}
            />
          ) : isLoading ? (
            <View style={[styles.featuredSkeleton, { backgroundColor: card, borderWidth: 1, borderColor: border }]}>
              <ActivityIndicator color={primary} />
            </View>
          ) : (
            <View style={[styles.featuredSkeleton, { backgroundColor: card, borderWidth: 1, borderColor: border }]}>
              <Text style={[styles.emptyText, { color: muted }]}>No songs yet</Text>
            </View>
          )}
        </View>

        {/* Top playlists today Section (banners from API) */}
        {playlistCards.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: foreground }]}>Top playlists today</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.playlistsContainer}
            >
              {playlistCards.map((card) => (
                <PlaylistCard
                  key={card.id}
                  title={card.title}
                  artist={card.artist}
                  songCount={card.songCount}
                  imageUrl={card.imageUrl}
                  songs={card.songs}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Latest Albums Section */}
        {latestAlbums.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: foreground }]}>Latest albums</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.playlistsContainer}
            >
              {latestAlbums.map((album) => (
                <PlaylistCard
                  key={`album_${album.aid}`}
                  title={album.album_name}
                  artist="Album"
                  songCount={0}
                  imageUrl={album.album_image}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Trending Songs Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: foreground }]}>
              {selectedCategory === 0 ? 'Trending now' : selectedCat?.category_name ?? 'Songs'}
            </Text>
          </View>
          {displaySongs.length > 0 ? (
            <MusicList
              songs={displaySongs}
              showIndex={true}
              showDuration={false}
              showArtist={true}
            />
          ) : (
            !isLoading && (
              <View style={styles.emptySection}>
                <Ionicons name="musical-notes-outline" size={40} color={muted} />
                <Text style={[styles.emptyText, { color: muted }]}>
                  {selectedCategory === 0 ? 'No trending songs yet' : 'No songs in this category'}
                </Text>
              </View>
            )
          )}
        </View>

        {/* Quick Access Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: foreground }]}>Quick access</Text>
          <View style={styles.quickAccessGrid}>
            <TouchableOpacity
              style={[styles.quickAccessItem, { backgroundColor: card, borderColor: border }]}
              onPress={() => router.push('/favorites')}
              accessibilityRole="button"
              accessibilityLabel="Liked Songs"
            >
              <View style={[styles.quickAccessIcon, { backgroundColor: `${primary}20` }]}>
                <Ionicons name="heart" size={24} color={primary} />
              </View>
              <Text style={[styles.quickAccessText, { color: foreground }]}>Liked Songs</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickAccessItem, { backgroundColor: card, borderColor: border }]}
              onPress={() => router.push('/(tabs)/(home)/recent')}
            >
              <View style={[styles.quickAccessIcon, { backgroundColor: `${blue}20` }]}>
                <Ionicons name="time" size={24} color={blue} />
              </View>
              <Text style={[styles.quickAccessText, { color: foreground }]}>Recent</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickAccessItem, { backgroundColor: card, borderColor: border }]}
              onPress={() => router.push('/(tabs)/(home)/artists')}
            >
              <View style={[styles.quickAccessIcon, { backgroundColor: `${purple}20` }]}>
                <Ionicons name="mic" size={24} color={purple} />
              </View>
              <Text style={[styles.quickAccessText, { color: foreground }]}>Artists</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickAccessItem, { backgroundColor: card, borderColor: border }]}
              onPress={() => router.push('/(tabs)/(home)/playlists')}
            >
              <View style={[styles.quickAccessIcon, { backgroundColor: `${green}20` }]}>
                <Ionicons name="list" size={24} color={green} />
              </View>
              <Text style={[styles.quickAccessText, { color: foreground }]}>Playlists</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Spacer for Tab Bar */}
        <View style={{ height: 120 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundEffect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 107, 107, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
  },
  errorText: {
    flex: 1,
    fontSize: 12,
  },
  errorRetry: {
    fontSize: 12,
    fontWeight: '700',
  },
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  playlistsContainer: {
    paddingHorizontal: 20,
    gap: 16,
  },
  featuredSkeleton: {
    marginHorizontal: 20,
    height: 200,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
  },
  quickAccessGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 16,
  },
  quickAccessItem: {
    width: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
  },
  quickAccessIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAccessText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
