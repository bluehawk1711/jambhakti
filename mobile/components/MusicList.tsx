import { Ionicons } from '@expo/vector-icons';
import { usePlayerStore, addToQueue, playNext } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import React, { useState, useCallback, useRef } from 'react';
import {
  Animated,
  FlatList,
  GestureResponderEvent,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useColor } from '@/hooks/useColor';
import { SongContextMenu } from '@/components/SongContextMenu';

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
}

interface MusicListItemProps {
  song: Song;
  index: number;
  isSelected: boolean;
  isSelectMode: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onSelect: () => void;
  onMorePress: () => void;
  showIndex?: boolean;
  showPlayCount?: boolean;
  showDuration?: boolean;
  showArtist?: boolean;
  showAlbum?: boolean;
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

  const handleSongPress = useCallback(
    (song: Song, index: number) => {
      if (isSelectMode && song.id) {
        toggleSelect(song.id);
      } else {
        onSongPress?.(song, index) || playSong(song, songs);
      }
    },
    [isSelectMode, onSongPress, playSong, songs]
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

function MusicListItem({
  song,
  index,
  isSelected,
  isSelectMode,
  onPress,
  onLongPress,
  onSelect,
  onMorePress,
  showIndex,
  showPlayCount,
  showDuration,
  showArtist,
  showAlbum,
}: MusicListItemProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const foreground = useColor('foreground');
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const mutedForeground = useColor('mutedForeground');

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={[styles.itemContainer, isSelected && styles.itemSelected]}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.8}
      >
        {/* Selection Checkbox */}
        {isSelectMode && (
          <TouchableOpacity onPress={onSelect} style={styles.checkbox}>
            <View
              style={[
                styles.checkboxInner,
                {
                  borderColor: isSelected ? primary : mutedForeground,
                  backgroundColor: isSelected ? primary : 'transparent',
                },
              ]}
            >
              {isSelected && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
            </View>
          </TouchableOpacity>
        )}

        {/* Index or Play Icon */}
        {showIndex && !isSelectMode ? (
          <Text style={[styles.index, { color: mutedForeground }]}>{index + 1}</Text>
        ) : null}

        {/* Album Art */}
        <View style={styles.albumArtContainer}>
          {song.coverArt ? (
            <View style={styles.albumArt}>
              <Image
                source={{ uri: song.coverArt }}
                style={styles.albumArtImage}
                resizeMode="cover"
              />
            </View>
          ) : (
            <View style={[styles.albumArt, { backgroundColor: card, alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="musical-notes" size={20} color={mutedForeground} />
            </View>
          )}
        </View>

        {/* Song Info */}
        <View style={styles.songInfo}>
          <Text style={[styles.songTitle, { color: foreground }]} numberOfLines={1}>
            {song.title}
          </Text>
          <View style={styles.songMeta}>
            {showArtist && (
              <Text style={[styles.songArtist, { color: mutedForeground }]} numberOfLines={1}>
                {song.artist}
              </Text>
            )}
            {showAlbum && song.album && (
              <Text style={[styles.songAlbum, { color: mutedForeground }]} numberOfLines={1}>
                • {song.album}
              </Text>
            )}
          </View>
        </View>

        {/* Right Side */}
        <View style={styles.rightSection}>
          {showDuration && song.duration && (
            <Text style={[styles.duration, { color: mutedForeground }]}>
              {formatDuration(song.duration)}
            </Text>
          )}
          {showPlayCount && (
            <Text style={[styles.playCount, { color: mutedForeground }]}>
              {((song as any).total_views ?? song.id?.charCodeAt(0) ?? 0) % 999 + 1}K
            </Text>
          )}
          <TouchableOpacity style={styles.moreButton} onPress={onMorePress}>
            <Ionicons name="ellipsis-horizontal" size={16} color={mutedForeground} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Animated.View>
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
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  itemSelected: {
    backgroundColor: '#FF6B0010',
  },
  checkbox: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxInner: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  index: {
    width: 24,
    fontSize: 14,
    textAlign: 'center',
  },
  albumArtContainer: {
    position: 'relative',
  },
  albumArt: {
    width: 52,
    height: 52,
    borderRadius: 8,
    overflow: 'hidden',
  },
  albumArtImage: {
    width: '100%',
    height: '100%',
  },
  songInfo: {
    flex: 1,
    gap: 4,
  },
  songTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  songMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  songArtist: {
    fontSize: 13,
  },
  songAlbum: {
    fontSize: 13,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  duration: {
    fontSize: 12,
  },
  playCount: {
    fontSize: 12,
  },
  moreButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
  },
});
