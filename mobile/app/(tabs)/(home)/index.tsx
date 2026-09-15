import { useAuthStore } from '@/lib/store/useAuthStore';
import { useApiStore } from '@/lib/store/useApiStore';
import { HomeHeader } from '@/components/HomeHeader';
import { CategoryTabs } from '@/components/CategoryTabs';
import { FeaturedCard } from '@/components/FeaturedCard';
import { PlaylistCard } from '@/components/PlaylistCard';
import { MusicList } from '@/components/MusicList';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { api } from '@/lib/api/apiMethods';
import { adaptApiSongs } from '@/lib/api/apiAdapter';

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

  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(0);
  const [bannerSongs, setBannerSongs] = useState<Record<number, Song[]>>({});

  // Initial load
  useEffect(() => {
    fetchHome(user?.id);
    fetchCategories();
  }, [fetchHome, fetchCategories, user?.id]);

  // Fetch songs for banners that don't have embedded songs
  useEffect(() => {
    const emptyBanners = homeBanners.filter((b) => b.songs.length === 0);
    if (emptyBanners.length === 0) return;

    let cancelled = false;
    (async () => {
      const results: Record<number, Song[]> = {};
      for (const banner of emptyBanners) {
        try {
          const apiSongs = await api.getBannerSongs(banner.bid, 1, user?.id);
          if (apiSongs.length > 0) {
            results[banner.bid] = adaptApiSongs(apiSongs);
          }
        } catch {
          // Skip failed banners
        }
      }
      if (!cancelled && Object.keys(results).length > 0) {
        setBannerSongs((prev) => ({ ...prev, ...results }));
      }
    })();
    return () => { cancelled = true; };
  }, [homeBanners, user?.id]);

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
  }, [homeBanners, allSongs]);

  const displaySongs = allSongs.slice(0, 8);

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
            refreshing={refreshing || isLoading}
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
          categories={
            categories.length > 0 ? categoryNames : FALLBACK_CATEGORIES
          }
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
            <Text style={[styles.sectionTitle, { color: foreground }]}>Trending now</Text>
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
                <Text style={[styles.emptyText, { color: muted }]}>No trending songs yet</Text>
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
            >
              <View style={[styles.quickAccessIcon, { backgroundColor: `${primary}20` }]}>
                <Ionicons name="heart" size={24} color={primary} />
              </View>
              <Text style={[styles.quickAccessText, { color: foreground }]}>Liked Songs</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickAccessItem, { backgroundColor: card, borderColor: border }]}
              onPress={() => Alert.alert('Coming Soon', 'Downloads feature coming soon!')}
            >
              <View style={[styles.quickAccessIcon, { backgroundColor: `${green}20` }]}>
                <Ionicons name="download" size={24} color={green} />
              </View>
              <Text style={[styles.quickAccessText, { color: foreground }]}>Downloads</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickAccessItem, { backgroundColor: card, borderColor: border }]}
              onPress={() => router.push('/(tabs)/(home)/recent' as any)}
            >
              <View style={[styles.quickAccessIcon, { backgroundColor: `${blue}20` }]}>
                <Ionicons name="time" size={24} color={blue} />
              </View>
              <Text style={[styles.quickAccessText, { color: foreground }]}>Recent</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickAccessItem, { backgroundColor: card, borderColor: border }]}
              onPress={() => router.push('/(tabs)/(home)/artists' as any)}
            >
              <View style={[styles.quickAccessIcon, { backgroundColor: `${purple}20` }]}>
                <Ionicons name="mic" size={24} color={purple} />
              </View>
              <Text style={[styles.quickAccessText, { color: foreground }]}>Artists</Text>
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
