import { useAuthStore } from '@/lib/store/useAuthStore';
import { useApiStore } from '@/lib/store/useApiStore';
import { HomeHeader } from '@/components/HomeHeader';
import { CategoryTabs } from '@/components/CategoryTabs';
import { FeaturedCard } from '@/components/FeaturedCard';
import { PlaylistCard } from '@/components/PlaylistCard';
import { MusicList } from '@/components/MusicList';
import { CustomTabBar } from '@/components/CustomTabBar';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

const FALLBACK_CATEGORIES = ['All', 'Trending'];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const {
    homeBanners,
    latestAlbums,
    allSongs,
    categories,
    isLoading,
    error,
    fetchHome,
    fetchCategories,
    fetchCategorySongs,
    clearError,
  } = useApiStore();

  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(0);

  // Initial load
  useEffect(() => {
    fetchHome(user?.id);
    fetchCategories();
  }, [fetchHome, fetchCategories, user?.id]);

  // Category tabs: "All" + real backend categories
  const categoryNames = useMemo(
    () => ['All', ...categories.map((c) => c.category_name)],
    [categories]
  );

  const handleCategorySelect = useCallback(
    (index: number) => {
      setSelectedCategory(index);
      if (index === 0) {
        // "All" -> refresh home trending
        fetchHome(user?.id);
      } else {
        const category = categories[index - 1];
        if (category) {
          fetchCategorySongs(category.cid, user?.id);
        }
      }
    },
    [categories, fetchCategorySongs, fetchHome, user?.id]
  );

  // Pull to refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    clearError();
    await Promise.all([fetchHome(user?.id), fetchCategories()]);
    setRefreshing(false);
  }, [fetchHome, fetchCategories, clearError, user?.id]);

  // Featured song: first song of first banner, else first trending song
  const featuredSong = useMemo<Song | undefined>(() => {
    const bannerWithSongs = homeBanners.find((b) => b.songs.length > 0);
    return bannerWithSongs?.songs[0] ?? allSongs[0];
  }, [homeBanners, allSongs]);

  const playlistCards = useMemo(() => {
    // Use banner songs as playlist-like cards, fallback to trending songs
    const fromBanners = homeBanners
      .filter((b) => b.songs.length > 0)
      .map((b) => ({
        id: `banner_${b.bid}`,
        title: b.title,
        artist: b.subtitle || 'Jambhakti',
        songCount: b.songs.length,
        imageUrl: b.image,
        songs: b.songs,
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
  }, [homeBanners, allSongs]);

  const displaySongs = allSongs.slice(0, 8);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Background Gradient Effect */}
      <View style={styles.backgroundEffect} />

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || isLoading}
            onRefresh={onRefresh}
            tintColor="#FF6B00"
            colors={['#FF6B00']}
            progressBackgroundColor="#1A1A1A"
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
            <Ionicons name="cloud-offline-outline" size={16} color="#FF6B6B" />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => onRefresh()}>
              <Text style={styles.errorRetry}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Category Tabs */}
        <CategoryTabs
          categories={
            categories.length > 0 ? categoryNames : FALLBACK_CATEGORIES
          }
          selectedIndex={selectedCategory}
          onSelect={handleCategorySelect}
        />

        {/* Inspired for you Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Inspired for you</Text>
          {featuredSong ? (
            <FeaturedCard
              title={featuredSong.title}
              subtitle={`Listen to ${featuredSong.artist} and more devotional hits`}
              imageUrl={featuredSong.coverArt}
              song={featuredSong}
            />
          ) : isLoading ? (
            <View style={[styles.featuredSkeleton, styles.skeletonCard]}>
              <ActivityIndicator color="#FF6B00" />
            </View>
          ) : (
            <View style={[styles.featuredSkeleton, styles.skeletonCard]}>
              <Text style={styles.emptyText}>No songs yet</Text>
            </View>
          )}
        </View>

        {/* Top playlists today Section (banners from API) */}
        {playlistCards.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Top playlists today</Text>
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
              <Text style={styles.sectionTitle}>Latest albums</Text>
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
            <Text style={styles.sectionTitle}>Trending now</Text>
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
                <Ionicons name="musical-notes-outline" size={40} color="#555" />
                <Text style={styles.emptyText}>No trending songs yet</Text>
              </View>
            )
          )}
        </View>

        {/* Quick Access Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick access</Text>
          <View style={styles.quickAccessGrid}>
            <TouchableOpacity style={styles.quickAccessItem}>
              <View style={[styles.quickAccessIcon, { backgroundColor: '#FF6B0020' }]}>
                <Ionicons name="heart" size={24} color="#FF6B00" />
              </View>
              <Text style={styles.quickAccessText}>Liked Songs</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAccessItem}>
              <View style={[styles.quickAccessIcon, { backgroundColor: '#30D15820' }]}>
                <Ionicons name="download" size={24} color="#30D158" />
              </View>
              <Text style={styles.quickAccessText}>Downloads</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAccessItem}>
              <View style={[styles.quickAccessIcon, { backgroundColor: '#007AFF20' }]}>
                <Ionicons name="time" size={24} color="#007AFF" />
              </View>
              <Text style={styles.quickAccessText}>Recent</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAccessItem}>
              <View style={[styles.quickAccessIcon, { backgroundColor: '#AF52DE20' }]}>
                <Ionicons name="mic" size={24} color="#AF52DE" />
              </View>
              <Text style={styles.quickAccessText}>Artists</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Spacer for Tab Bar */}
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Custom Tab Bar */}
      <CustomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  backgroundEffect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
    backgroundColor: '#1A1A1A',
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
    color: '#FF6B6B',
  },
  errorRetry: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FF6B00',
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
    color: '#FFFFFF',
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
  skeletonCard: {
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  emptySection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    color: '#A0A0A0',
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
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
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
    color: '#FFFFFF',
  },
});
