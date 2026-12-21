import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import {
  ArrowUpDown,
  Music,
  Pencil,
  Play,
  Shuffle,
  Trash,
} from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { useHaptics } from '@/hooks/useHaptics';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';
import { MusicList } from '@/components/MusicList';
import { EmptyState } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { BackButton } from '@/components/ui/back-button';
import { AlertDialog, useAlertDialog } from '@/components/ui/alert-dialog';
import { PromptDialog } from '@/components/ui/prompt-dialog';
import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/lib/i18n';
import { RADIUS, SPACING, TOUCH_TARGET } from '@/theme/globals';
import {
  getPlaylistSongs,
  deletePlaylist,
  renamePlaylist,
  removeSongFromPlaylist,
  reorderPlaylistSongs,
} from '@/lib/api/userPlaylists';
import { SortableList } from '@/components/ui/sortable-list';
import { ShareButton } from '@/components/ui/share';
import {
  createEntityShareContent,
  createPlaylistShareUrl,
} from '@/lib/shareContent';
import type { Positions } from '@/components/ui/sortable-list/types';

const REORDER_SLOT_HEIGHT = 80;
const EMPTY_SONGS: Song[] = [];

export default function PlaylistDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name: string }>();
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const card = useColor('card');
  const border = useColor('border');
  const destructive = useColor('destructive');
  const { t } = useTranslation();
  const toast = useToast();
  const feedback = useHaptics();
  const deleteDialog = useAlertDialog();
  const { onScrollWorklet } = useTabBarScrollSync();
  const { contentBottomPadding } = useTabBarLayout();

  const [songs, setSongs] = useState<Song[]>([]);
  const isUserPlaylist = typeof id === 'string' && id.startsWith('u-');
  const isValidPlaylistId =
    typeof id === 'string' && /^(?:[1-9]\d{0,9}|u-[1-9]\d{0,9})$/.test(id);
  const [loadedPlaylistId, setLoadedPlaylistId] = useState<string | null>(null);
  const [failedPlaylistId, setFailedPlaylistId] = useState<string | null>(null);
  const currentSongs = loadedPlaylistId === id ? songs : EMPTY_SONGS;
  const loading = isValidPlaylistId && loadedPlaylistId !== id && failedPlaylistId !== id;
  const loadError = !isValidPlaylistId || failedPlaylistId === id;
  const [title, setTitle] = useState(name ?? '');
  const [renameOpen, setRenameOpen] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const saveInFlight = useRef(false);

  const playSong = usePlayerStore((s) => s.playSong);
  const setShuffle = usePlayerStore((s) => s.setShuffle);

  const [prevName, setPrevName] = useState(name);
  if (name !== prevName) {
    setPrevName(name);
    setTitle(name ?? '');
  }

  useEffect(() => {
    if (!isValidPlaylistId) return;
    let cancelled = false;
    void (async () => {
      try {
        const data = await getPlaylistSongs(id);
        if (!cancelled) {
          setSongs(data);
          setLoadedPlaylistId(id);
          setFailedPlaylistId(null);
        }
      } catch {
        if (!cancelled) {
          setSongs([]);
          setFailedPlaylistId(id);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, isValidPlaylistId]);

  const handlePlayAll = useCallback(() => {
    if (currentSongs.length === 0) return;
    feedback('impact-light');
    setShuffle(false);
    playSong(currentSongs[0], currentSongs);
  }, [currentSongs, playSong, setShuffle, feedback]);

  const handleShufflePlay = useCallback(() => {
    if (currentSongs.length === 0) return;
    feedback('impact-light');
    setShuffle(true);
    const start = Math.floor(Math.random() * currentSongs.length);
    playSong(currentSongs[start], currentSongs);
  }, [currentSongs, playSong, setShuffle, feedback]);

  const handleRemoveSong = useCallback(
    async (song: Song) => {
      if (!id || !song.id) return;
      feedback('tick');
      await removeSongFromPlaylist(id, song.id);
      setSongs((prev) => prev.filter((s) => s.id !== song.id));
      toast.success(t('playlists.songRemoved', 'Removed from playlist'), song.title);
    },
    [id, feedback, toast, t]
  );

  const saveOrder = useCallback(
    async (order: number[]) => {
      if (saveInFlight.current || order.length !== currentSongs.length) return;
      const next = order.map((i) => currentSongs[i]);
      const ids = next.flatMap((song) => song?.id ? [song.id] : []);
      if (ids.length !== currentSongs.length || next.every((song, i) => song === currentSongs[i])) return;
      saveInFlight.current = true;
      setSavingOrder(true);
      feedback('tick');
      setSongs(next);
      try {
        await reorderPlaylistSongs(id, ids);
      } catch {
        setSongs((current) => current === next ? currentSongs : current);
        toast.error(t('common.error'), t('playlists.reorderError', "Couldn't save the new order"));
      } finally {
        saveInFlight.current = false;
        setSavingOrder(false);
      }
    },
    [currentSongs, id, feedback, toast, t]
  );

  const handleDragEnd = (positions: Positions) => {
    void saveOrder(Object.entries(positions).sort((a, b) => a[1] - b[1]).map(([i]) => Number(i)));
  };

  const handleRename = (value: string) => {
    if (!id || value === title) return;
    renamePlaylist(id, value)
      .then(() => {
        setTitle(value);
        toast.success(t('playlists.renamed', 'Playlist renamed'), value);
      })
      .catch(() => {
        toast.error(t('common.error'), t('playlists.renameError', "Couldn't rename the playlist"));
      });
  };

  const confirmDelete = useCallback(async () => {
    if (!id) return;
    feedback('success');
    await deletePlaylist(id);
    router.back();
  }, [id, feedback]);

  const renderReorderRow = ({ item, index }: { item: Song; index: number }) => (
    <View
      style={[styles.reorderRow, { borderColor: border }]}
      accessible
      accessibilityLabel={item.title}
      accessibilityState={{ disabled: savingOrder }}
      accessibilityActions={savingOrder ? [] : [
        ...(index > 0 ? [{ name: 'moveUp', label: t('queue.moveUp', 'Move up') }] : []),
        ...(index < currentSongs.length - 1 ? [{ name: 'moveDown', label: t('queue.moveDown', 'Move down') }] : []),
      ]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (actionName !== 'moveUp' && actionName !== 'moveDown') return;
        const target = index + (actionName === 'moveUp' ? -1 : 1);
        if (target < 0 || target >= currentSongs.length) return;
        const order = currentSongs.map((_, position) => position);
        order.splice(index, 1);
        order.splice(target, 0, index);
        void saveOrder(order);
      }}
    >
      {item.coverArt ? (
        <Image
          source={{ uri: item.coverArt }}
          style={styles.reorderCover}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
      ) : (
        <View
          style={[
            styles.reorderCover,
            styles.reorderCoverPlaceholder,
            { backgroundColor: `${primary}1A` },
          ]}
        >
          <Music size={16} color={primary} />
        </View>
      )}
      <View style={styles.reorderInfo}>
        <Text variant="caption" numberOfLines={1} style={{ color: foreground, fontWeight: '600' }}>
          {item.title}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
          {item.artist}
        </Text>
      </View>
      <ArrowUpDown size={18} color={muted} />
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <BackButton
          onPress={() => router.back()}
          accessibilityLabel={t('common.back')}
        />

        <Text
          variant="subtitle"
          style={[styles.headerTitle, { color: foreground }]}
          numberOfLines={1}
        >
          {title || t('playlists.title')}
        </Text>

        {typeof id === 'string' && /^(u-)?[1-9]\d{0,9}$/.test(id) && (
          <ShareButton
            content={createEntityShareContent(
              { title: title || t('playlists.title'), url: createPlaylistShareUrl(id) },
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
        )}

        {isUserPlaylist && (
          <>
            <TouchableOpacity
              onPress={() => setRenameOpen(true)}
              style={styles.headerButton}
              accessibilityRole="button"
              accessibilityLabel={t('playlists.rename', 'Rename playlist')}
            >
              <Pencil size={20} color={muted} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                feedback('warning');
                deleteDialog.open();
              }}
              style={styles.headerButton}
              accessibilityRole="button"
              accessibilityLabel={t('queue.deleteTitle')}
            >
              <Trash size={20} color={destructive} />
            </TouchableOpacity>
          </>
        )}
      </View>

      <View style={styles.stats}>
        <Text variant="caption" style={{ color: muted }}>
          {`${currentSongs.length} ${t('common.songs')}`}
        </Text>
        {isUserPlaylist && currentSongs.length > 1 && (
          <TouchableOpacity
            onPress={() => {
              feedback('selection');
              setIsReordering((v) => !v);
            }}
            style={[
              styles.reorderToggle,
              { borderColor: isReordering ? primary : border },
              isReordering && { backgroundColor: `${primary}1A` },
            ]}
            accessibilityRole="button"
            disabled={savingOrder}
            accessibilityState={{ selected: isReordering, disabled: savingOrder }}
            accessibilityLabel={t('playlists.reorder', 'Reorder playlist')}
          >
            <ArrowUpDown size={16} color={isReordering ? primary : muted} />
          </TouchableOpacity>
        )}
      </View>

      {currentSongs.length > 0 && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: primary }]}
            onPress={handlePlayAll}
            accessibilityRole="button"
            accessibilityLabel={t('common.playAll')}
          >
            <Play size={18} color={primaryForeground} fill={primaryForeground} />
            <Text style={[styles.actionText, { color: primaryForeground }]}>
              {t('common.playAll')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: card, borderColor: border, borderWidth: 1 }]}
            onPress={handleShufflePlay}
            accessibilityRole="button"
            accessibilityLabel={t('playlists.shufflePlay', 'Shuffle play')}
          >
            <Shuffle size={18} color={primary} />
            <Text style={[styles.actionText, { color: foreground }]}>
              {t('playlists.shufflePlay', 'Shuffle')}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : loadError ? (
        <EmptyState
          icon={<Music size={18} color={primary} />}
          title={t('playlists.unavailable', 'This playlist is unavailable.')}
          style={{ flex: 1 }}
        />
      ) : currentSongs.length === 0 ? (
        <EmptyState
          icon={<Music size={18} color={primary} />}
          title={t('playlists.noSongs', 'This playlist has no songs yet.')}
          style={{ flex: 1 }}
        />
      ) : isReordering ? (
        <SortableList
          data={currentSongs}
          listItemHeight={REORDER_SLOT_HEIGHT}
          onDragEnd={handleDragEnd}
          disabled={savingOrder}
          bottomPadding={contentBottomPadding}
          contentContainerStyle={styles.reorderList}
          showsVerticalScrollIndicator={false}
          backgroundItem={
            <View
              style={[
                styles.dragSlot,
                { backgroundColor: `${primary}14`, borderColor: `${primary}33` },
              ]}
            />
          }
          renderItem={renderReorderRow}
        />
      ) : (
        <MusicList
          songs={currentSongs}
          showIndex
          showDuration={false}
          showArtist
          onScroll={onScrollWorklet}
          onRemoveSong={isUserPlaylist ? (song) => void handleRemoveSong(song) : undefined}
          removeSongLabel={t('playlists.removeSong', 'Remove from playlist')}
          contentContainerStyle={{ paddingBottom: contentBottomPadding }}
        />
      )}

      <PromptDialog
        isVisible={renameOpen}
        onClose={() => setRenameOpen(false)}
        title={t('playlists.rename', 'Rename playlist')}
        description={title}
        placeholder={t('playlists.newName', 'Playlist name')}
        initialValue={title}
        confirmText={t('common.save', 'Save')}
        cancelText={t('common.cancel')}
        requiredError={t('playlists.nameRequired', 'Playlist name is required')}
        onSubmit={handleRename}
      />

      <AlertDialog
        isVisible={deleteDialog.isVisible}
        onClose={deleteDialog.close}
        title={t('queue.deleteTitle')}
        description={
          title ? `${t('queue.deleteMsg')} ("${title}")` : t('queue.deleteMsg')
        }
        confirmText={t('queue.deleteConfirm')}
        cancelText={t('common.cancel')}
        onConfirm={() => void confirmDelete()}
        onCancel={deleteDialog.close}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  headerButton: {
    width: TOUCH_TARGET - 4,
    height: TOUCH_TARGET - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: 'bold' },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md + SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  reorderToggle: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md + SPACING.xs,
    paddingBottom: SPACING.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    height: 48,
    borderRadius: RADIUS.xxl,
  },
  actionText: { fontSize: 15, fontWeight: '700' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  reorderList: {
    paddingHorizontal: SPACING.md + SPACING.xs,
  },
  reorderRow: {
    height: REORDER_SLOT_HEIGHT - 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    // Bottom margin = the 10px gap to the next slot (80px pitch total).
    marginBottom: 10,
  },
  dragSlot: {
    width: '100%',
    height: REORDER_SLOT_HEIGHT - 10,
    marginBottom: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  reorderCover: { width: 44, height: 44, borderRadius: RADIUS.sm },
  reorderCoverPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  reorderInfo: { flex: 1, gap: 2 },
});
