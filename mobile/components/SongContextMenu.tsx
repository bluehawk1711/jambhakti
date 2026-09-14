import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColor } from '@/hooks/useColor';
import { Song } from '@/types/song';

interface SongContextMenuProps {
  song: Song;
  visible: boolean;
  onClose: () => void;
  onAddToQueue: () => void;
  onPlayNext: () => void;
  onAddToPlaylist: () => void;
  onToggleFavorite: () => void;
  onReport: () => void;
}

export function SongContextMenu({
  song,
  visible,
  onClose,
  onAddToQueue,
  onPlayNext,
  onAddToPlaylist,
  onToggleFavorite,
  onReport,
}: SongContextMenuProps) {
  const card = useColor('card');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const border = useColor('border');
  const primary = useColor('primary');
  const destructive = useColor('destructive');

  if (!visible) return null;

  const items = [
    {
      icon: 'play-outline' as const,
      label: 'Play Next',
      color: primary,
      onPress: () => { onPlayNext(); onClose(); },
    },
    {
      icon: 'list-outline' as const,
      label: 'Add to Queue',
      color: foreground,
      onPress: () => { onAddToQueue(); onClose(); },
    },
    {
      icon: 'heart-outline' as const,
      label: song.isFavorite ? 'Remove from Favorites' : 'Add to Favorites',
      color: song.isFavorite ? destructive : foreground,
      onPress: () => { onToggleFavorite(); onClose(); },
    },
    {
      icon: 'folder-outline' as const,
      label: 'Add to Playlist',
      color: foreground,
      onPress: () => { onAddToPlaylist(); onClose(); },
    },
    {
      icon: 'flag-outline' as const,
      label: 'Report',
      color: destructive,
      onPress: () => { onReport(); onClose(); },
    },
  ];

  return (
    <>
      <TouchableOpacity style={styles.overlay} onPress={onClose} activeOpacity={1} />
      <View style={[styles.container, { backgroundColor: card, borderColor: border }]}>
        {/* Song Info Header */}
        <View style={styles.header}>
          <View style={[styles.songIcon, { backgroundColor: primary + '20' }]}>
            <Ionicons name="musical-notes" size={20} color={primary} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.songTitle, { color: foreground }]} numberOfLines={1}>
              {song.title}
            </Text>
            <Text style={[styles.songArtist, { color: muted }]} numberOfLines={1}>
              {song.artist}
            </Text>
          </View>
        </View>

        {/* Menu Items */}
        <View style={[styles.divider, { backgroundColor: border }]} />
        {items.map((item, index) => (
          <TouchableOpacity
            key={item.label}
            style={[
              styles.menuItem,
              index === items.length - 1 && styles.lastItem,
            ]}
            onPress={item.onPress}
          >
            <Ionicons name={item.icon} size={22} color={item.color} />
            <Text style={[styles.menuLabel, { color: item.color }]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 100,
  },
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
    zIndex: 101,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  songIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  songTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  songArtist: {
    fontSize: 13,
    marginTop: 2,
  },
  divider: {
    height: 1,
    marginHorizontal: 20,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
  },
  lastItem: {},
  menuLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
});
