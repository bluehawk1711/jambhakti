import { Music, Play, type LucideIcon } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { ELEVATION } from '@/theme/globals';

interface PlaylistRowProps {
  title: string;
  subtitle: string;
  imageUrl?: string;
  /** Icon shown when there is no artwork (e.g. Heart for Liked Songs). */
  placeholderIcon?: LucideIcon;
  onPress: () => void;
  onPlayPress?: () => void;
  index?: number;
}

/**
 * Mockup-style media row: rounded-square artwork, two-line title/subtitle,
 * circular accent play button on the right. Used by "Top daily playlists".
 */
export function PlaylistRow({
  title,
  subtitle,
  imageUrl,
  placeholderIcon: PlaceholderIcon,
  onPress,
  onPlayPress,
  index = 0,
}: PlaylistRowProps) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const card = useColor('card');
  const border = useColor('border');
  const background = useColor('background');
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');
  const { t } = useTranslation();

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 50).duration(350)}>
      <TouchableOpacity
        style={[styles.row, { backgroundColor: card, borderColor: border }, ELEVATION.low]}
        onPress={() => {
          triggerHaptic('impact-light');
          onPress();
        }}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${subtitle}`}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.artwork}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={`pl_${title}`}
          />
        ) : (
          <View style={[styles.artwork, styles.artworkPlaceholder, { backgroundColor: background }]}>
            {PlaceholderIcon ? (
              <PlaceholderIcon size={22} color={primary} />
            ) : (
              <Music size={20} color={muted} />
            )}
          </View>
        )}

        <View style={styles.info}>
          <Text style={[styles.title, { color: foreground }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: muted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>

        <TouchableOpacity
          onPress={(e) => {
            e.stopPropagation?.();
            triggerHaptic('impact-light');
            if (onPlayPress) onPlayPress();
            else onPress();
          }}
          style={[styles.playButton, { backgroundColor: primary }]}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.play').replace('{name}', title)}
        >
          <Play size={14} color={primaryFg} fill={primaryFg} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 14,
    // Card surface with margin + hairline + low shadow: transparent rows on
    // the paper background read as flat in light mode.
    marginHorizontal: 14,
    marginVertical: 4,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  artwork: {
    width: 64,
    height: 64,
    borderRadius: 14,
  },
  artworkPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
