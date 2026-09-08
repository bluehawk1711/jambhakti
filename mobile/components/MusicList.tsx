import { Ionicons } from '@expo/vector-icons';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import React, { useState, useCallback, useRef } from 'react';
import {
  Animated,
  FlatList,
  GestureResponderEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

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
  const { playSong } = usePlayerStore();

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
      <Ionicons name="musical-notes-outline" size={48} color="#A0A0A0" />
      <Text style={styles.emptyText}>No songs found</Text>
    </View>
  );

  return (
    <View style={[styles.container, listStyle]}>
      {/* Selection Header */}
      {isSelectMode && (
        <View style={styles.selectionHeader}>
          <TouchableOpacity onPress={clearSelection} style={styles.selectionButton}>
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.selectionCount}>
            {selectedSongs.size} selected
          </Text>
          <View style={styles.selectionActions}>
            <TouchableOpacity onPress={selectAll} style={styles.selectionActionButton}>
              <Text style={styles.selectionActionText}>
                {selectedSongs.size === songs.length ? 'Deselect All' : 'Select All'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={playSelected} style={styles.playSelectedButton}>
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
  showIndex,
  showPlayCount,
  showDuration,
  showArtist,
  showAlbum,
}: MusicListItemProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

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
            <View style={[styles.checkboxInner, isSelected && styles.checkboxSelected]}>
              {isSelected && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
            </View>
          </TouchableOpacity>
        )}

        {/* Index or Play Icon */}
        {showIndex && !isSelectMode ? (
          <Text style={styles.index}>{index + 1}</Text>
        ) : null}

        {/* Album Art */}
        <View style={styles.albumArtContainer}>
          {song.coverArt ? (
            <View style={styles.albumArt}>
              <LinearGradient
                colors={['#FF6B00', '#FF8C33']}
                style={styles.albumArtGradient}
              />
            </View>
          ) : (
            <View style={[styles.albumArt, styles.albumArtPlaceholder]}>
              <Ionicons name="musical-notes" size={20} color="#A0A0A0" />
            </View>
          )}
        </View>

        {/* Song Info */}
        <View style={styles.songInfo}>
          <Text style={styles.songTitle} numberOfLines={1}>
            {song.title}
          </Text>
          <View style={styles.songMeta}>
            {showArtist && (
              <Text style={styles.songArtist} numberOfLines={1}>
                {song.artist}
              </Text>
            )}
            {showAlbum && song.album && (
              <Text style={styles.songAlbum} numberOfLines={1}>
                • {song.album}
              </Text>
            )}
          </View>
        </View>

        {/* Right Side */}
        <View style={styles.rightSection}>
          {showDuration && song.duration && (
            <Text style={styles.duration}>{formatDuration(song.duration)}</Text>
          )}
          {showPlayCount && (
            <Text style={styles.playCount}>
              {Math.floor(Math.random() * 1000)}K
            </Text>
          )}
          <TouchableOpacity style={styles.moreButton}>
            <Ionicons name="ellipsis-horizontal" size={16} color="#A0A0A0" />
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
    backgroundColor: '#1A1A1A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  selectionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionCount: {
    flex: 1,
    color: '#FFFFFF',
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
    backgroundColor: '#2A2A2A',
  },
  selectionActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  },
  playSelectedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#FF6B00',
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
    borderColor: '#A0A0A0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#FF6B00',
    borderColor: '#FF6B00',
  },
  index: {
    width: 24,
    color: '#A0A0A0',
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
  albumArtGradient: {
    flex: 1,
  },
  albumArtPlaceholder: {
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  songInfo: {
    flex: 1,
    gap: 4,
  },
  songTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  songMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  songArtist: {
    fontSize: 13,
    color: '#A0A0A0',
  },
  songAlbum: {
    fontSize: 13,
    color: '#A0A0A0',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  duration: {
    fontSize: 12,
    color: '#A0A0A0',
  },
  playCount: {
    fontSize: 12,
    color: '#A0A0A0',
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
    color: '#A0A0A0',
  },
});
