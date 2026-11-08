import React, { useCallback, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import {
  ListMusic,
  ListPlus,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { playbackController } from '@/lib/player/playbackController';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, useAlertDialog } from '@/components/ui/alert-dialog';
import { SortableList } from '@/components/ui/sortable-list';
import { useColor } from '@/hooks/useColor';
import { useHaptics } from '@/hooks/useHaptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from '@/lib/i18n';
import { SPACING, TOUCH_TARGET, ELEVATION } from '@/theme/globals';
import type { QueueItem } from '@/lib/store/slices/queueSlice';
import type { Positions } from '@/components/ui/sortable-list/types';

/** Slot pitch for the drag list: row (66px) + 10px visual gap. */
const SLOT_HEIGHT = 76;

export function QueueSheet() {
  const queue = usePlayerStore((s) => s.queue);
  const playbackState = usePlayerStore((s) => s.playback.state);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const reorderQueue = usePlayerStore((s) => s.reorderQueue);
  const moveTrack = usePlayerStore((s) => s.moveTrack);
  const playNextInQueue = usePlayerStore((s) => s.playNextInQueue);
  const clearDialog = useAlertDialog();
  const { t } = useTranslation();
  const feedback = useHaptics();
  // The Android modal fills the screen from the very top: without this the
  // header renders under the status bar and the first rows are unreadable.
  const insets = useSafeAreaInsets();

  // Measured list area — drives the drag auto-scroll edges inside the sheet's
  // partial detents (the window height would be wrong at detent 0.4).
  const [listHeight, setListHeight] = useState(0);

  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const card = useColor('card');
  const border = useColor('border');
  const destructiveForeground = useColor('destructiveForeground');

  const handleDismiss = useCallback(() => {
    feedback('impact-light');
    router.back();
  }, [feedback]);

  const handleDragEnd = useCallback(
    (positions: Positions) => {
      // positions: oldIndex → pixel offset. Sorted by offset = new order.
      const order = Object.entries(positions)
        .map(([index, y]) => ({ index: Number(index), y }))
        .sort((a, b) => a.y - b.y)
        .map((entry) => entry.index);
      feedback('tick');
      reorderQueue(order);
    },
    [feedback, reorderQueue],
  );

  const renderTrack = useCallback(
    ({ item, index }: { item: QueueItem; index: number }) => {
      const isCurrentTrack = index === queue.currentIndex;

      // Drag reordering is invisible to screen readers, so each row exposes
      // explicit "Move up"/"Move down" actions (VoiceOver rotor / TalkBack
      // actions menu). Adjacent tracks only — no action at the ends.
      const a11yActions: { name: string; label: string }[] = [];
      if (index > 0) {
        a11yActions.push({ name: 'moveUp', label: t('queue.moveUp', 'Move up') });
      }
      if (index < queue.tracks.length - 1) {
        a11yActions.push({ name: 'moveDown', label: t('queue.moveDown', 'Move down') });
      }

      const moveBy = (direction: -1 | 1) => {
        const to = index + direction;
        if (to < 0 || to >= queue.tracks.length) return;
        feedback('tick');
        moveTrack(index, to);
        // The list is virtualised and rows are absolutely positioned, so focus
        // can land on a different row — say where the track went.
        AccessibilityInfo.announceForAccessibility(
          t('queue.movedTo', 'Moved to position {position} of {total}', {
            position: to + 1,
            total: queue.tracks.length,
          })
        );
      };

      return (
        <Pressable
          style={[
            styles.trackItem,
            {
              backgroundColor: isCurrentTrack ? `${primary}14` : card,
              borderColor: isCurrentTrack ? `${primary}55` : border,
            },
            // Lifts each row off the sheet: in light mode the sheet AND the
            // rows are white, so the hairline alone left them nearly invisible.
            ELEVATION.low,
          ]}
          onPress={() => {
            feedback('impact-light');
            playbackController.jumpTo(index);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${item.title} — ${item.artist}`}
          accessibilityState={{ selected: isCurrentTrack }}
          accessibilityActions={a11yActions}
          onAccessibilityAction={(event) => {
            const { actionName } = event.nativeEvent;
            if (actionName === 'moveUp') moveBy(-1);
            else if (actionName === 'moveDown') moveBy(1);
          }}
        >
          {item.coverArt ? (
            <Image
              source={{ uri: item.coverArt }}
              style={styles.trackCover}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : (
            <View
              style={[
                styles.trackCover,
                styles.trackCoverPlaceholder,
                { backgroundColor: `${primary}1A` },
              ]}
            >
              <Music size={16} color={primary} />
            </View>
          )}

          <View style={styles.trackInfo}>
            <Text
              variant="caption"
              numberOfLines={1}
              style={{
                color: isCurrentTrack ? primary : foreground,
                fontWeight: isCurrentTrack ? '700' : '500',
              }}
            >
              {item.title}
            </Text>
            <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
              {item.artist}
            </Text>
          </View>

          {isCurrentTrack && playbackState === 'playing' && (
            <Badge variant="outline" style={styles.nowBadge}>
              <Volume2 size={12} color={primary} />
            </Badge>
          )}

          <View style={styles.reorderActions}>
            {index > queue.currentIndex && (
              <Pressable
                onPress={() => {
                  feedback('tick');
                  playNextInQueue(index);
                }}
                style={styles.iconButton}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('queue.playNext', 'Play next')}
              >
                <ListPlus size={18} color={muted} />
              </Pressable>
            )}
            <Pressable
              onPress={() => {
                feedback('tick');
                removeFromQueue(index);
              }}
              style={styles.iconButton}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('queue.remove', 'Remove from queue')}
            >
              <X size={16} color={muted} />
            </Pressable>
          </View>
        </Pressable>
      );
    },
    [
      queue.currentIndex,
      playbackState,
      primary,
      card,
      border,
      foreground,
      muted,
      t,
      feedback,
      playNextInQueue,
      removeFromQueue,
      moveTrack,
      queue.tracks.length,
    ]
  );

  return (
    <View style={[styles.container, { backgroundColor: card, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: border }]}>
        <View style={styles.headerLeft}>
          <View style={[styles.headerIcon, { backgroundColor: `${primary}1A` }]}>
            <ListMusic size={18} color={primary} />
          </View>
          <View>
            <Text variant="body" style={{ color: foreground, fontWeight: '700' }}>
              {t('queue.title', 'Queue')}
            </Text>
            <Text variant="caption" style={{ color: muted }}>
              {queue.tracks.length} {t('queue.tracks', 'tracks')}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          {queue.tracks.length > 0 && (
            <Button variant="destructive" size="sm" onPress={clearDialog.open}>
              <Text variant="caption" style={{ color: destructiveForeground, fontWeight: '600' }}>
                {t('queue.clear', 'Clear')}
              </Text>
            </Button>
          )}
          <Pressable
            onPress={handleDismiss}
            style={[styles.headerIconButton, { borderColor: border }]}
            accessibilityRole="button"
            accessibilityLabel={t('common.close', 'Close')}
          >
            <X size={18} color={muted} />
          </Pressable>
        </View>
      </View>

      <View
        style={styles.listArea}
        onLayout={(e) => setListHeight(e.nativeEvent.layout.height)}
      >
        {queue.tracks.length === 0 ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: `${primary}14` }]}>
              <ListMusic size={28} color={primary} />
            </View>
            <Text variant="body" style={{ color: foreground, fontWeight: '600', marginTop: 12 }}>
              {t('queue.emptyTitle', 'Queue is empty')}
            </Text>
            <Text variant="caption" style={{ color: muted, marginTop: 4, textAlign: 'center' }}>
              {t('queue.emptySub', 'Add songs to build your listening queue')}
            </Text>
          </View>
        ) : (
          <SortableList
            style={[styles.list, { paddingTop: 12 }]}
            data={queue.tracks}
            listItemHeight={SLOT_HEIGHT}
            viewportHeight={listHeight > 0 ? listHeight : undefined}
            onDragEnd={handleDragEnd}
            bottomPadding={SPACING.md}
            backgroundItem={
              <View
                style={[
                  styles.dragSlot,
                  { backgroundColor: `${primary}14`, borderColor: `${primary}33` },
                ]}
              />
            }
            showsVerticalScrollIndicator={false}
            renderItem={renderTrack}
          />
        )}
      </View>

      {/* Transport footer — skip/play without leaving the queue */}
      {queue.tracks.length > 0 && (
        <View
          style={[
            styles.footer,
            { borderTopColor: border, paddingBottom: insets.bottom + SPACING.xs },
          ]}
        >
          <Pressable
            onPress={() => {
              feedback('impact-light');
              playbackController.playPreviousTrack();
            }}
            style={styles.footerButton}
            accessibilityRole="button"
            accessibilityLabel={t('player.previous')}
          >
            <SkipBack size={20} color={foreground} fill={foreground} />
          </Pressable>

          <Pressable
            onPress={() => {
              feedback('impact-light');
              playbackController.togglePlay();
            }}
            style={[styles.footerPlay, { backgroundColor: primary }]}
            accessibilityRole="button"
            accessibilityLabel={
              playbackState === 'playing' ? t('player.pause') : t('player.play')
            }
            accessibilityState={{
              busy: playbackState === 'buffering' || playbackState === 'loading',
            }}
          >
            {playbackState === 'buffering' || playbackState === 'loading' ? (
              <ActivityIndicator size="small" color={primaryForeground} />
            ) : playbackState === 'playing' ? (
              <Pause size={20} color={primaryForeground} fill={primaryForeground} />
            ) : (
              <Play size={20} color={primaryForeground} fill={primaryForeground} />
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              feedback('impact-light');
              playbackController.playNextTrack();
            }}
            style={styles.footerButton}
            accessibilityRole="button"
            accessibilityLabel={t('player.next')}
          >
            <SkipForward size={20} color={foreground} fill={foreground} />
          </Pressable>
        </View>
      )}

      <AlertDialog
        isVisible={clearDialog.isVisible}
        onClose={clearDialog.close}
        title={t('queue.clearTitle', 'Clear queue?')}
        description={t('queue.clearMsg', 'This will remove all upcoming tracks from the queue.')}
        confirmText={t('queue.clearConfirm', 'Clear all')}
        cancelText={t('common.cancel', 'Cancel')}
        onConfirm={() => {
          clearQueue();
          clearDialog.close();
        }}
        onCancel={clearDialog.close}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listArea: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.xl,
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerPlay: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    // Row (66) + 10 = the 76px drag slot pitch (SLOT_HEIGHT).
    marginVertical: 5,
  },
  dragSlot: {
    flex: 1,
    marginVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  trackCover: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  trackCoverPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackInfo: {
    flex: 1,
    gap: 2,
  },
  nowBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  reorderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  iconButton: {
    width: 32,
    height: TOUCH_TARGET - 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
