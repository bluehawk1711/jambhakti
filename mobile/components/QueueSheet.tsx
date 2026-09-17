import React from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { playbackController } from '@/lib/player/playbackController';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useColor } from '@/hooks/useColor';
import type { QueueItem } from '@/lib/store/slices/queueSlice';

export function QueueSheet() {
  const queue = usePlayerStore((s) => s.queue);
  const playback = usePlayerStore((s) => s.playback);

  const foreground = useColor('foreground');
  const muted = useColor('muted');
  const primary = useColor('primary');
  const card = useColor('card');
  const destructive = useColor('destructive');

  const renderTrack = ({ item, index }: { item: QueueItem; index: number }) => {
    const isCurrentTrack = index === queue.currentIndex;

    return (
      <Pressable
        style={[
          styles.trackItem,
          { backgroundColor: isCurrentTrack ? 'rgba(255,107,0,0.1)' : 'transparent' },
        ]}
        onPress={() => playbackController.jumpTo(index)}
      >
        {item.coverArt ? (
          <Image source={{ uri: item.coverArt }} style={styles.trackCover} contentFit="cover" />
        ) : (
          <View style={[styles.trackCover, styles.trackCoverPlaceholder]}>
            <Ionicons name="musical-notes" size={16} color={muted} />
          </View>
        )}

        <View style={styles.trackInfo}>
          <Text
            variant="caption"
            numberOfLines={1}
            style={{
              color: isCurrentTrack ? primary : foreground,
              fontWeight: isCurrentTrack ? '600' : '400',
            }}
          >
            {item.title}
          </Text>
          <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
            {item.artist}
          </Text>
        </View>

        {isCurrentTrack && playback.state === 'playing' && (
          <Ionicons name="volume-high" size={16} color={primary} />
        )}

        <Pressable
          onPress={() => usePlayerStore.getState().removeFromQueue(index)}
          style={styles.removeButton}
        >
          <Ionicons name="close" size={16} color={muted} />
        </Pressable>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: card }]}>
      <View style={styles.header}>
        <Text variant="body" style={{ color: foreground, fontWeight: '600' }}>
          Queue ({queue.tracks.length})
        </Text>
        {queue.tracks.length > 0 && (
          <Button variant="ghost" size="sm" onPress={() => usePlayerStore.getState().clearQueue()}>
            <Text variant="caption" style={{ color: destructive }}>Clear</Text>
          </Button>
        )}
      </View>

      <FlatList
        data={queue.tracks}
        keyExtractor={(item) => item.id}
        renderItem={renderTrack}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="list-outline" size={48} color={muted} />
            <Text variant="caption" style={{ color: muted, marginTop: 8 }}>
              Queue is empty
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  list: {
    paddingBottom: 20,
  },
  trackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 12,
  },
  trackCover: {
    width: 40,
    height: 40,
    borderRadius: 6,
  },
  trackCoverPlaceholder: {
    backgroundColor: 'rgba(128,128,128,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackInfo: {
    flex: 1,
    gap: 2,
  },
  removeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
  },
});
