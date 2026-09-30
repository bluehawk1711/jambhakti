import { useAuthStore } from '@/lib/store/useAuthStore';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import {
  useHome,
  useCategories,
  useBannerSongsBatch,
  useCategorySongsInfinite,
  type HomeData,
} from '@/lib/api/queries';
import { flattenPages } from '@/lib/api/pagination';
import { router } from 'expo-router';
import { HomeHeader } from '@/components/HomeHeader';
import { CategoryTabs } from '@/components/CategoryTabs';
import { PlaylistCard } from '@/components/PlaylistCard';
import { ArtistCircle } from '@/components/ArtistCircle';
import { MusicList } from '@/components/MusicList';
import { AdBanner } from '@/components/AdBanner';
import { ParallaxScrollView } from '@/components/ui/parallax-scrollview';
import {
  ParallaxCarousel,
  ParallaxCarouselImage,
} from '@/components/ui/parallax-carousel';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { Text } from '@/components/ui/text';
import { ErrorState, SongSkeleton } from '@/components/ui/skeleton';
import { Song } from '@/types/song';
import type { ApiAlbum, ApiArtist, ApiCategory } from '@/types/api';
import { Music, Play } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useColor } from '@/hooks/useColor';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/queryKeys';
import { useTranslation } from '@/lib/i18n';
import { RADIUS } from '@/theme/globals';

const FALLBACK_CATEGORIES = ['All', 'Trending'];

const EMPTY_BANNERS: HomeData['banners'] = [];
const EMPTY_TRENDING: Song[] = [];
const EMPTY_ALBUMS: ApiAlbum[] = [];
const EMPTY_ARTISTS: ApiArtist[] = [];
const EMPTY_CATEGORIES: ApiCategory[] = [];
const EMPTY_BANNER_SONGS: Record<number, Song[]> = {};

const HEADER_HEIGHT = 220;

/**
 * Section order (visual hierarchy):
 *  1. Header (avatar / greeting / actions) — inside the parallax hero
 *  2. Banner slider — auto-playing curated collections
 *  3. Category pills — drive the song list
 *  4. Trending / category songs — the main content
 *  5. Curated featured card
 *  6. Top daily playlists — horizontal slider + See all
 *  7. Ad
 */
