import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import { Music, Play } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/lib/i18n';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

interface PlaylistCardProps {
  title: string;
  artist: string;
  songCount?: number;
  imageUrl?: string;
  songs?: Song[];
 /** Stagger index for entrance animation. */
  index?: number;
  /** Tap target; when omitted the card plays `songs` if provided. */
  onPress?: () => void;
}

export function PlaylistCard({
  title,
  artist,
  songCount,
  imageUrl,
  songs,
  index = 0,
  onPress,
}: PlaylistCardProps) {
  const playSong = usePlayerStore((s) => s.playSong);
  const scale = useSharedValue(1);
  const card = useColor('card');
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');
  const muted = useColor('mutedForeground');
  const foreground = useColor('foreground');
  const { t } = useTranslation();

  // Press handlers are declared before useAnimatedStyle so the shared value is
  // still mutable where the animation writes happen (react-hooks/immutability).
  const handlePressIn = () => {
    scale.value = withTiming(0.97, { duration: 120 });
  };

  const handlePressOut = () => {
    scale.value = withTiming(1, { duration: 140 });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePlay = () => {
    if (songs && songs.length > 0) {
      triggerHaptic('impact-light');
      playSong(songs[0], songs);
    } else {
      onPress?.();
    }
  };

  const handleOpen = () => {
    triggerHaptic('impact-light');
    onPress?.();
  };

  return (
    <AnimatedTouchable
      style={[styles.container, animatedStyle]}
      onPress={handleOpen}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.imageContainer}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: card }]}>
            <Music size={24} color={muted} />
          </View>
        )}
        <TouchableOpacity
          style={[styles.playButton, { backgroundColor: primary, shadowColor: primary }]}
          onPress={handlePlay}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.play').replace('{name}', title)}
        >
          <Play size={16} color={primaryFg} fill={primaryFg} />
        </TouchableOpacity>
      </View>

      <View style={styles.info}>
        <Text variant="body" style={[styles.title, { color: foreground }]} numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" style={[styles.artist, { color: muted }]} numberOfLines={1}>
          {artist}{songCount !== undefined ? ` · ${songCount} ${t('common.songs')}` : ''}
        </Text>
      </View>
    </AnimatedTouchable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1,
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
    width: 44,
    height: 44,
    borderRadius: 22,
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
