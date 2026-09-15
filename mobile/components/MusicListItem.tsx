import { Ionicons } from '@expo/vector-icons';
import { Song } from '@/types/song';
import React, { useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useColor } from '@/hooks/useColor';

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export interface MusicListItemProps {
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

export function MusicListItem({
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
  const primary = useColor('primary');
  const mutedForeground = useColor('mutedForeground');

  const handlePressIn = () => {
    Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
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

        {showIndex && !isSelectMode ? (
          <Text style={[styles.index, { color: mutedForeground }]}>{index + 1}</Text>
        ) : null}

        <View style={styles.albumArtContainer}>
          {song.coverArt ? (
            <View style={styles.albumArt}>
              <Image source={{ uri: song.coverArt }} style={styles.albumArtImage} contentFit="cover" />
            </View>
          ) : (
            <View style={[styles.albumArt, { backgroundColor: card, alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="musical-notes" size={20} color={mutedForeground} />
            </View>
          )}
        </View>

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
                {' '}{song.album}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.rightSection}>
          {showDuration && song.duration ? (
            <Text style={[styles.duration, { color: mutedForeground }]}>
              {formatDuration(song.duration)}
            </Text>
          ) : null}
          {showPlayCount ? (
            <Text style={[styles.playCount, { color: mutedForeground }]}>
              {(hashString(song.id || '') % 500 + 1)}K
            </Text>
          ) : null}
          <TouchableOpacity style={styles.moreButton} onPress={onMorePress}>
            <Ionicons name="ellipsis-horizontal" size={16} color={mutedForeground} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  itemSelected: { backgroundColor: '#FF6B0010' },
  checkbox: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  checkboxInner: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  index: { width: 24, textAlign: 'center', fontSize: 14 },
  albumArtContainer: { width: 48, height: 48 },
  albumArt: { width: 48, height: 48, borderRadius: 8, overflow: 'hidden' },
  albumArtImage: { width: '100%', height: '100%' },
  songInfo: { flex: 1, gap: 2 },
  songTitle: { fontSize: 15, fontWeight: '500' },
  songMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  songArtist: { fontSize: 13 },
  songAlbum: { fontSize: 12 },
  rightSection: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  duration: { fontSize: 12 },
  playCount: { fontSize: 12 },
  moreButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
