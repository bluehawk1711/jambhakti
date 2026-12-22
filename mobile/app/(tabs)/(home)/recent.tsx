import { Song } from '@/types/song';
import { Clock, Trash } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useColor } from '@/hooks/useColor';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';
import { getRecentPlays, clearRecentPlays } from '@/lib/db/database';
import { MusicList } from '@/components/MusicList';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/ui/text';
import { ErrorState } from '@/components/ui/skeleton';
import { useTranslation } from '@/lib/i18n';
import { playRecentSong } from '@/lib/player/recentPlayback';

export default function RecentScreen() {
  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const destructive = useColor('destructive');
  const { t } = useTranslation();
  const { onScrollWorklet } = useTabBarScrollSync();
  const { contentBottomPadding } = useTabBarLayout();

  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadRecent = useCallback(async () => {
    try {
      const data = await getRecentPlays(50);
      setSongs(data);
      setError(false);
    } catch {
      setSongs([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await loadRecent();
    })();
  }, [loadRecent]);

  const handleClear = async () => {
    await clearRecentPlays();
    setSongs([]);
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('recent.title')}
        subtitle={t('recent.label')}
        showBack
        right={
          songs.length > 0 ? (
            <TouchableOpacity
              onPress={handleClear}
              style={[styles.clearButton, { backgroundColor: `${destructive}20` }]}
              accessibilityRole="button"
              accessibilityLabel={t('recent.clear')}
            >
              <Trash size={18} color={destructive} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text variant="caption" style={[styles.loadingText, { color: muted }]}>
            {t('recent.loading')}
          </Text>
        </View>
      ) : error ? (
        <ErrorState
          title={t('common.error')}
          retryLabel={t('common.retry')}
          onRetry={() => {
            setLoading(true);
            loadRecent();
          }}
          style={styles.errorState}
        />
      ) : songs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconWrap, { backgroundColor: card, borderColor: `${primary}40` }]}>
            <Clock size={56} color={primary} />
          </View>
          <Text variant="subtitle" style={[styles.emptyTitle, { color: foreground }]}>
            {t('recent.empty')}
          </Text>
          <Text variant="caption" style={[styles.emptyText, { color: muted }]}>
            {t('recent.emptySub')}
          </Text>
        </View>
      ) : (
        <MusicList
          songs={songs}
          onSongPress={(song, index) => void playRecentSong(song, songs, index)}
          showIndex
          showDuration={false}
          showArtist
          onScroll={onScrollWorklet}
          contentContainerStyle={{ paddingBottom: contentBottomPadding }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  clearButton: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  errorState: { flex: 1, justifyContent: 'center' },
  emptyContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: 12, paddingHorizontal: 40, paddingBottom: 80,
  },
  emptyIconWrap: {
    width: 96, height: 96, borderRadius: 48, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
