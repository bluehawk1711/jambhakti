import { Mic, User } from 'lucide-react-native';
import { router } from 'expo-router';
import React, { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import { useColor } from '@/hooks/useColor';
import { useArtistsInfinite } from '@/lib/api/queries';
import { flattenPages } from '@/lib/api/pagination';
import type { ApiArtist } from '@/types/api';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/ui/text';
import { ErrorState } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';

const { width } = Dimensions.get('window');
const CARD_GAP = 16;
const CARD_WIDTH = (width - 40 - CARD_GAP) / 2;

export default function ArtistsScreen() {
  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const border = useColor('border');
  const { t } = useTranslation();
  const { contentBottomPadding } = useTabBarLayout();

  const artistsQuery = useArtistsInfinite();
  const artists = useMemo(
    () => flattenPages(artistsQuery.data),
    [artistsQuery.data]
  );
  const loading = artistsQuery.isLoading;
  const error = artistsQuery.isError;

  const loadMore = useCallback(() => {
    if (artistsQuery.hasNextPage && !artistsQuery.isFetchingNextPage) {
      void artistsQuery.fetchNextPage();
    }
  }, [artistsQuery]);

  const renderArtist = ({ item, index }: { item: ApiArtist; index: number }) => (
    <TouchableOpacity
      style={[styles.artistCard, { width: CARD_WIDTH }]}
      onPress={() => router.push({ pathname: '/artist/[name]', params: { name: item.artist_name } })}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={item.artist_name}
    >
      <View style={[styles.artistImageContainer, { backgroundColor: card, borderColor: border }]}>
        {item.artist_image ? (
          <ExpoImage
            source={{ uri: item.artist_image }}
            style={styles.artistImage}
            cachePolicy="memory-disk"
            recyclingKey={`artist_${item.id}`}
          />
        ) : (
          <LinearGradient colors={[primary, `${primary}CC`]} style={styles.artistImage}>
            <User size={36} color={primaryForeground} />
          </LinearGradient>
        )}
        <View style={[styles.artistBadge, { backgroundColor: primary }]}>
          <User size={12} color={primaryForeground} />
        </View>
      </View>
      <Text variant="caption" style={[styles.artistName, { color: foreground }]} numberOfLines={1}>
        {item.artist_name}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('artists.title')}
        subtitle={t('artists.subtitle')}
        showBack
        showSearch
      />

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text variant="caption" style={[styles.loadingText, { color: muted }]}>
            {t('common.loading')}
          </Text>
        </View>
      ) : error ? (
        <ErrorState
          title={t('common.error')}
          message={artistsQuery.error?.message}
          retryLabel={t('common.retry')}
          onRetry={() => {
            artistsQuery.refetch();
          }}
          style={styles.errorState}
        />
      ) : (
        <FlatList
          data={artists}
          keyExtractor={(item) => `artist_${item.id}`}
          renderItem={renderArtist}
          numColumns={2}
          columnWrapperStyle={styles.column}
          contentContainerStyle={[styles.listContent, { paddingBottom: contentBottomPadding }]}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            artistsQuery.isFetchingNextPage ? (
              <ActivityIndicator style={styles.footer} color={primary} />
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Mic size={48} color={muted} />
              <Text variant="subtitle" style={[styles.emptyText, { color: muted }]}>
                {t('artists.empty')}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  errorState: { flex: 1, justifyContent: 'center' },
  footer: { paddingVertical: 20 },
  listContent: { paddingHorizontal: 20 },
  column: { gap: CARD_GAP, marginBottom: CARD_GAP },
  artistCard: { alignSelf: 'flex-start' },
  artistImageContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  artistImage: { width: '100%', height: '100%' },
  artistBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistName: { marginTop: 10, fontSize: 15, fontWeight: '600' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, gap: 12 },
  emptyText: { fontSize: 15 },
});
