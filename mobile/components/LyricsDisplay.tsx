import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import type { Song } from '@/types/song';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { FileText, X } from 'lucide-react-native';
import { SPACING } from '@/theme/globals';

interface LyricsDisplayProps {
  song: Song;
  visible: boolean;
  onClose: () => void;
}

/**
 * Lyrics sheet. Was a full-screen pageSheet Modal; now a tall bottom sheet so
 * playback stays visible behind it and dismissal is a simple swipe down.
 */
export function LyricsDisplay({ song, visible, onClose }: LyricsDisplayProps) {
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const { t } = useTranslation();

  const lyrics = song.lyrics || '';
  const hasLyrics = lyrics.trim().length > 0;

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeightRatio={0.85}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.headerLabel, { color: muted }]}>
            {t('player.nowPlaying', 'Now Playing')}
          </Text>
          <Text style={[styles.headerTitle, { color: foreground }]} numberOfLines={1}>
            {song.title}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.closeButton, { backgroundColor: card, borderColor: border }]}
          onPress={onClose}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <X size={22} color={foreground} />
        </TouchableOpacity>
      </View>

      {/* Lyrics Content */}
      {hasLyrics ? (
        <ScrollView
          style={styles.lyricsScroll}
          contentContainerStyle={styles.lyricsContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.lyricsText, { color: foreground }]}>{lyrics}</Text>
        </ScrollView>
      ) : (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconWrap, { backgroundColor: card, borderColor: `${primary}40` }]}>
            <FileText size={48} color={primary} />
          </View>
          <Text style={[styles.emptyTitle, { color: foreground }]}>
            {t('player.noLyrics', 'No lyrics available')}
          </Text>
          <Text style={[styles.emptyText, { color: muted }]}>
            {t('player.noLyricsSub', 'Lyrics for this song are not available yet')}
          </Text>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md + 4,
    paddingBottom: SPACING.md,
  },
  headerLeft: { flex: 1, marginRight: 12 },
  headerLabel: { fontSize: 12, fontWeight: '500' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', marginTop: 2 },
  closeButton: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  lyricsScroll: { flexGrow: 0 },
  lyricsContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl + 68,
  },
  lyricsText: {
    fontSize: 16,
    lineHeight: 28,
    fontWeight: '400',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  emptyIconWrap: {
    width: 96, height: 96, borderRadius: 48, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
