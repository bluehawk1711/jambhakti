import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { MusicList } from '@/components/MusicList';
import { Music, Play, Shuffle } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { BackButton } from '@/components/ui/back-button';
import { useAlbumSongs } from '@/lib/api/queries';
import { ShareButton } from '@/components/ui/share';
import {
  createAlbumShareUrl,
  createEntityShareContent,
  createSearchShareUrl,
} from '@/lib/shareContent';
import { ParallaxScrollView } from '@/components/ui/parallax-scrollview';
import { Text } from '@/components/ui/text';
import { ErrorState } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';
import { RADIUS, SPACING } from '@/theme/globals';

/**
 * Album detail: parallax cover-art hero (scales/translates on scroll), play +
 * shuffle actions, then the track list. Entrance animations kept to a single
 * subtle fade — the heavy staggered FadeInDown stack read as broken.
 */
export default function AlbumDetailScreen() {
  const { id, name, image } = useLocalSearchParams<{
    id: string;
    name: string;
    image?: string;
  }>();
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const card = useColor('card');
  const playSong = usePlayerStore((s) => s.playSong);
  const setShuffle = usePlayerStore((s) => s.setShuffle);
  const { t } = useTranslation();
  const { onScrollWorklet } = useTabBarScrollSync();

  const albumId = Number(id);
  const validAlbumId = /^[1-9]\d{0,9}$/.test(String(id ?? '')) && Number.isSafeInteger(albumId);
  const songsQuery = useAlbumSongs(validAlbumId ? albumId : undefined);
  const songs = songsQuery.data ?? [];
  const loading = songsQuery.isLoading;
  const hasError = songsQuery.isError && !loading;
  const shareUrl = validAlbumId
    ? createAlbumShareUrl(albumId)
    : createSearchShareUrl(name);

  const handlePlayAll = () => {
    if (songs.length > 0) {
      triggerHaptic('impact-light');
      setShuffle(false);
      playSong(songs[0], songs);
    }
  };

  const handleShufflePlay = () => {
    if (songs.length > 0) {
      triggerHaptic('impact-medium');
      setShuffle(true);
      const start = Math.floor(Math.random() * songs.length);
      // Explicit start index: id matching could land on track 0 when the
      // backend returns duplicate ids, making the button look dead.
      playSong(songs[start], songs, start);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      {/* Floating glass back button above the parallax hero */}
      <BackButton
        style={[styles.backButton, { top: insets.top + 8 }]}
        onPress={() => router.back()}
        accessibilityLabel={t('common.back')}
      />

      <ParallaxScrollView
        headerHeight={280}
        contentStyle={{ padding: 0, gap: 0 }}
        contentContainerStyle={{ paddingBottom: 120 }}
        onScrollHandler={onScrollWorklet}
        headerImage={
          <View style={styles.hero}>
            {image ? (
              <Image
                source={{ uri: image }}
                style={styles.heroImage}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            ) : (
              <View style={[styles.heroImage, styles.heroPlaceholder, { backgroundColor: `${primary}20` }]}>
                <Music size={64} color={primary} />
              </View>
            )}
            <LinearGradient
              colors={['rgba(0,0,0,0.12)', 'rgba(0,0,0,0.78)']}
              locations={[0.25, 1]}
              style={styles.heroScrim}
            />
            <View style={styles.heroContent}>
              <Text variant="caption" style={[styles.heroLabel, { color: primary }]}>
                {t('albums.label')}
              </Text>
              <Text
                variant="title"
                style={[styles.heroTitle, { color: '#FFFFFF' }]}
                numberOfLines={2}
              >
                {name || t('albums.unknown')}
              </Text>
              <Text variant="caption" style={[styles.heroCount, { color: 'rgba(255,255,255,0.78)' }]}>
                {`${songs.length} ${t('common.songs')}`}
              </Text>
            </View>
          </View>
        }
      >
        {/* Play / shuffle actions */}
        {songs.length > 0 && (
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.playAllButton, { backgroundColor: primary }]}
              onPress={handlePlayAll}
              accessibilityRole="button"
              accessibilityLabel={t('common.playAll')}
            >
              <Play size={20} color={primaryForeground} fill={primaryForeground} />
              <Text style={[styles.playAllText, { color: primaryForeground }]}>
                {t('common.playAll')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.shuffleButton, { backgroundColor: card, borderColor: `${primary}55` }]}
              onPress={handleShufflePlay}
              accessibilityRole="button"
              accessibilityLabel={t('common.shuffle')}
            >
              <Shuffle size={20} color={primary} />
            </TouchableOpacity>
            <ShareButton
              content={createEntityShareContent(
                { title: name || t('albums.unknown'), url: shareUrl },
                {
                  listenOnline: t('share.openInApp'),
                  openInApp: t('share.openInApp'),
                  getApp: t('share.getApp'),
                }
              )}
              label={t('contextMenu.share')}
              variant="ghost"
              size="icon"
              iconSize={20}
              showIcon
            />
          </View>
        )}

        {/* Songs */}
        {!validAlbumId ? (
          <ErrorState
            title={t('common.error')}
            message={t('share.openError')}
            style={styles.errorState}
          />
        ) : loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={primary} />
          </View>
        ) : hasError ? (
          <ErrorState
            title={t('common.error')}
            message={songsQuery.error?.message}
            retryLabel={t('common.retry')}
            onRetry={() => {
              songsQuery.refetch();
            }}
            style={styles.errorState}
          />
        ) : songs.length === 0 ? (
          <ErrorState
            title={t('common.error')}
            message={t('share.openError')}
            style={styles.errorState}
          />
        ) : (
          <MusicList songs={songs} showIndex showArtist nestedInScroll />
        )}
      </ParallaxScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backButton: {
    position: 'absolute',
    left: SPACING.md,
    zIndex: 20,
  },
  hero: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  heroImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  /** Gradient scrim so the title block stays legible over any artwork. */
  heroScrim: {
    ...StyleSheet.absoluteFill,
  },
  heroPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: {
    padding: SPACING.md + 4,
    gap: 4,
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  heroCount: {
    fontSize: 14,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm + 4,
    paddingHorizontal: SPACING.md + 4,
    paddingTop: SPACING.lg,
    marginBottom: SPACING.md,
  },
  playAllButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: RADIUS.xxl,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  shuffleButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playAllText: {
    fontSize: 16,
    fontWeight: '700',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
  },
});
