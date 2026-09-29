import { usePlayerStore, addToQueue, playNext } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import { FolderPlus, ListPlus, Music, Play, X } from 'lucide-react-native';
import React, { useState, useCallback } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
} from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';
import { useHaptics, triggerHaptic } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { SongContextMenu } from '@/components/SongContextMenu';
import { MusicListItem } from '@/components/MusicListItem';
import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { useToggleFavorite } from '@/lib/api/queries';

interface MusicListProps {
  songs: Song[];
  onSongPress?: (song: Song, index: number) => void;
  onSongLongPress?: (song: Song, index: number) => void;
  /** Contextual removal — shows "Remove from playlist/queue" in the song menu. */
  onRemoveSong?: (song: Song, index: number) => void;
  removeSongLabel?: string;
  showIndex?: boolean;
  showDuration?: boolean;
  showArtist?: boolean;
  showAlbum?: boolean;
  listStyle?: ViewStyle;
  contentContainerStyle?: StyleProp<ViewStyle>;
  ListHeaderComponent?: React.ReactElement;
  ListEmptyComponent?: React.ReactElement;
  onEndReached?: () => void;
  onEndReachedThreshold?: number;
  ListFooterComponent?: React.ReactElement;
  /** Set true when rendered inside a ScrollView — avoids nested VirtualizedList warning. */
  nestedInScroll?: boolean;
  /** Reanimated scroll worklet for UI-thread scroll syncing (e.g. tab bar hiding). */
  onScroll?: (event: { contentOffset: { y: number } }) => void;
}

