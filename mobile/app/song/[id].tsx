import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/apiMethods';
import { adaptApiSong } from '@/lib/api/apiAdapter';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { setPendingSongId } from '@/lib/pendingDeepLink';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/skeleton';
import { SPACING } from '@/theme/globals';

/**
 * Shared-song deep link target (`jambhbhakti://song/<id>`). Loads the song,
 * starts playback and opens the full player. Signed-out listeners are sent
 * to login first and redirected back here after a successful sign-in.
 */
export default function SharedSongScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const songId = Number(id);
  const validId = Number.isInteger(songId) && songId > 0;
  const userId = useAuthStore((s) => s.userId);
  const playSong = usePlayerStore((s) => s.playSong);
  const background = useColor('background');
  const primary = useColor('primary');
  const { t } = useTranslation();

  const [hydrated, setHydrated] = useState(() => useAuthStore.persist.hasHydrated());
  const handledRef = useRef(false);

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    return useAuthStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!validId) return;
    if (!userId) {
      setPendingSongId(songId);
      router.replace('/auth/login');
    }
  }, [hydrated, validId, userId, songId]);

  const songQuery = useQuery({
    queryKey: ['shared-song', songId, userId],
    queryFn: async () => {
      const apiSong = await api.getSong(songId, userId ?? undefined);
      if (!apiSong || !apiSong.id || !apiSong.mp3_url) {
        throw new Error('Song not found');
      }
      return adaptApiSong(apiSong);
    },
    enabled: hydrated && validId && Boolean(userId),
    retry: 1,
    staleTime: 0,
  });

  useEffect(() => {
    if (!songQuery.data || handledRef.current) return;
    handledRef.current = true;
    playSong(songQuery.data);
    router.replace({ pathname: '/player', params: { fromSharedSong: '1' } });
  }, [songQuery.data, playSong]);

  if (hydrated && !validId) {
    return (
      <View style={[styles.container, { backgroundColor: background }]}>
        <ErrorState
          title={t('common.error')}
          message={t('share.openError')}
          style={styles.state}
        />
        <Button
          label={t('notFound.goHome')}
          onPress={() => router.replace('/(tabs)/(home)')}
          style={styles.homeButton}
        >
          {t('notFound.goHome')}
        </Button>
      </View>
    );
  }

  if (songQuery.isError) {
    return (
      <View style={[styles.container, { backgroundColor: background }]}>
        <ErrorState
          title={t('common.error')}
          message={t('share.openError')}
          retryLabel={t('common.retry')}
          onRetry={() => void songQuery.refetch()}
          style={styles.state}
        />
        <Button
          label={t('notFound.goHome')}
          onPress={() => router.replace('/(tabs)/(home)')}
          style={styles.homeButton}
        >
          {t('notFound.goHome')}
        </Button>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ActivityIndicator size="large" color={primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  state: {
    flex: 1,
    justifyContent: 'center',
  },
  homeButton: {
    marginTop: SPACING.md,
  },
});
