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
import { getRecentPlays } from '@/lib/db/database';
import { playRecentSong } from '@/lib/player/recentPlayback';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { HomeHeader } from '@/components/HomeHeader';
import { CategoryTabs } from '@/components/CategoryTabs';
import { PlaylistCard } from '@/components/PlaylistCard';
import { ArtistCircle } from '@/components/ArtistCircle';
import { MusicList } from '@/components/MusicList';
import { AdBanner } from '@/components/AdBanner';
import { AllBhajansPreview } from '@/components/AllBhajansPreview';
import { RecentBhajanStrip } from '@/components/RecentBhajanStrip';
import { ParallaxScrollView } from '@/components/ui/parallax-scrollview';
import { SnapShelf } from '@/components/ui/snap-shelf';
import {
  ParallaxCarousel,
  ParallaxCarouselImage,
} from '@/components/ui/parallax-carousel';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';
import { Text } from '@/components/ui/text';
import { ErrorState, SongSkeleton } from '@/components/ui/skeleton';
import { Song } from '@/types/song';
import type { ApiAlbum, ApiArtist, ApiCategory } from '@/types/api';
import { Music, Play } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  View,
} from 'react-native';
import { useColor } from '@/hooks/useColor';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/queryKeys';
import { useTranslation } from '@/lib/i18n';
import { styles } from './homeStyles';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, withOpacity } from '@/theme/colors';

const FALLBACK_CATEGORIES = ['All', 'Trending'];

const EMPTY_BANNERS: HomeData['banners'] = [];
const EMPTY_TRENDING: Song[] = [];
const EMPTY_ALBUMS: ApiAlbum[] = [];
const EMPTY_ARTISTS: ApiArtist[] = [];
const EMPTY_CATEGORIES: ApiCategory[] = [];
const EMPTY_BANNER_SONGS: Record<number, Song[]> = {};

/**
 * Home's song list is nested in a ScrollView (so it cannot virtualize), and
 * every loaded page stays mounted. Cap the pagination chain instead of letting
 * a long category browse grow the view count without bound.
 */
const MAX_CATEGORY_PAGES = 6;

/**
 * Section order (visual hierarchy):
 *  1. Header (avatar / greeting / actions) — inside the parallax hero
 *  2. Banner slider — auto-playing curated collections
 *  3. Recently played — personal continuation, hidden when empty
 *  4. Category pills — drive the song list
 *  5. Trending / category songs — the main content
 *  6. All Bhajans preview
 *  7. Top daily albums / artists
 *  8. Ad
 */
