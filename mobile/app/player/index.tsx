import React, { useRef, useEffect, useState } from 'react';
import {
  Animated,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { useApiStore } from '@/lib/store/useApiStore';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { getAudioService } from '@/lib/player/useAudioService';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useColor } from '@/hooks/useColor';
import { BORDER_RADIUS } from '@/theme/globals';
import { Play, Pause, Music } from 'lucide-react-native';
import { playNext as playNextFunc } from '@/lib/store/usePlayerStore';
import { LyricsDisplay } from '@/components/LyricsDisplay';

const { width } = Dimensions.get('window');
const ALBUM_SIZE = width * 0.7;

export default function PlayerScreen() {
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const card = useColor('card');
  const border = useColor('border');
  const destructive = useColor('destructive');

  const track = usePlayerStore((s) => s.queue.tracks[s.queue.currentIndex] || null);
  const playback = usePlayerStore((s) => s.playback);
  const settings = usePlayerStore((s) => s.settings);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const skipToNext = usePlayerStore((s) => s.skipToNext);
  const skipToPrevious = usePlayerStore((s) => s.skipToPrevious);
  const toggleRepeat = usePlayerStore((s) => s.toggleRepeat);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const setPosition = usePlayerStore((s) => s.setPosition);
  const expoAudioService = getAudioService();
  const toggleFavorite = useApiStore((s) => s.toggleFavorite);
  const userId = useAuthStore((s) => s.userId);

  const [showLyrics, setShowLyrics] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (playback.state === 'playing') {
      Animated.loop(
        Animated.timing(rotation, {
          toValue: 1,
          duration: 20000,
          useNativeDriver: true,
        })
      ).start();
    } else {
      rotation.stopAnimation();
    }
  }, [playback.state, rotation]);

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = playback.duration > 0 ? playback.position / playback.duration : 0;

  const handleSeek = (event: any) => {
    const { locationX } = event.nativeEvent;
    const barWidth = width - 60;
    const percentage = Math.max(0, Math.min(1, locationX / barWidth));
    const newPosition = percentage * playback.duration;
    setPosition(newPosition);
    expoAudioService.seekTo(newPosition);
  };

  const handlePlayPause = () => {
    const store = usePlayerStore.getState();
    const newState = store.playback.state === 'playing' ? 'paused' : 'playing';
    togglePlayPause();
    
    if (newState === 'playing') {
      expoAudioService.play();
    } else {
      expoAudioService.pause();
    }
  };

  const handleNext = () => {
    skipToNext();
    const nextTrack = usePlayerStore.getState().getCurrentTrack();
    if (nextTrack) {
      expoAudioService.load(nextTrack.uri);
      expoAudioService.play();
      expoAudioService.setActiveForLockScreen({
        title: nextTrack.title,
        artist: nextTrack.artist,
        artworkUrl: nextTrack.coverArt,
      });
    }
  };

  const handlePrevious = () => {
    skipToPrevious();
    const prevTrack = usePlayerStore.getState().getCurrentTrack();
    if (prevTrack) {
      expoAudioService.load(prevTrack.uri);
      expoAudioService.play();
      expoAudioService.setActiveForLockScreen({
        title: prevTrack.title,
        artist: prevTrack.artist,
        artworkUrl: prevTrack.coverArt,
      });
    }
  };

  const handleToggleFavorite = () => {
    const current = usePlayerStore.getState().getCurrentTrack();
    if (current && userId) {
      toggleFavorite(current, userId);
    }
  };

  if (!track) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, backgroundColor: card }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.headerButton}>
            <Ionicons name="chevron-down" size={28} color={foreground} />
          </Pressable>
          <Text variant="caption" style={{ color: foreground, fontWeight: '600' }}>
            Now Playing
          </Text>
          <View style={styles.headerButton} />
        </View>
        <View style={styles.emptyContainer}>
          <Music size={48} color={muted} />
          <Text variant="caption" style={{ color: muted, marginTop: 12 }}>
            No song playing
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: card }]}>
      <LinearGradient
        colors={[card, 'rgba(0,0,0,0.8)', card]}
        style={styles.background}
      />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerButton}>
          <Ionicons name="chevron-down" size={28} color={foreground} />
        </Pressable>
        <Text variant="caption" style={{ color: foreground, fontWeight: '600' }}>
          Now Playing
        </Text>
        <View style={styles.headerButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.albumContainer}>
          <Animated.View style={[styles.albumShadow, { transform: [{ rotate }] }]}>
            {track.coverArt ? (
              <Image
                source={{ uri: track.coverArt }}
                style={styles.albumArt}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.albumArt, styles.albumPlaceholder]}>
                <Ionicons name="musical-notes" size={60} color={muted} />
              </View>
            )}
          </Animated.View>
        </View>

        <View style={styles.songInfo}>
          <Text
            variant="body"
            numberOfLines={1}
            style={{ color: foreground, fontWeight: 'bold', fontSize: 22, textAlign: 'center' }}
          >
            {track.title}
          </Text>
          <Text
            variant="caption"
            numberOfLines={1}
            style={{ color: muted, textAlign: 'center', marginTop: 4 }}
          >
            {track.artist}
          </Text>
        </View>

        <View style={styles.progressContainer}>
          <Pressable style={styles.progressBar} onPress={handleSeek}>
            <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: primary }]} />
            <View style={[styles.progressThumb, { left: `${progress * 100}%`, backgroundColor: primary }]} />
          </Pressable>
          <View style={styles.timeContainer}>
            <Text variant="caption" style={{ color: muted }}>
              {formatTime(playback.position)}
            </Text>
            <Text variant="caption" style={{ color: muted }}>
              {formatTime(playback.duration)}
            </Text>
          </View>
        </View>

        <View style={styles.controls}>
          <Pressable
            onPress={toggleShuffle}
            style={[styles.controlButton, settings.shuffle && styles.controlButtonActive]}
          >
            <Ionicons
              name="shuffle"
              size={22}
              color={settings.shuffle ? primary : muted}
            />
          </Pressable>

          <Pressable onPress={handlePrevious} style={styles.controlButton}>
            <Ionicons name="play-skip-back" size={28} color={foreground} />
          </Pressable>

          <Pressable onPress={handlePlayPause} style={[styles.playButton, { backgroundColor: primary }]}>
            <Ionicons
              name={playback.state === 'playing' ? 'pause' : 'play'}
              size={32}
              color="#FFFFFF"
            />
          </Pressable>

          <Pressable onPress={handleNext} style={styles.controlButton}>
            <Ionicons name="play-skip-forward" size={28} color={foreground} />
          </Pressable>

          <Pressable
            onPress={toggleRepeat}
            style={[styles.controlButton, settings.repeatMode !== 'off' && styles.controlButtonActive]}
          >
            <Ionicons
              name={settings.repeatMode === 'one' ? 'repeat' : 'repeat-outline'}
              size={22}
              color={settings.repeatMode !== 'off' ? primary : muted}
            />
            {settings.repeatMode === 'one' && (
              <Text style={[styles.repeatOne, { color: primary }]}>1</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.bottomActions}>
          <Pressable style={styles.bottomButton} onPress={handleToggleFavorite}>
            <Ionicons
              name={track.isFavorite ? 'heart' : 'heart-outline'}
              size={22}
              color={track.isFavorite ? primary : muted}
            />
          </Pressable>
          <Pressable style={styles.bottomButton} onPress={() => setShowLyrics(true)}>
            <Ionicons name="document-text" size={22} color={muted} />
          </Pressable>
          <Pressable style={styles.bottomButton} onPress={() => router.push('/sheet')}>
            <Ionicons name="list" size={22} color={muted} />
          </Pressable>
        </View>

        <LyricsDisplay
          song={track}
          visible={showLyrics}
          onClose={() => setShowLyrics(false)}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    ...StyleSheet.absoluteFill,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingBottom: 40,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    marginBottom: 40,
  },
  albumShadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.4,
    shadowRadius: 40,
    elevation: 20,
  },
  albumArt: {
    width: ALBUM_SIZE,
    height: ALBUM_SIZE,
    borderRadius: 16,
  },
  albumPlaceholder: {
    backgroundColor: 'rgba(128,128,128,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  songInfo: {
    alignItems: 'center',
    paddingHorizontal: 40,
    marginBottom: 30,
  },
  progressContainer: {
    paddingHorizontal: 30,
    marginBottom: 30,
    width: '100%',
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(128,128,128,0.3)',
    borderRadius: 2,
    position: 'relative',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressThumb: {
    position: 'absolute',
    top: -6,
    width: 16,
    height: 16,
    borderRadius: 8,
    marginLeft: -8,
    shadowColor: '#FF6B00',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 4,
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
    marginBottom: 40,
  },
  controlButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  controlButtonActive: {
    backgroundColor: 'rgba(255,107,0,0.1)',
    borderRadius: 22,
  },
  playButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF6B00',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  repeatOne: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    fontSize: 8,
    fontWeight: 'bold',
  },
  bottomActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 40,
  },
  bottomButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});