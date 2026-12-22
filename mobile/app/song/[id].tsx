import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Music2, Play } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/components/ui/back-button';
import { Text } from '@/components/ui/text';
import { ErrorState } from '@/components/ui/skeleton';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { setPendingDeepLink } from '@/lib/pendingDeepLink';
import { api } from '@/lib/api/apiMethods';
import { adaptApiSong } from '@/lib/api/apiAdapter';
import { RADIUS, SPACING } from '@/theme/globals';
import { OfflineDownloadButton } from '@/components/OfflineDownloadButton';

/** Public song App Link destination. Loading a shared link never starts audio. */
export default function SharedSongScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const rawId = typeof id === 'string' ? id : '';
  const validId = /^[1-9][0-9]{0,9}$/.test(rawId);
  const songId = validId ? Number(rawId) : 0;
  const userId = useAuthStore((s) => s.userId);
  const playSong = usePlayerStore((s) => s.playSong);
  const background = useColor('background');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const card = useColor('card');
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [hydrated, setHydrated] = useState(() => useAuthStore.persist.hasHydrated());

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) return;
    return useAuthStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated || !validId || userId) return;
    setPendingDeepLink({
      type: 'song',
      pathname: '/song/[id]',
      params: { id: String(songId) },
    });
    router.replace('/auth/login');
  }, [hydrated, validId, userId, songId]);

  const songQuery = useQuery({
    queryKey: ['shared-song', songId, userId],
    queryFn: async () => {
      const apiSong = await api.getSong(songId, userId ?? undefined);
      if (!apiSong || Number(apiSong.id) !== songId) {
        throw new Error('Song is not available.');
      }
      return adaptApiSong(apiSong);
    },
    enabled: hydrated && validId && Boolean(userId),
    retry: 1,
    staleTime: 0,
  });

  const handlePlay = () => {
    const song = songQuery.data;
    if (!song?.uri) return;
    playSong(song);
    router.replace('/player');
  };

  const goHome = () => router.replace('/(tabs)/(home)');
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else goHome();
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <BackButton
        style={[styles.backButton, { top: insets.top + SPACING.md }]}
        onPress={goBack}
        accessibilityLabel={t('common.back')}
      />

      {!validId ? (
        <ErrorState
          title={t('common.error')}
          message={t('share.openError')}
          retryLabel={t('notFound.goHome')}
          onRetry={goHome}
          style={styles.errorState}
        />
      ) : !hydrated || !userId || songQuery.isLoading ? (
        <ActivityIndicator size="large" color={primary} />
      ) : songQuery.isError || !songQuery.data ? (
        <ErrorState
          title={t('common.error')}
          message={t('share.openError')}
          retryLabel={t('common.retry')}
          onRetry={() => void songQuery.refetch()}
          style={styles.errorState}
        />
      ) : (
        <View style={styles.content}>
          {songQuery.data.coverArt ? (
            <Image
              source={{ uri: songQuery.data.coverArt }}
              style={styles.cover}
              contentFit="cover"
              cachePolicy="memory-disk"
              accessibilityLabel={songQuery.data.title}
            />
          ) : (
            <View style={[styles.cover, styles.coverFallback, { backgroundColor: card }]}>
              <Music2 size={52} color={primary} />
            </View>
          )}

          <View style={styles.songInfo}>
            <Text variant="caption" style={[styles.eyebrow, { color: primary }]}>
              {t('library.songs')}
            </Text>
            <Text variant="title" style={[styles.title, { color: foreground }]}>
              {songQuery.data.title}
            </Text>
            <Text variant="body" style={{ color: muted }}>
              {songQuery.data.artist}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.playButton, { backgroundColor: primary }]}
            onPress={handlePlay}
            disabled={!songQuery.data.uri}
            accessibilityRole="button"
            accessibilityLabel={t('a11y.play').replace('{name}', songQuery.data.title)}
            accessibilityState={{ disabled: !songQuery.data.uri }}
          >
            <Play size={20} color={primaryForeground} fill={primaryForeground} />
            <Text style={[styles.playButtonText, { color: primaryForeground }]}>
              {t('musicList.play')}
            </Text>
          </TouchableOpacity>
          <OfflineDownloadButton song={songQuery.data} layout="player" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  backButton: {
    position: 'absolute',
    top: SPACING.lg,
    left: SPACING.lg,
    zIndex: 2,
  },
  content: {
    alignItems: 'center',
    gap: SPACING.lg,
  },
  cover: {
    width: '100%',
    maxWidth: 340,
    aspectRatio: 1,
    borderRadius: RADIUS.xl,
  },
  coverFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  songInfo: {
    width: '100%',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  title: {
    textAlign: 'center',
    fontWeight: '800',
  },
  playButton: {
    width: '100%',
    maxWidth: 340,
    minHeight: 54,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  playButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
  },
});
