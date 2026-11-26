import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeIn, useAnimatedScrollHandler } from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTabBarScrollSync } from '@/hooks/useTabBarScrollSync';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';
import { useToast } from '@/components/ui/toast';
import {
  getAllPlaylists,
  createPlaylist,
  deletePlaylist,
  renamePlaylist,
  type PlaylistRow,
} from '@/lib/api/userPlaylists';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useTranslation } from '@/lib/i18n';
import { AlertDialog, useAlertDialog } from '@/components/ui/alert-dialog';
import { PromptDialog } from '@/components/ui/prompt-dialog';
import { ListMusic, Pencil, Plus, Trash } from 'lucide-react-native';

export default function PlaylistsScreen() {
  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const border = useColor('border');
  const destructive = useColor('destructive');
  const { t } = useTranslation();
  const toast = useToast();
  const deleteDialog = useAlertDialog();
  const { onScrollWorklet } = useTabBarScrollSync();
  const { contentBottomPadding } = useTabBarLayout();
  const scrollHandler = useAnimatedScrollHandler((event) => {
    onScrollWorklet(event);
  });

  const [playlists, setPlaylists] = useState<PlaylistRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PlaylistRow | null>(null);
  const [renaming, setRenaming] = useState<PlaylistRow | null>(null);

  const loadPlaylists = useCallback(async () => {
    try {
      setPlaylists(await getAllPlaylists());
    } catch {
      setPlaylists([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPlaylists();
    }, [loadPlaylists])
  );

  /** Dialog callback: create the playlist, refresh the list, confirm via toast. */
  const handleCreate = (name: string) => {
    triggerHaptic('success');
    createPlaylist(name)
      .then((id) => {
        setPlaylists((prev) => [
          {
            id,
            name,
            description: '',
            type: 'user',
            createdAt: Date.now(),
            songCount: 0,
          },
          ...prev,
        ]);
        toast.success(t('playlists.created', 'Playlist created'), name);
      })
      .catch(() => {
        toast.error(t('common.error'), t('playlists.createError', "Couldn't create the playlist"));
      });
  };

  const openRename = (item: PlaylistRow) => {
    setRenaming(item);
  };

  /** Dialog callback: persist the new name and update the row in place. */
  const handleRename = (name: string) => {
    const target = renaming;
    if (!target) return;
    if (name === target.name) return; // unchanged — just close
    triggerHaptic('success');
    renamePlaylist(target.id, name)
      .then(() => {
        setPlaylists((prev) =>
          prev.map((p) => (p.id === target.id ? { ...p, name } : p))
        );
        toast.success(t('playlists.renamed', 'Playlist renamed'), name);
      })
      .catch(() => {
        toast.error(t('common.error'), t('playlists.renameError', "Couldn't rename the playlist"));
      });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    triggerHaptic('warning');
    await deletePlaylist(pendingDelete.id);
    setPlaylists((prev) => prev.filter((p) => p.id !== pendingDelete.id));
    setPendingDelete(null);
    deleteDialog.close();
  };

  const renderPlaylist = ({ item, index }: { item: PlaylistRow; index: number }) => (
    <Animated.View entering={FadeIn.duration(250)} style={styles.item}>
      <TouchableOpacity
        style={[styles.itemContent, { backgroundColor: card, borderColor: border }]}
        onPress={() => {
          triggerHaptic('impact-light');
          router.push({
            pathname: '/(tabs)/(home)/playlists/[id]',
            params: { id: item.id, name: item.name },
          });
        }}
        onLongPress={() => {
          triggerHaptic('selection');
          openRename(item);
        }}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${item.songCount} songs`}
        accessibilityHint={t('playlists.longPressHint', 'Long press to rename')}
      >
        <View style={[styles.itemIconWrap, { backgroundColor: primary }]}>
          <ListMusic size={20} color={primaryForeground} />
        </View>
        <View style={styles.itemInfo}>
          <Text style={[styles.itemName, { color: foreground }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[styles.itemCount, { color: muted }]}>
            {item.songCount} {t('common.songs', 'songs')}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            triggerHaptic('impact-light');
            openRename(item);
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${t('playlists.rename', 'Rename')} ${item.name}`}
        >
          <Pencil size={18} color={muted} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            triggerHaptic('impact-light');
            setPendingDelete(item);
            deleteDialog.open();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${t('common.delete', 'Delete')} ${item.name}`}
        >
          <Trash size={18} color={destructive} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('playlists.myTitle', 'My Playlists')}
        subtitle={t('playlists.mySub', 'Playlists you created')}
        showBack
        showSearch
        right={
          <TouchableOpacity
            style={[styles.addButton, { backgroundColor: primary }]}
            onPress={() => {
              triggerHaptic('impact-light');
              setCreateOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('playlists.create')}
          >
            <Plus size={24} color={primaryForeground} />
          </TouchableOpacity>
        }
      />

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: muted }]}>
            {t('playlists.loading', 'Loading playlists...')}
          </Text>
        </View>
      ) : playlists.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconWrap, { backgroundColor: card, borderColor: `${primary}40` }]}>
            <ListMusic size={56} color={primary} />
          </View>
          <Text style={[styles.emptyTitle, { color: foreground }]}>
            {t('playlists.empty', 'No playlists yet')}
          </Text>
          <Text style={[styles.emptyText, { color: muted }]}>
            {t('playlists.emptySub', 'Create your first playlist to organize songs')}
          </Text>
        </View>
      ) : (
        <Animated.FlatList
          data={playlists}
          keyExtractor={(item) => item.id}
          renderItem={renderPlaylist}
          contentContainerStyle={[styles.listContent, { paddingBottom: contentBottomPadding }]}
          showsVerticalScrollIndicator={false}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
        />
      )}

      <PromptDialog
        isVisible={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('playlists.create', 'New playlist')}
        description={t('playlists.createSub', 'Give your playlist a name.')}
        placeholder={t('playlists.newName', 'Playlist name')}
        confirmText={t('playlists.create', 'Create')}
        cancelText={t('common.cancel')}
        requiredError={t('playlists.nameRequired', 'Playlist name is required')}
        onSubmit={handleCreate}
      />

      <PromptDialog
        isVisible={!!renaming}
        onClose={() => setRenaming(null)}
        title={t('playlists.rename', 'Rename playlist')}
        description={renaming?.name}
        placeholder={t('playlists.newName', 'Playlist name')}
        initialValue={renaming?.name ?? ''}
        confirmText={t('common.save', 'Save')}
        cancelText={t('common.cancel')}
        requiredError={t('playlists.nameRequired', 'Playlist name is required')}
        onSubmit={handleRename}
      />

      <AlertDialog
        isVisible={deleteDialog.isVisible}
        onClose={deleteDialog.close}
        title={t('queue.deleteTitle', 'Delete Playlist')}
        description={
          pendingDelete
            ? `${t('queue.deleteMsg', 'This playlist will be permanently removed.')} ("${pendingDelete.name}")`
            : undefined
        }
        confirmText={t('queue.deleteConfirm', 'Delete')}
        cancelText={t('common.cancel')}
        onConfirm={() => void confirmDelete()}
        onCancel={deleteDialog.close}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  addButton: {
    width: 48, height: 48, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center',
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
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
  listContent: { paddingHorizontal: 20 },
  item: { marginBottom: 10 },
  itemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  itemIconWrap: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: '600' },
  itemCount: { fontSize: 12, marginTop: 2 },
  iconBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