export default function HomeScreen() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  // Scrolling down hides the tab bar; scrolling up (or reaching the top)
  // brings it back — all on the UI thread.
  const { onScrollWorklet } = useTabBarScrollSync();

  const homeQuery = useHome();
  const categoriesQuery = useCategories();

  const [selectedCategory, setSelectedCategory] = useState(0);
  const selectedCat = categoriesQuery.data?.[selectedCategory - 1];
  const categorySongsQuery = useCategorySongsInfinite(
    selectedCategory > 0 ? selectedCat?.cid ?? null : null
  );
  const categorySongs = useMemo(
    () => flattenPages(categorySongsQuery.data),
    [categorySongsQuery.data]
  );

  const emptyBannerIds = useMemo(
    () => (homeQuery.data?.banners ?? []).filter((b) => b.songs.length === 0).map((b) => b.bid),
    [homeQuery.data?.banners]
  );
  const bannerSongsQuery = useBannerSongsBatch(emptyBannerIds);

  const background = useColor('background');
  const card = useColor('card');
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');
  const muted = useColor('mutedForeground');

  const isLoading = homeQuery.isLoading;
  const error = homeQuery.error?.message ?? null;

  const onRefresh = useCallback(async () => {
    await Promise.all([
      queryClient.refetchQueries({ queryKey: queryKeys.home(user?.id) }),
      queryClient.refetchQueries({ queryKey: queryKeys.categories() }),
      queryClient.refetchQueries({ queryKey: ['bannerSongsBatch'] }),
    ]);
  }, [queryClient, user?.id]);

  const homeBanners = homeQuery.data?.banners ?? EMPTY_BANNERS;
  const latestAlbums = homeQuery.data?.albums ?? EMPTY_ALBUMS;
  const artists = homeQuery.data?.artists ?? EMPTY_ARTISTS;
  const allSongs = homeQuery.data?.trending ?? EMPTY_TRENDING;
  const categories = categoriesQuery.data ?? EMPTY_CATEGORIES;
  const bannerSongs = bannerSongsQuery.data ?? EMPTY_BANNER_SONGS;

  const categoryNames = useMemo(
    () => ['All', ...categories.map((c) => c.category_name)],
    [categories]
  );

  const handleCategorySelect = (index: number) => {
    setSelectedCategory(index);
  };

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
    selectedCategory === 0 ? allSongs.slice(0, 8) : categorySongs;

  const isListLoading =
    isLoading || (selectedCategory > 0 && categorySongsQuery.isLoading);

  // Home renders inside a ParallaxScrollView, so the song list is not
  // virtualized — `onEndReached` would never fire. An explicit footer button
  // walks the pages instead.
  const loadMoreSongs = useCallback(() => {
    if (categorySongsQuery.hasNextPage && !categorySongsQuery.isFetchingNextPage) {
      void categorySongsQuery.fetchNextPage();
    }
  }, [categorySongsQuery]);

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ParallaxScrollView
        headerHeight={HEADER_HEIGHT}
        contentStyle={{ padding: 0, gap: 0 }}
        contentContainerStyle={{ paddingBottom: 20 }}
        onScrollHandler={onScrollWorklet}
        refreshControl={
          <RefreshControl
            refreshing={(homeQuery.isFetching && !!homeQuery.data) || categoriesQuery.isFetching}
            onRefresh={onRefresh}
            tintColor={primary}
            colors={[primary]}
            progressBackgroundColor={card}
          />
        }
        headerImage={
          <HomeHeader
            userName={user?.name || 'Guest'}
            avatarUrl={
              user?.name
                ? `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=${primary.replace('#', '')}&color=${primaryFg.replace('#', '')}`
                : undefined
            }
          />
        }
      >
        {error && (
          <ErrorState
            title={t('common.error')}
            message={error}
            retryLabel={t('common.retry')}
            onRetry={onRefresh}
            style={styles.errorState}
          />
        )}

        {/* 1. Banner slider — parallax cover-flow of curated collections */}
        {playlistCards.length > 0 && (
          <View style={styles.bannerSection}>
            <ParallaxCarousel
              data={playlistCards}
              keyExtractor={(item) => item.id}
              height={200}
              autoPlay
              autoPlayInterval={4500}
              onItemPress={(item) => {
                if (item.songs.length > 0) {
                  usePlayerStore.getState().playSong(item.songs[0], item.songs);
                }
              }}
              renderItem={({ item, offsetX, index }) => (
                <View style={styles.bannerCard}>
                  <ParallaxCarouselImage
                    offsetX={offsetX}
                    index={index}
                    uri={item.imageUrl}
                    style={styles.bannerImage}
                  />
                  <View style={styles.bannerOverlay}>
                    <View style={styles.bannerBody}>
                      <Text variant="body" style={styles.bannerTitle} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Text variant="caption" style={styles.bannerMeta} numberOfLines={1}>
                        {item.artist} · {item.songCount} {t('common.songs')}
                      </Text>
                      <TouchableOpacity
                        style={[styles.bannerPlay, { backgroundColor: primary }]}
                        onPress={() => {
                          if (item.songs.length > 0) {
                            usePlayerStore.getState().playSong(item.songs[0], item.songs);
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={t('a11y.play').replace('{name}', item.title)}
                      >
                        <Play size={14} color={primaryFg} fill={primaryFg} />
                        <Text variant="body" style={[styles.bannerPlayText, { color: primaryFg }]}>
                          {t('musicList.play')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}
            />
          </View>
        )}

        {/* 2. Category pills — drive the song list below */}
        <View style={styles.section}>
          <CategoryTabs
            categories={categories.length > 0 ? categoryNames : FALLBACK_CATEGORIES}
            selectedIndex={selectedCategory}
            onSelect={handleCategorySelect}
          />
        </View>

        {/* 3. Trending / category songs — the main content */}
        <View style={styles.section}>
          <Text variant="subtitle" style={styles.sectionTitle}>
            {selectedCategory === 0
              ? t('home.trending')
              : selectedCat?.category_name ?? t('library.songs')}
          </Text>
          {displaySongs.length > 0 ? (
            <MusicList
              songs={displaySongs}
              showIndex={true}
              showDuration={false}
              showArtist={true}
              nestedInScroll
              ListFooterComponent={
                selectedCategory > 0 && categorySongsQuery.isFetchingNextPage ? (
                  <ActivityIndicator style={styles.listFooter} color={primary} />
                ) : selectedCategory > 0 && categorySongsQuery.hasNextPage ? (
                  <TouchableOpacity
                    onPress={loadMoreSongs}
                    style={styles.loadMore}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.loadMore', 'Load more')}
                  >
                    <Text variant="caption" style={{ color: primary, fontWeight: '600' }}>
                      {t('common.loadMore', 'Load more')}
                    </Text>
                  </TouchableOpacity>
                ) : undefined
              }
            />
          ) : isListLoading ? (
            <SongSkeleton count={5} style={styles.listSkeleton} />
          ) : (
            <View style={styles.emptySection}>
              <Music size={40} color={primary} />
              <Text variant="caption" style={styles.emptyText}>
                {selectedCategory === 0 ? t('home.noTrending') : t('home.noCategory')}
              </Text>
            </View>
          )}
        </View>

        {/* Ad slot between the song list and the album shelf */}
        <AdBanner style={styles.adBanner} />

        {/* 4. Latest albums — horizontal slider with See all (replaces the
            near-identical Curated featured card) */}
        {latestAlbums.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text variant="subtitle" style={styles.sectionTitle}>
                {t('home.topDaily')}
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/albums')}
                accessibilityRole="button"
                accessibilityLabel={t('common.seeAll')}
              >
                <Text variant="caption" style={{ color: muted, fontWeight: '600' }}>
                  {t('common.seeAll')}
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.playlistSlider}
            >
              {latestAlbums.slice(0, 10).map((album, index) => (
                <View key={`album_${album.aid}`} style={styles.playlistSlide}>
                  <PlaylistCard
                    title={album.album_name}
                    artist="Album"
                    songCount={0}
                    imageUrl={album.album_image}
                    index={index}
                    onPress={() =>
                      router.push({
                        pathname: '/album/[id]',
                        params: { id: String(album.aid), name: album.album_name, image: album.album_image },
                      })
                    }
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* 5. Artists — horizontal slider, same pattern as albums */}
        {artists.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text variant="subtitle" style={styles.sectionTitle}>
                {t('home.artists')}
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/(home)/artists')}
                accessibilityRole="button"
                accessibilityLabel={t('common.seeAll')}
              >
                <Text variant="caption" style={{ color: muted, fontWeight: '600' }}>
                  {t('common.seeAll')}
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.playlistSlider}
            >
              {artists.slice(0, 10).map((artist) => (
                <View key={`artist_${artist.id}`} style={styles.artistSlide}>
                  <ArtistCircle
                    name={artist.artist_name}
                    imageUrl={artist.artist_image}
                    onPress={() =>
                      router.push({
                        pathname: '/artist/[name]',
                        params: { name: artist.artist_name },
                      })
                    }
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        <AdBanner style={styles.adBanner} />

        <View style={{ height: 80 }} />
      </ParallaxScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bannerSection: {
    marginTop: 4,
  },
  bannerCard: {
    width: '92%',
    height: 200,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
    padding: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  adBanner: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  listFooter: {
    paddingVertical: 16,
  },
  loadMore: {
    alignSelf: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: RADIUS.xxl,
  },
  errorState: {
    marginTop: 8,
    marginHorizontal: 20,
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  playlistSlider: {
    paddingHorizontal: 20,
    gap: 16,
  },
  playlistSlide: {
    width: 150,
  },
  artistSlide: {
    width: 90,
  },
  bannerBody: {
    gap: 4,
  },
  bannerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bannerMeta: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
  },
  bannerPlay: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  bannerPlayText: {
    fontSize: 13,
    fontWeight: '600',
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
  listSkeleton: {
    paddingHorizontal: 16,
  },
});
