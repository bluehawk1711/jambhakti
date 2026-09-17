import { Ionicons } from '@expo/vector-icons';
import { usePlayerStore, addToQueue, playNext } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import React, { useState, useCallback } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useColor } from '@/hooks/useColor';
import { SongContextMenu } from '@/components/SongContextMenu';
import { MusicListItem } from '@/components/MusicListItem';

interface MusicListProps {
  songs: Song[];
  onSongPress?: (song: Song, index: number) => void;
  onSongLongPress?: (song: Song, index: number) => void;
  showIndex?: boolean;
  showPlayCount?: boolean;
  showDuration?: boolean;
  showArtist?: boolean;
  showAlbum?: boolean;
  listStyle?: ViewStyle;
  contentContainerStyle?: ViewStyle;
  ListHeaderComponent?: React.ReactElement;
  ListEmptyComponent?: React.ReactElement;
  onEndReached?: () => void;
  onEndReachedThreshold?: number;
  ListFooterComponent?: React.ReactElement;
}

export function MusicList({
  songs,
  onSongPress,
  onSongLongPress,
  showIndex = false,
  showPlayCount = false,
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
}: MusicListProps) {
  const [selectedSongs, setSelectedSongs] = useState<Set<string>>(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [contextMenuSong, setContextMenuSong] = useState<Song | null>(null);
  const { playSong } = usePlayerStore();

  const foreground = useColor('foreground');
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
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
        setIsSelectMode(true);
        setSelectedSongs(new Set([song.id]));
      }
      onSongLongPress?.(song, index);
    },
    [isSelectMode, onSongLongPress]
  );

  const selectAll = useCallback(() => {
    if (selectedSongs.size === songs.length) {
      setSelectedSongs(new Set());
      setIsSelectMode(false);
    } else {
      const validIds = songs.filter((s) => s.id).map((s) => s.id as string);
      setSelectedSongs(new Set(validIds));
    }
  }, [selectedSongs.size, songs]);

  const clearSelection = useCallback(() => {
    setSelectedSongs(new Set());
    setIsSelectMode(false);
  }, []);

  const playSelected = useCallback(() => {
    const selectedSongsList = songs.filter((s) => s.id && selectedSongs.has(s.id));
    if (selectedSongsList.length > 0) {
      playSong(selectedSongsList[0], selectedSongsList);
      clearSelection();
    }
  }, [selectedSongs, songs, playSong, clearSelection]);

  const renderItem = useCallback(
    ({ item, index }: { item: Song; index: number }) => (
      <MusicListItem
        song={item}
        index={index}
        isSelected={item.id ? selectedSongs.has(item.id) : false}
        isSelectMode={isSelectMode}
        onPress={() => handleSongPress(item, index)}
        onLongPress={() => handleSongLongPress(item, index)}
        onSelect={() => item.id && toggleSelect(item.id)}
        onMorePress={() => setContextMenuSong(item)}
        showIndex={showIndex}
        showPlayCount={showPlayCount}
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
      toggleSelect,
      setContextMenuSong,
      showIndex,
      showPlayCount,
      showDuration,
      showArtist,
      showAlbum,
    ]
  );

  const keyExtractor = useCallback((item: Song) => item.id || item.uri, []);

  const ListEmpty = ListEmptyComponent || (
    <View style={styles.emptyContainer}>
      <Ionicons name="musical-notes-outline" size={48} color={mutedForeground} />
      <Text style={[styles.emptyText, { color: mutedForeground }]}>No songs found</Text>
    </View>
  );

  return (
    <View style={[styles.container, listStyle]}>
      {/* Selection Header */}
      {isSelectMode && (
        <View
          style={[
            styles.selectionHeader,
            { backgroundColor: card, borderBottomColor: border },
          ]}
        >
          <TouchableOpacity
            onPress={clearSelection}
            style={[styles.selectionButton, { backgroundColor: border }]}
          >
            <Ionicons name="close" size={20} color={foreground} />
          </TouchableOpacity>
          <Text style={[styles.selectionCount, { color: foreground }]}>
            {selectedSongs.size} selected
          </Text>
          <View style={styles.selectionActions}>
            <TouchableOpacity
              onPress={selectAll}
              style={[styles.selectionActionButton, { backgroundColor: border }]}
            >
              <Text style={[styles.selectionActionText, { color: foreground }]}>
                {selectedSongs.size === songs.length ? 'Deselect All' : 'Select All'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={playSelected} style={[styles.playSelectedButton, { backgroundColor: primary }]}>
              <Ionicons name="play" size={16} color="#FFFFFF" />
              <Text style={styles.playSelectedText}>Play</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <FlatList
        data={songs}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={[styles.listContent, contentContainerStyle]}
        ListHeaderComponent={ListHeaderComponent}
        ListEmptyComponent={ListEmpty}
        ListFooterComponent={ListFooterComponent}
        onEndReached={onEndReached}
        onEndReachedThreshold={onEndReachedThreshold}
        showsVerticalScrollIndicator={false}
      />

      <SongContextMenu
        song={contextMenuSong || songs[0]}
        visible={!!contextMenuSong}
        onClose={() => setContextMenuSong(null)}
        onAddToQueue={() => { if (contextMenuSong) addToQueue([contextMenuSong]); }}
        onPlayNext={() => { if (contextMenuSong) playNext([contextMenuSong]); }}
        onAddToPlaylist={() => {}}
        onToggleFavorite={() => {}}
        onReport={() => {}}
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
    color: '#FFFFFF',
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
