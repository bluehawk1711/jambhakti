import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, FolderPlus, ListMusic, X } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { useToast } from '@/components/ui/toast';
import { useColor } from '@/hooks/useColor';
import { useHaptics } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { RADIUS, SPACING } from '@/theme/globals';
import {
  addSongsToPlaylist,
  createPlaylist,
  getAllPlaylists,
  type PlaylistRow,
} from '@/lib/api/userPlaylists';
import type { Song } from '@/types/song';

interface AddToPlaylistSheetProps {
  visible: boolean;
  /** Songs to add when a playlist is picked. */
  songs: Song[];
  onClose: () => void;
  /** Fired after a successful add, so the caller can refresh counts. */
  onAdded?: (playlistId: string, playlistName: string, count: number) => void;
}

/**
 * Reusable "add to playlist" bottom sheet. Every song list routes through this
 * instead of each screen inventing its own picker.
 */
export function AddToPlaylistSheet({
  visible,
  songs,
  onClose,
  onAdded,
}: AddToPlaylistSheetProps) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const card = useColor('card');
  const border = useColor('border');
  const { t } = useTranslation();
  const toast = useToast();
  const feedback = useHaptics();

  const [playlists, setPlaylists] = useState<PlaylistRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Reset the inline "new playlist" form on open/close. Adjusting state during
  // render (rather than in an effect) avoids a cascading re-render.
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setIsLoading(true);
    } else {
      setShowCreate(false);
      setNewName('');
    }
  }

  // Load on open. All setState happens in promise continuations, never
  // synchronously in the effect body.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    getAllPlaylists()
      .then((data) => {
        if (!cancelled) setPlaylists(data);
      })
      .catch(() => {
        if (!cancelled) setPlaylists([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const addTo = useCallback(
    async (playlist: PlaylistRow) => {
      if (isSaving) return;
      const usable = songs.filter((s) => s.id);
      if (usable.length === 0) {
        toast.error(t('addToPlaylist.error'), t('addToPlaylist.noSongs'));
        return;
      }

      setIsSaving(true);
      try {
        const count = await addSongsToPlaylist(playlist.id, usable);
        feedback('success');
        toast.success(
          t('addToPlaylist.added', 'Added to playlist'),
          `${count} ${count === 1 ? 'song' : 'songs'} → ${playlist.name}`
        );
        onAdded?.(playlist.id, playlist.name, count);
        onClose();
      } catch {
        feedback('error');
        toast.error(t('common.error'), t('addToPlaylist.error'));
      } finally {
        setIsSaving(false);
      }
    },
    [songs, isSaving, toast, t, feedback, onAdded, onClose]
  );

  const handleCreateAndAdd = useCallback(async () => {
    const name = newName.trim();
    if (!name) return;
    setIsSaving(true);
    try {
      const id = await createPlaylist(name);
      const count = await addSongsToPlaylist(
        id,
        songs.filter((s) => s.id)
      );
      feedback('success');
      toast.success(t('playlists.created', 'Playlist created'), name);
      onAdded?.(id, name, count);
      setNewName('');
      setShowCreate(false);
      onClose();
    } catch {
      feedback('error');
      toast.error(t('common.error'), t('addToPlaylist.error'));
    } finally {
      setIsSaving(false);
    }
  }, [newName, songs, toast, t, feedback, onAdded, onClose]);

  const renderPlaylist = ({ item }: { item: PlaylistRow }) => (
    <Pressable
      onPress={() => void addTo(item)}
      disabled={isSaving}
      style={({ pressed }) => [
        styles.row,
        { borderColor: border },
        pressed && { backgroundColor: `${primary}14` },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${item.songCount} songs`}
    >
      <View style={[styles.rowIcon, { backgroundColor: `${primary}1A` }]}>
        <ListMusic size={18} color={primary} />
      </View>
      <View style={styles.rowInfo}>
        <Text variant="body" numberOfLines={1} style={{ color: foreground, fontWeight: '600' }}>
          {item.name}
        </Text>
        <Text variant="caption" style={{ color: muted }}>
          {item.songCount} {item.songCount === 1 ? 'song' : 'songs'}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeightRatio={0.78}>
      <View style={styles.header}>
        <Text variant="subtitle" style={{ color: foreground, fontWeight: '700' }}>
          {t('addToPlaylist.title', 'Add to playlist')}
        </Text>
        <TouchableOpacity
          onPress={onClose}
          style={styles.closeButton}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <X size={20} color={muted} />
        </TouchableOpacity>
      </View>

        <Text variant="caption" style={[styles.subtitle, { color: muted }]}>
          {songs.length} {songs.length === 1 ? 'song' : 'songs'}{' '}
          {t('addToPlaylist.selected', 'selected')}
        </Text>

        {showCreate ? (
          <View style={styles.createRow}>
            <Input
              placeholder={t('playlists.newName', 'Playlist name')}
              value={newName}
              onChangeText={setNewName}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => void handleCreateAndAdd()}
              rightComponent={
                <TouchableOpacity
                  onPress={() => void handleCreateAndAdd()}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('playlists.create', 'Create playlist')}
                >
                  <Check size={20} color={primary} />
                </TouchableOpacity>
              }
            />
          </View>
        ) : (
          <TouchableOpacity
            onPress={() => {
              feedback('tick');
              setShowCreate(true);
            }}
            style={[styles.newRow, { borderColor: primary }]}
            accessibilityRole="button"
            accessibilityLabel={t('playlists.create', 'Create playlist')}
          >
            <FolderPlus size={20} color={primary} />
            <Text variant="body" style={{ color: primary, fontWeight: '600' }}>
              {t('addToPlaylist.new', 'New playlist')}
            </Text>
          </TouchableOpacity>
        )}

        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={primary} />
          </View>
        ) : playlists.length === 0 ? (
          <View style={styles.center}>
            <Text variant="caption" style={{ color: muted, textAlign: 'center' }}>
              {t('addToPlaylist.empty', 'No playlists yet. Create one above.')}
            </Text>
          </View>
        ) : (
          <FlatList
            data={playlists}
            keyExtractor={(item) => item.id}
            renderItem={renderPlaylist}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        )}

        {isSaving && (
          <View style={[styles.savingBar, { backgroundColor: card }]}>
            <ActivityIndicator size="small" color={primaryForeground} />
          </View>
        )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  createRow: {
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
  },
  newRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    paddingVertical: SPACING.sm + SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  list: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + SPACING.xs,
    paddingVertical: SPACING.sm + SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  center: {
    paddingVertical: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  savingBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
});
