import { Ionicons } from '@expo/vector-icons';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

interface PlaylistCardProps {
  title: string;
  artist: string;
  songCount: number;
  imageUrl?: string;
  songs?: Song[];
}

export function PlaylistCard({ title, artist, songCount, imageUrl, songs }: PlaylistCardProps) {
  const { playSong } = usePlayerStore();
  const scale = useSharedValue(1);
  const card = useColor('card');
  const primary = useColor('primary');
  const muted = useColor('mutedForeground');
  const foreground = useColor('foreground');

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.97, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  const handlePlay = () => {
    if (songs && songs.length > 0) {
      playSong(songs[0], songs);
    }
  };

  return (
    <AnimatedTouchable
      style={[styles.container, animatedStyle]}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={0.9}
    >
      {/* Image */}
      <View style={styles.imageContainer}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: card }]}>
            <Ionicons name="musical-notes" size={24} color={muted} />
          </View>
        )}
        <TouchableOpacity style={[styles.playButton, { backgroundColor: primary, shadowColor: primary }]} onPress={handlePlay}>
          <Ionicons name="play" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text style={[styles.title, { color: foreground }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.artist, { color: muted }]} numberOfLines={1}>
          By {artist} • {songCount} Songs
        </Text>
      </View>
    </AnimatedTouchable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 160,
    marginRight: 16,
  },
  imageContainer: {
    width: 160,
    height: 160,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 10,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  info: {
    paddingHorizontal: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  artist: {
    fontSize: 12,
  },
});