export default function HomeScreen() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const homeQuery = useHome();
  const categoriesQuery = useCategories();
  const { category: categoryParam } = useLocalSearchParams<{ category?: string }>();

  const [manualCategory, setManualCategory] = useState<{
    routeParam?: string;
    index: number;
  } | null>(null);
  const linkedCategoryIndex = categoriesQuery.data?.findIndex(
    (category) => Number(category.cid) === Number(categoryParam),
  ) ?? -1;
  const selectedCategory =
    manualCategory && manualCategory.routeParam === categoryParam
      ? manualCategory.index
      : linkedCategoryIndex >= 0
        ? linkedCategoryIndex + 1
        : 0;
  const [recentSongs, setRecentSongs] = useState<Song[]>([]);

  // SQLite history is local and can change when the player advances while
  // Home stays mounted — refresh on every focus, not just at cold start.
  const loadRecent = useCallback(() => {
    getRecentPlays(10).then(setRecentSongs).catch(() => {});
  }, []);
  useFocusEffect(
    useCallback(() => {
      loadRecent();
    }, [loadRecent])
  );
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
    loadRecent();
  }, [queryClient, user?.id, loadRecent]);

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
    setManualCategory({ routeParam: categoryParam, index });
  };

  const playlistCards = useMemo(() => {
    const fromBanners = homeBanners
      .filter((b) => b.songs.length > 0 || bannerSongs[b.bid]?.length > 0)
      .map((b) => ({
        id: `banner_${b.bid}`,
        title: b.title,
        artist: b.subtitle || 'Jambh Bhakti',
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
  // virtualized — a FlatList's `onEndReached` would never fire. The scroll
  // worklet calls this near the bottom instead (automatic infinite loading).
  const loadMoreSongs = useCallback(() => {
    const loadedPages = categorySongsQuery.data?.pages.length ?? 0;
    if (loadedPages >= MAX_CATEGORY_PAGES) return;
    if (categorySongsQuery.hasNextPage && !categorySongsQuery.isFetchingNextPage) {
      void categorySongsQuery.fetchNextPage();
    }
  }, [categorySongsQuery]);

  // Scrolling down hides the tab bar; scrolling up (or reaching the top)
  // brings it back — all on the UI thread. The same worklet also triggers
  // `loadMoreSongs` when the scroll nears the bottom.
  const { onScrollWorklet } = useTabBarScrollSync({ onEndReached: loadMoreSongs });
  const { contentBottomPadding } = useTabBarLayout();

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ParallaxScrollView
        headerHeight="auto"
        contentStyle={{ padding: 0, gap: 0 }}
        contentContainerStyle={{ paddingBottom: contentBottomPadding }}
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
            userName={user?.name ?? t('home.friend', 'friend')}
            avatarUrl={user?.avatarUrl}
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

        {/* 2. Banner slider — parallax cover-flow of curated collections */}
        {playlistCards.length > 0 && (
          <View style={styles.bannerSection}>
            <ParallaxCarousel
              data={playlistCards}
              keyExtractor={(item) => item.id}
              height={220}
              showIndicators
              indicatorLabel={(i) =>
                t('a11y.goToSlide').replace('{n}', String(i + 1))
              }
              inactiveScale={0.94}
              autoPlay
              autoPlayInterval={4500}
              onItemPress={(item) => {
                if (item.songs.length > 0) {
                  usePlayerStore.getState().playSong(item.songs[0], item.songs);
                }
              }}
              renderItem={({ item, offsetX, index, itemWidth }) => (
                <View style={styles.bannerCard}>
                  <ParallaxCarouselImage
                    offsetX={offsetX}
                    index={index}
                    pageWidth={itemWidth}
                    uri={item.imageUrl}
                    style={styles.bannerImage}
                  />
                  <LinearGradient
                    colors={[withOpacity(Colors.dark.background, 0), withOpacity(Colors.dark.background, 0.9)]}
                    locations={[0, 1]}
                    style={styles.bannerOverlay}
                  >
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
                  </LinearGradient>
                </View>
              )}
            />
          </View>
        )}

        <RecentBhajanStrip
          songs={recentSongs}
          onPlay={(song, index) => void playRecentSong(song, recentSongs, index)}
        />

        {/* First of two home-feed banner placements */}
        <AdBanner style={styles.adBanner} />

        {/* 3. Category pills — drive the song list below */}
        <View style={styles.section}>
          <CategoryTabs
            categories={categories.length > 0 ? categoryNames : FALLBACK_CATEGORIES}
            selectedIndex={selectedCategory}
            onSelect={handleCategorySelect}
          />
        </View>

        {/* 4. Trending / category songs — the main content */}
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

        {/* Complete catalogue preview — shares its query with the full screen */}
        <AllBhajansPreview />

        {/* Second home-feed banner, after the catalogue preview */}
        <AdBanner style={styles.adBanner} />

        {/* 6. Latest albums — horizontal slider with See all (replaces the
            near-identical Curated featured card) */}
        {latestAlbums.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text variant="subtitle" style={styles.shelfTitle}>
                {t('home.topDaily')}
              </Text>
              <TouchableOpacity
                style={styles.seeAllButton}
                onPress={() => router.push('/(tabs)/albums')}
                accessibilityRole="button"
                accessibilityLabel={t('common.seeAll')}
              >
                <Text variant="caption" style={{ color: muted, fontWeight: '600' }}>
                  {t('common.seeAll')}
                </Text>
              </TouchableOpacity>
            </View>
            <SnapShelf itemWidth={150} label={t('home.topDaily')}>
              {latestAlbums.slice(0, 10).map((album, index) => (
                <View key={`album_${album.aid}`} style={styles.playlistSlide}>
                  <PlaylistCard
                    title={album.album_name}
                    artist="Album"
                    songCount={album.total_songs === undefined ? undefined : Number(album.total_songs)}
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
            </SnapShelf>
          </View>
        )}

        {/* 7. Artists — horizontal slider, same pattern as albums */}
        {artists.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text variant="subtitle" style={styles.shelfTitle}>
                {t('home.artists')}
              </Text>
              <TouchableOpacity
                style={styles.seeAllButton}
                onPress={() => router.push('/(tabs)/(home)/artists')}
                accessibilityRole="button"
                accessibilityLabel={t('common.seeAll')}
              >
                <Text variant="caption" style={{ color: muted, fontWeight: '600' }}>
                  {t('common.seeAll')}
                </Text>
              </TouchableOpacity>
            </View>
            <SnapShelf itemWidth={90} label={t('home.artists')}>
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
            </SnapShelf>
          </View>
        )}

        <View style={{ height: 24 }} />
      </ParallaxScrollView>
    </View>
  );
}
