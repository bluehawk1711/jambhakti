import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { MusicList } from '@/components/MusicList';
import { Mic, Play, Shuffle } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { BackButton } from '@/components/ui/back-button';
import { useArtistSongs } from '@/lib/api/queries';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/apiMethods';
import { ShareButton } from '@/components/ui/share';
import {
  createArtistShareUrl,
  createEntityShareContent,
  createSearchShareUrl,
} from '@/lib/shareContent';
import { ParallaxScrollView } from '@/components/ui/parallax-scrollview';
import { Text } from '@/components/ui/text';
import { ErrorState, SongSkeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';
import { RADIUS, SPACING } from '@/theme/globals';

/**
 * Artist detail: same parallax hero pattern as the album screen (flat
 * background, no gradient wash). Mic glyph in a saffron disc stands in for the
 * avatar since the API does not return per-artist artwork here.
 */
export default function ArtistDetailScreen() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const rawName = typeof name === 'string' ? name.trim() : '';
  const numericId = /^[1-9]\d{0,9}$/.test(rawName) ? Number(rawName) : null;
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');
  const muted = useColor('mutedForeground');
  const card = useColor('card');
  const playSong = usePlayerStore((s) => s.playSong);
  const setShuffle = usePlayerStore((s) => s.setShuffle);
  const { t } = useTranslation();
  const { onScrollWorklet } = useTabBarScrollSync();

  // Website links use /artist/<numeric id>; the songs API keys on the name.
  // Resolve the id through the artist list (numeric deep links) and also use
  // the match to get the numeric id for sharing from name-based routes.
  const artistsQuery = useQuery({
    queryKey: ['artist-resolve', rawName],
    queryFn: async () => {
      if (numericId != null) return api.getArtistById(numericId);
      return (await api.getArtists(1)).find((artist) => artist.artist_name === rawName);
    },
    enabled: rawName.length > 0,
    staleTime: 15 * 60 * 1000,
  });
  const matchedArtist = artistsQuery.data;
  const artistName =
    numericId != null ? matchedArtist?.artist_name : rawName || matchedArtist?.artist_name;
  const artistId = matchedArtist?.id;
  const songsQuery = useArtistSongs(artistName);
  const songs = songsQuery.data ?? [];
  const loading = songsQuery.isLoading || (numericId != null && artistsQuery.isLoading);
  const notFound =
    !rawName || (numericId != null && artistsQuery.isSuccess && !matchedArtist);
  const hasError =
    (songsQuery.isError && !loading) ||
    (numericId != null && artistsQuery.isError) ||
    notFound;
  const shareUrl = artistId
    ? createArtistShareUrl(artistId)
    : createSearchShareUrl(artistName || rawName);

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
      playSong(songs[start], songs);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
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
            <View style={styles.heroContent}>
              <View style={[styles.avatarDisc, { backgroundColor: primary, shadowColor: primary }]}>
                <Mic size={38} color={primaryFg} />
              </View>
              <Text variant="caption" style={[styles.heroLabel, { color: primary }]}>
                {t('artists.label')}
              </Text>
              <Text
                variant="title"
                style={[styles.heroTitle, { color: foreground }]}
                numberOfLines={2}
              >
                {artistName || t('artists.unknown')}
              </Text>
              <Text variant="caption" style={[styles.heroCount, { color: muted }]}>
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
              style={[styles.playAllButton, { backgroundColor: primary, shadowColor: primary }]}
              onPress={handlePlayAll}
              accessibilityRole="button"
              accessibilityLabel={t('common.playAll')}
            >
              <Play size={20} color={primaryFg} fill={primaryFg} />
              <Text style={[styles.playAllText, { color: primaryFg }]}>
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
                { title: artistName || t('artists.unknown'), url: shareUrl },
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
        {loading ? (
          <View style={styles.listPad}>
            <SongSkeleton count={6} />
          </View>
        ) : hasError ? (
          <ErrorState
            title={t('common.error')}
            message={
              songsQuery.error?.message ??
              (notFound ? t('share.openError') : t('common.error'))
            }
            retryLabel={t('common.retry')}
            onRetry={() => {
              void songsQuery.refetch();
              if (numericId != null) void artistsQuery.refetch();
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
  heroContent: {
    padding: SPACING.md + 4,
    alignItems: 'center',
    gap: 4,
  },
  avatarDisc: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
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
    textAlign: 'center',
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
  listPad: {
    paddingHorizontal: SPACING.sm,
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
  },
});
