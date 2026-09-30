import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useColor } from '@/hooks/useColor';

/**
 * Blurred artwork anchored to the TOP of the screen, fading into the
 * background toward the middle (reference look on every device size).
 *
 * Height comes from the live window via `useWindowDimensions` — never the
 * module-load `Dimensions.get` snapshot — so tall phones keep the blur flush
 * with the top edge instead of drifting toward mid-screen.
 */
export function PlayerBackground({ coverArt }: { coverArt?: string | null }) {
  const background = useColor('background');
  const { height } = useWindowDimensions();
  // Blur covers the upper ~66%; the rest is solid background.
  const blurHeight = height * 0.66;

  if (!coverArt) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* No artwork: brand-tinted glow at the top melting into the background. */}
        <LinearGradient
          colors={['rgba(255,107,0,0.35)', background]}
          locations={[0, 0.6]}
          style={[styles.box, { height: blurHeight }]}
        />
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Blurred square, flush to the top; scaled up so blur can't bleed edges. */}
      <View style={[styles.box, { height: blurHeight }]}>
        <Image
          source={{ uri: coverArt }}
          style={styles.blurImage}
          contentFit="cover"
          blurRadius={55}
          cachePolicy="memory-disk"
          transition={400}
        />
      </View>

      {/* Fade: transparent at the top → solid background slightly BEFORE the
          box ends (held to 100%), so the flat area below and the gradient
          finish share the exact same colour — no visible seam mid-screen. */}
      <LinearGradient
        colors={['rgba(0,0,0,0)', background, background]}
        locations={[0.28, 0.9, 1]}
        style={[styles.box, { height: blurHeight }]}
      />

      {/* Top scrim keeps the header/status bar legible over bright artwork. */}
      <LinearGradient
        colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0)']}
        style={styles.topScrim}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    // The artwork is scaled 1.4 to hide blur edge bleed — without clipping it
    // spills PAST the fade layer and cuts off with a hard seam mid-screen.
    overflow: 'hidden',
  },
  blurImage: {
    width: '100%',
    height: '100%',
    opacity: 0.85,
    transform: [{ scale: 1.4 }],
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
  },
});