export function MusicList({
  songs,
  onSongPress,
  onSongLongPress,
  onRemoveSong,
  removeSongLabel,
  showIndex = false,
  showDuration = true,
  showArtist = true,
  showAlbum = false,
  listStyle,
  contentContainerStyle,
  ListHeaderComponent,
  ListEmptyComponent,
  onEndReached,
  onEndReachedThreshold = 0.5,
  ListFooterComponent,
  nestedInScroll = false,
  onScroll,
}: MusicListProps) {
  const [selectedSongs, setSelectedSongs] = useState<Set<string>>(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [contextMenuSong, setContextMenuSong] = useState<Song | null>(null);
  const [playlistTargets, setPlaylistTargets] = useState<Song[]>([]);
  const [showAddToPlaylist, setShowAddToPlaylist] = useState(false);
  const playSong = usePlayerStore((s) => s.playSong);
  const toggleFavorite = useToggleFavorite();
  const { t } = useTranslation();
  const feedback = useHaptics();
  // Optional UI-thread scroll sync (e.g. tab bar hiding) — caller passes a worklet.
  const scrollHandler = useAnimatedScrollHandler((event) => {
    onScroll?.(event);
  });

  const foreground = useColor('foreground');
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const mutedForeground = useColor('mutedForeground');

  const toggleSelect = useCallback((songId: string) => {
    setSelectedSongs((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(songId)) {
        newSet.delete(songId);
      } else {
        newSet.add(songId);
      }
      if (newSet.size === 0) {
        setIsSelectMode(false);
      }
      return newSet;
    });
  }, []);

  const handleSongPress = useCallback(
    (song: Song, index: number) => {
      if (isSelectMode && song.id) {
        toggleSelect(song.id);
      } else if (onSongPress) {
        // Custom handler replaces default playback — never both (double-play trap).
        onSongPress(song, index);
      } else {
        playSong(song, songs);
      }
    },
    [isSelectMode, onSongPress, playSong, songs, toggleSelect]
  );

  const handleSongLongPress = useCallback(
    (song: Song, index: number) => {
      if (!isSelectMode && song.id) {
        triggerHaptic('impact-medium');
        setIsSelectMode(true);
        setSelectedSongs(new Set([song.id]));
      }
      onSongLongPress?.(song, index);
    },
    [isSelectMode, onSongLongPress]
  );

  const selectAll = useCallback(() => {
    feedback('selection');
    if (selectedSongs.size === songs.length) {
      setSelectedSongs(new Set());
      setIsSelectMode(false);
    } else {
      const validIds = songs.filter((s) => s.id).map((s) => s.id as string);
      setSelectedSongs(new Set(validIds));
    }
  }, [selectedSongs.size, songs, feedback]);

  const clearSelection = useCallback(() => {
    feedback('selection');
    setSelectedSongs(new Set());
    setIsSelectMode(false);
  }, [feedback]);

  const selectedSongList = useCallback(
    () => songs.filter((s) => s.id && selectedSongs.has(s.id)),
    [songs, selectedSongs]
  );

  const playSelected = useCallback(() => {
    const list = selectedSongList();
    if (list.length > 0) {
      feedback('impact-light');
      playSong(list[0], list);
      clearSelection();
    }
  }, [selectedSongList, playSong, clearSelection, feedback]);

  const queueSelected = useCallback(() => {
    const list = selectedSongList();
    if (list.length > 0) {
      feedback('tick');
      addToQueue(list);
      clearSelection();
    }
  }, [selectedSongList, clearSelection, feedback]);

  const playlistSelected = useCallback(() => {
    const list = selectedSongList();
    if (list.length === 0) return;
    feedback('tick');
    setPlaylistTargets(list);
    setShowAddToPlaylist(true);
  }, [selectedSongList, feedback]);

  const handleSelect = useCallback(
    (song: Song) => {
      if (song.id) toggleSelect(song.id);
    },
    [toggleSelect]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: Song; index: number }) => (
      <MusicListItem
        song={item}
        index={index}
        isSelected={item.id ? selectedSongs.has(item.id) : false}
        isSelectMode={isSelectMode}
        onPress={handleSongPress}
        onLongPress={handleSongLongPress}
        onSelect={handleSelect}
        onMorePress={setContextMenuSong}
        showIndex={showIndex}
        showDuration={showDuration}
        showArtist={showArtist}
        showAlbum={showAlbum}
      />
    ),
    [
      selectedSongs,
      isSelectMode,
      handleSongPress,
      handleSongLongPress,
      handleSelect,
      setContextMenuSong,
      showIndex,
      showDuration,
      showArtist,
      showAlbum,
    ]
  );

  const keyExtractor = useCallback((item: Song) => item.id || item.uri, []);

  const ListEmpty = ListEmptyComponent || (
    <View style={styles.emptyContainer}>
      <Music size={48} color={mutedForeground} />
      <Text style={[styles.emptyText, { color: mutedForeground }]}>{t('musicList.noSongs')}</Text>
    </View>
  );

  return (
    <View style={[styles.container, listStyle]}>
      {nestedInScroll ? (
        // Plain View + map: FlatList inside a parent ScrollView triggers the
        // nested VirtualizedList warning and breaks virtualization anyway.
        <View style={[styles.listContent, contentContainerStyle]}>
          {ListHeaderComponent}
          {songs.length === 0
            ? ListEmpty
            : songs.map((song, index) => (
                <View key={keyExtractor(song)}>{renderItem({ item: song, index })}</View>
              ))}
          {ListFooterComponent}
        </View>
      ) : (
        <Animated.FlatList
          data={songs}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={[
            styles.listContent,
            contentContainerStyle,
            // Keep the first rows clear of the floating selection bar.
            isSelectMode && { paddingTop: 60 },
          ]}
          ListHeaderComponent={ListHeaderComponent}
          ListEmptyComponent={ListEmpty}
          ListFooterComponent={ListFooterComponent}
          onEndReached={onEndReached}
          onEndReachedThreshold={onEndReachedThreshold}
          showsVerticalScrollIndicator={false}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
        />
      )}

      {/* Selection bar AFTER the list: paints on top without relying on
          zIndex (Android ignores zIndex between siblings with overflow). */}
      {isSelectMode && (
        <View
          style={[
            styles.selectionHeader,
            styles.selectionHeaderOverlay,
            { backgroundColor: card, borderBottomColor: border },
          ]}
        >
          <TouchableOpacity
            onPress={clearSelection}
            style={[styles.selectionButton, { backgroundColor: border }]}
            accessibilityRole="button"
            accessibilityLabel={t('musicList.clearSelection')}
          >
            <X size={20} color={foreground} />
          </TouchableOpacity>
          <Text style={[styles.selectionCount, { color: foreground }]}>
            {t('musicList.selected').replace('{count}', String(selectedSongs.size))}
          </Text>
          <View style={styles.selectionActions}>
            <TouchableOpacity
              onPress={selectAll}
              style={[styles.selectionActionButton, { backgroundColor: border }]}
              accessibilityRole="button"
              accessibilityLabel={
                selectedSongs.size === songs.length
                  ? t('musicList.deselectAll')
                  : t('musicList.selectAll')
              }
            >
              <Text style={[styles.selectionActionText, { color: foreground }]}>
                {selectedSongs.size === songs.length
                  ? t('musicList.deselectAll')
                  : t('musicList.selectAll')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={queueSelected}
              style={[styles.selectionActionButton, { backgroundColor: border }]}
              accessibilityRole="button"
              accessibilityLabel={t('musicList.addToQueue', 'Add to queue')}
            >
              <ListPlus size={16} color={foreground} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={playlistSelected}
              style={[styles.selectionActionButton, { backgroundColor: border }]}
              accessibilityRole="button"
              accessibilityLabel={t('contextMenu.addToPlaylist')}
            >
              <FolderPlus size={16} color={foreground} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={playSelected}
              style={[styles.playSelectedButton, { backgroundColor: primary }]}
              accessibilityRole="button"
              accessibilityLabel={t('musicList.play')}
            >
              <Play size={16} color={primaryForeground} fill={primaryForeground} />
              <Text style={[styles.playSelectedText, { color: primaryForeground }]}>
                {t('musicList.play')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <SongContextMenu
        song={contextMenuSong}
        visible={!!contextMenuSong}
        onClose={() => setContextMenuSong(null)}
        onAddToQueue={() => {
          if (contextMenuSong) {
            feedback('tick');
            addToQueue([contextMenuSong]);
          }
        }}
        onPlayNext={() => {
          if (contextMenuSong) {
            feedback('tick');
            playNext([contextMenuSong]);
          }
        }}
        onToggleFavorite={() => {
          if (contextMenuSong) {
            feedback('selection');
            // Optimistic: the cached lists flip instantly, roll back on failure,
            // and the player queue's flag is synced by the mutation.
            toggleFavorite.mutate(contextMenuSong);
          }
        }}
        onAddToPlaylist={() => {
          if (contextMenuSong) {
            feedback('tick');
            setPlaylistTargets([contextMenuSong]);
            setShowAddToPlaylist(true);
          }
        }}
        onRemove={
          onRemoveSong && contextMenuSong
            ? () => onRemoveSong(contextMenuSong, songs.indexOf(contextMenuSong))
            : undefined
        }
        removeLabel={removeSongLabel}
      />

      <AddToPlaylistSheet
        visible={showAddToPlaylist}
        songs={playlistTargets}
        onClose={() => setShowAddToPlaylist(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 20,
  },
  selectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  selectionHeaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    elevation: 8,
  },
  selectionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionCount: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
  },
  selectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selectionActionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  selectionActionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  playSelectedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  playSelectedText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
  },
});
