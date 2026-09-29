import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ALBUM_SIZE, SCREEN_HEIGHT, width } from './layout';

/**
 * Localized blur: a soft square halo of the artwork directly behind the disc
 * only — the rest of the screen stays solid black. A bottom gradient keeps
 * the controls area pure black with a gentle fade.
 */
export function PlayerBackground({ coverArt }: { coverArt?: string | null }) {
  if (!coverArt) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.bgHaloWrap}>
        <Image
          source={{ uri: coverArt }}
          style={styles.bgHaloImage}
          contentFit="cover"
          blurRadius={32}
          cachePolicy="memory-disk"
          transition={300}
        />
      </View>
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.92)', '#000000']}
        locations={[0, 0.55, 1]}
        style={styles.bgBottomFade}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bgHaloWrap: {
    position: 'absolute',
    // Square (not circular) so the blurred glow fills the corners and
    // covers more of the backdrop; centered on the artwork, lifted ~44px
    // above the raw mid-screen position for a cleaner top margin.
    left: (width - ALBUM_SIZE * 1.8) / 2,
    top: SCREEN_HEIGHT * 0.5 - ALBUM_SIZE * 0.9 - 64,
    width: ALBUM_SIZE * 1.8,
    height: ALBUM_SIZE * 1.8,
    borderRadius: 36,
    overflow: 'hidden',
    opacity: 0.45,
  },
  bgHaloImage: {
    width: '100%',
    height: '100%',
  },
  bgBottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: SCREEN_HEIGHT * 0.55,
  },
});
