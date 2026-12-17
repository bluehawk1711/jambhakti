import { Image } from 'expo-image';
import { Mic } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { Text } from '@/components/ui/text';

const SIZE = 78;

/**
 * Circular artist tile for horizontal sliders (home "Artists" section):
 * round photo with a subtle ring, name below, whole thing tappable.
 */
export function ArtistCircle({
  name,
  imageUrl,
  onPress,
}: {
  name: string;
  imageUrl?: string;
  onPress: () => void;
}) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');

  return (
    <Pressable
      onPress={() => {
        triggerHaptic('impact-light');
        onPress();
      }}
      style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] }]}
      accessibilityRole="button"
      accessibilityLabel={name}
    >
      <View
        style={[
          styles.circle,
          { borderColor: border, backgroundColor: `${primary}14` },
        ]}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={`artist_${name}`}
          />
        ) : (
          <View style={styles.placeholder}>
            <Mic size={26} color={primary} />
          </View>
        )}
      </View>
      <Text
        variant="caption"
        numberOfLines={1}
        style={[styles.name, { color: foreground }]}
      >
        {name}
      </Text>
      <Text variant="caption" style={[styles.sub, { color: muted }]}>
        Artist
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: SIZE + 8,
    alignItems: 'center',
  },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 12,
    fontWeight: '600',
    maxWidth: SIZE + 8,
  },
  sub: {
    fontSize: 10,
    marginTop: 2,
  },
});
