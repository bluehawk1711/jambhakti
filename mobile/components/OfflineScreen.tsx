import React, { useCallback, useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { WifiOff } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MusicList } from '@/components/MusicList';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import {
  getAvailableOfflineSongs,
  subscribeToDownloads,
} from '@/lib/downloads/downloadManager';
import type { Song } from '@/types/song';

interface OfflineScreenProps {
  /** Optional caller-provided retry, such as a React Query refetch. */
  onRetry?: () => void;
}

/** Offline landing view with the device's private saved bhajans. */
export function OfflineScreen({ onRetry }: OfflineScreenProps) {
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const muted = useColor('mutedForeground');
  const background = useColor('background');
  const card = useColor('card');
  const border = useColor('border');
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDownloads = useCallback(async () => {
    try {
      setSongs(await getAvailableOfflineSongs());
    } catch {
      setSongs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void loadDownloads(), 0);
    const unsubscribe = subscribeToDownloads(() => void loadDownloads());
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [loadDownloads]);

  const handleRetry = () => {
    onRetry?.();
    setLoading(true);
    void loadDownloads();
    void NetInfo.fetch().catch(() => {});
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: background,
          paddingTop: insets.top + 18,
          paddingBottom: insets.bottom + 16,
        },
      ]}
    >
      <View style={styles.heading}>
        <View style={[styles.iconWrap, { backgroundColor: card, borderColor: border }]}>
          <WifiOff size={30} color={primary} />
        </View>
        <View style={styles.headingCopy}>
          <Text variant="title" style={styles.title}>
            {t('common.offline')}
          </Text>
          <Text variant="caption" style={[styles.subtitle, { color: muted }]}>
            {t('common.offlineSub')}
          </Text>
        </View>
      </View>

      <View style={styles.downloadsHeading}>
        <Text variant="subtitle" style={styles.downloadsTitle}>
          {t('library.downloads', 'Downloaded bhajans')}
        </Text>
        <Text variant="caption" style={{ color: muted }}>
          {t('offline.downloadsPrompt')}
        </Text>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={primary} />
        </View>
      ) : songs.length > 0 ? (
        <MusicList
          songs={songs}
          showIndex
          showDuration={false}
          showArtist
          listStyle={styles.list}
        />
      ) : (
        <View style={styles.empty}>
          <Text variant="subtitle" style={styles.emptyTitle}>
            {t('library.emptyDownloads')}
          </Text>
          <Text variant="caption" style={[styles.emptyText, { color: muted }]}>
            {t('offline.noDownloads')}
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.retryButton, { backgroundColor: primary }]}
        onPress={handleRetry}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={t('common.retry')}
      >
        <Text style={[styles.retryText, { color: primaryForeground }]}>
          {t('common.retry')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 16,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingCopy: { flex: 1, gap: 2 },
  title: { fontSize: 20, fontWeight: '800' },
  subtitle: { fontSize: 13 },
  downloadsHeading: { gap: 2, marginBottom: 8 },
  downloadsTitle: { fontWeight: '700' },
  list: { flex: 1 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  emptyTitle: { fontWeight: '700', textAlign: 'center' },
  emptyText: { textAlign: 'center' },
  retryButton: {
    minHeight: 48,
    marginTop: 10,
    paddingHorizontal: 28,
    borderRadius: 24,
    alignSelf: 'center',
    justifyContent: 'center',
  },
  retryText: { fontSize: 15, fontWeight: '700' },
});
