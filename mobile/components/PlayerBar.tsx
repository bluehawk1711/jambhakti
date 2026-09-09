import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { getAudioService } from '@/lib/player/useAudioService';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Button } from '@/components/ui/button';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Pressable, StyleSheet } from 'react-native';
import { Play, Pause, Music } from 'lucide-react-native';

export function PlayerBar() {
  const router = useRouter();
  const track = usePlayerStore((s) => s.queue.tracks[s.queue.currentIndex] || null);
  const playback = usePlayerStore((s) => s.playback);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);

  const card = useColor('card');
  const foreground = useColor('foreground');
  const muted = useColor('muted');
  const primary = useColor('primary');

  if (!track) return null;

  const handlePress = () => {
    router.push('/player');
  };

  const handlePlayPause = () => {
    const store = usePlayerStore.getState();
    const newState = store.playback.state === 'playing' ? 'paused' : 'playing';
    togglePlayPause();
    
    if (newState === 'playing') {
      getAudioService().play();
    } else {
      getAudioService().pause();
    }
  };

  const progress = playback.duration > 0 ? playback.position / playback.duration : 0;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        { backgroundColor: card, opacity: pressed ? 0.9 : 1 },
      ]}
      onPress={handlePress}
    >
      <View style={[styles.progressBar, { backgroundColor: 'rgba(128,128,128,0.2)' }]}>
        <View
          style={[
            styles.progressFill,
            { width: `${progress * 100}%`, backgroundColor: primary },
          ]}
        />
      </View>

      <View style={styles.content}>
        {track.coverArt ? (
          <Image source={{ uri: track.coverArt }} style={styles.cover} contentFit="cover" />
        ) : (
          <View style={[styles.cover, styles.coverPlaceholder]}>
            <Music size={20} color={muted} />
          </View>
        )}

        <View style={styles.info}>
          <Text
            variant="caption"
            numberOfLines={1}
            style={{ color: foreground, fontWeight: '600' }}
          >
            {track.title}
          </Text>
          <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
            {track.artist}
          </Text>
        </View>

        <Button
          size="icon"
          variant="ghost"
          onPress={handlePlayPause}
          style={styles.playButton}
        >
          {playback.state === 'playing' ? (
            <Pause size={20} color={primary} />
          ) : (
            <Play size={20} color={primary} />
          )}
        </Button>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 80,
    left: 16,
    right: 16,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  progressBar: {
    height: 2,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    gap: 12,
  },
  cover: { width: 44, height: 44, borderRadius: 8 },
  coverPlaceholder: {
    backgroundColor: 'rgba(128,128,128,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: { flex: 1, gap: 2 },
  playButton: { width: 40, height: 40 },
});