import React, { useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FolderPlus, ListPlus, Play, X } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { RADIUS, SPACING, TOUCH_TARGET } from '@/theme/globals';

/**
 * Seed height used before onLayout reports the real measurement — matches
 * the static style (12+4 top pad + 44 row + 8 gap + 44 row + 8 bottom pad = 120).
 * Keeps frame 1 from painting the bar over song #1.
 */
export const SELECTION_BAR_HEIGHT = 120;

interface SongSelectionBarProps {
  /** How many songs are currently selected. */
  count: number;
  /** Total selectable songs — drives the select-all/deselect-all label. */
  total: number;
  /** Reports the rendered height so lists can pad their content below it. */
  onHeightChange: (height: number) => void;
  onClear: () => void;
  onSelectAll: () => void;
  onQueue: () => void;
  onAddToPlaylist: () => void;
  onPlay: () => void;
}

/**
 * Floating multi-select bar shown while long-press selecting in a song list.
 *
 * Two tiers so nothing is cramped: tier 1 = close · count · select-all,
 * tier 2 = the actual actions with ≥44pt targets. Absolute inside the list
 * container, so it reports its measured height upward — both MusicList
 * branches pad their content by that much and the bar never covers song #1.
 */
export function SongSelectionBar({
  count,
  total,
  onHeightChange,
  onClear,
  onSelectAll,
  onQueue,
  onAddToPlaylist,
  onPlay,
}: SongSelectionBarProps) {
  const card = useColor('card');
  const border = useColor('border');
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const { t } = useTranslation();

  const allSelected = count > 0 && count === total;

  const handleLayout = useCallback(
    (e: { nativeEvent: { layout: { height: number } } }) => {
      onHeightChange(Math.ceil(e.nativeEvent.layout.height));
    },
    [onHeightChange]
  );

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.bar,
        { backgroundColor: card, borderBottomColor: border },
      ]}
    >
      {/* Tier 1 — dismiss · count · select all */}
      <View style={styles.topRow}>
        <TouchableOpacity
          onPress={onClear}
          style={[styles.iconButton, { backgroundColor: border }]}
          accessibilityRole="button"
          accessibilityLabel={t('musicList.clearSelection')}
        >
          <X size={20} color={foreground} />
        </TouchableOpacity>

        <Text
          style={[styles.count, { color: foreground }]}
          numberOfLines={1}
        >
          {t('musicList.selected').replace('{count}', String(count))}
        </Text>

        <TouchableOpacity
          onPress={onSelectAll}
          style={[styles.pill, { borderColor: border }]}
          accessibilityRole="button"
          accessibilityLabel={
            allSelected ? t('musicList.deselectAll') : t('musicList.selectAll')
          }
        >
          <Text style={[styles.pillText, { color: foreground }]}>
            {allSelected ? t('musicList.deselectAll') : t('musicList.selectAll')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tier 2 — the actions, full-height touch targets */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          onPress={onQueue}
          style={[styles.action, { backgroundColor: border }]}
          accessibilityRole="button"
          accessibilityLabel={t('contextMenu.addToQueue')}
        >
          <ListPlus size={18} color={foreground} />
          <Text style={[styles.actionText, { color: foreground }]}>
            {t('musicList.queue')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onAddToPlaylist}
          style={[styles.action, { backgroundColor: border }]}
          accessibilityRole="button"
          accessibilityLabel={t('contextMenu.addToPlaylist')}
        >
          <FolderPlus size={18} color={foreground} />
          <Text style={[styles.actionText, { color: foreground }]}>
            {t('musicList.playlist')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onPlay}
          style={[styles.action, styles.playAction, { backgroundColor: primary }]}
          accessibilityRole="button"
          accessibilityLabel={t('musicList.play')}
        >
          <Play size={18} color={primaryForeground} fill={primaryForeground} />
          <Text style={[styles.actionText, { color: primaryForeground }]}>
            {t('musicList.play')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    elevation: 8,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm + 4,
    paddingBottom: SPACING.sm,
    gap: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    // Card-like float over the list content.
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  pill: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  action: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
  },
  playAction: {
    flexGrow: 0.8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
