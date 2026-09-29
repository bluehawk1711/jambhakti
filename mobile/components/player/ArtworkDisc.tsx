import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Music } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { SPACING } from '@/theme/globals';
import { withOpacity } from '@/theme/colors';
import { ALBUM_SIZE } from './layout';

interface ArtworkDiscProps {
  coverArt?: string | null;
  isPlaying: boolean;
}

/** Circular artwork — rotates while playing, like the mockup. */
export function ArtworkDisc({ coverArt, isPlaying }: ArtworkDiscProps) {
  const primary = useColor('primary');
  const [rotation] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!isPlaying) {
      rotation.stopAnimation();
      return undefined;
    }

    const spin = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 20000,
        useNativeDriver: true,
      })
    );
    spin.start();
    // Without this the loop outlives the screen and keeps driving the native
    // animation after the player is dismissed.
    return () => spin.stop();
  }, [isPlaying, rotation]);

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.albumContainer}>
      <Animated.View style={[styles.albumWrap, { transform: [{ rotate }] }]}>
        {coverArt ? (
          <Image
            source={{ uri: coverArt }}
            style={styles.albumArt}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        ) : (
          <View
            style={[
              styles.albumArt,
              styles.albumPlaceholder,
              { backgroundColor: withOpacity(primary, 0.12) },
            ]}
          >
            <Music size={56} color={primary} />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  albumContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
  },
  albumWrap: {
    width: ALBUM_SIZE,
    height: ALBUM_SIZE,
    borderRadius: ALBUM_SIZE / 2,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.35,
    shadowRadius: 40,
    elevation: 18,
  },
  albumArt: {
    width: '100%',
    height: '100%',
  },
  albumPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
