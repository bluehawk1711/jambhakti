import { router, type Href } from 'expo-router';
import { ChevronRight, ListMusic } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { MusicList } from '@/components/MusicList';
import { SongSkeleton } from '@/components/ui/skeleton';
import { useColor } from '@/hooks/useColor';
import { useAllSongsInfinite } from '@/lib/api/queries';
import { useTranslation } from '@/lib/i18n';

const PREVIEW_ROWS = 5;

/**
 * Home entry point to the complete catalogue.
 *
 * Shares the infinite query cache with the full All Bhajans screen, so opening
 * the list costs no extra request. Only the first few rows render here.
 */
export function AllBhajansPreview() {
  const query = useAllSongsInfinite();
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const { t } = useTranslation();

  const firstPage = query.data?.pages[0];
  const total = firstPage?.total ?? 0;
  const songs = (firstPage?.items ?? []).slice(0, PREVIEW_ROWS);

  const countLine = query.isPending
    ? t('bhajans.loading', 'Loading the library…')
    : query.isError
      ? t('bhajans.error', "The library didn't load")
      : total > 0
        ? t('bhajans.count', '{count} tracks in one list', { count: total })
        : t('bhajans.emptySub', 'The complete library in one list');

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View style={styles.headingWrap}>
          <View style={styles.titleRow}>
            <ListMusic size={19} color={primary} />
            <Text style={[styles.heading, { color: foreground }]}>
              {t('bhajans.title', 'All Bhajans')}
            </Text>
          </View>
          <Text style={[styles.subtitle, { color: muted }]}>{countLine}</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push('/(tabs)/(home)/bhajans' as Href)}
          accessibilityRole="button"
          accessibilityLabel={t('bhajans.viewAll', 'View all bhajans')}
          hitSlop={8}
          style={styles.viewAll}
        >
          <Text style={[styles.viewAllText, { color: primary }]}>
            {t('common.seeAll')}
          </Text>
          <ChevronRight size={15} color={primary} />
        </TouchableOpacity>
      </View>

      {query.isPending ? (
        <SongSkeleton count={4} style={styles.skeleton} />
      ) : query.isError ? (
        <TouchableOpacity onPress={() => void query.refetch()} accessibilityRole="button">
          <Text style={[styles.retry, { color: primary }]}>
            {t('common.retry')}
          </Text>
        </TouchableOpacity>
      ) : songs.length > 0 ? (
        <MusicList
          songs={songs}
          showIndex
          showArtist
          showDuration={false}
          nestedInScroll
          listStyle={styles.previewList}
          contentContainerStyle={styles.previewContent}
        />
      ) : (
        <Text style={[styles.subtitle, { color: muted }]}>
          {t('bhajans.empty', 'No bhajans yet')}
        </Text>
      )}

      {songs.length > 0 ? (
        <TouchableOpacity
          style={[styles.allButton, { borderColor: primary }]}
          onPress={() => router.push('/(tabs)/(home)/bhajans' as Href)}
          accessibilityRole="button"
          accessibilityLabel={t('bhajans.viewAll', 'View all bhajans')}
        >
          <Text style={[styles.allButtonText, { color: primary }]}>
            {t('bhajans.viewAllCount', 'View all {count} bhajans', {
              count: total || songs.length,
            })}
          </Text>
          <ChevronRight size={15} color={primary} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  headingWrap: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
  },
  viewAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingBottom: 2,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '700',
  },
  skeleton: {
    paddingHorizontal: 0,
    marginTop: 8,
  },
  retry: {
    paddingVertical: 16,
    fontSize: 13,
    fontWeight: '600',
  },
  previewList: {
    flex: 0,
    marginHorizontal: -12,
  },
  previewContent: {
    paddingBottom: 0,
  },
  allButton: {
    marginTop: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  allButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
