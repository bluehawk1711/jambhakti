import { Heart, MoreHorizontal, Play } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { usePlayerStore, addToQueue } from '@/lib/store/usePlayerStore';
import { useToggleFavorite } from '@/lib/api/queries';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Song } from '@/types/song';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useToast } from '@/components/ui/toast';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/lib/i18n';
import { withOpacity } from '@/theme/colors';
import { RADIUS } from '@/theme/globals';

interface FeaturedCardProps {
  title: string;
  subtitle: string;
  imageUrl?: string;
  song?: Song;
}

/**
 * Mockup-style featured card: brand gradient card with the text block on the
 * left, cover art hugging the right edge, and a play button overlapping the
 * bottom-left with secondary actions beside it.
 */
export function FeaturedCard({ title, subtitle, imageUrl, song }: FeaturedCardProps) {
  const playSong = usePlayerStore((s) => s.playSong);
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');
  const toggleFavorite = useToggleFavorite();
  const userId = useAuthStore((s) => s.userId);
  const toast = useToast();
  const { t } = useTranslation();

  const handlePlay = () => {
    if (song) {
      triggerHaptic('impact-light');
      playSong(song);
    }
  };

  const handleToggleFavorite = () => {
    if (song && userId) {
      triggerHaptic('selection');
      toggleFavorite.mutate(song);
    }
  };

  const handleAddToQueue = () => {
    if (song) {
      triggerHaptic('tick');
      addToQueue([song]);
      toast.success(t('queue.added', 'Added to queue'), song.title);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: primary }]}>
      {/* Artwork pinned to the right edge, vertically centered */}
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={styles.artwork} contentFit="cover" />
      ) : null}
      {/* Soft blend so text always wins over the artwork */}
      <LinearGradient
        colors={[withOpacity(primary, 0.98), withOpacity(primary, 0.55), 'rgba(0,0,0,0)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.blend}
      />

      <View style={styles.content}>
        <View style={styles.textContainer}>
          <Text variant="title" style={[styles.title, { color: primaryFg }]} numberOfLines={2}>
            {title}
          </Text>
          <Text variant="body" style={[styles.subtitle, { color: withOpacity(primaryFg, 0.85) }]} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.playButton, { backgroundColor: primaryFg }]}
            onPress={handlePlay}
            accessibilityRole="button"
            accessibilityLabel={t('a11y.play').replace('{name}', title)}
          >
            <Play size={20} color={primary} fill={primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleToggleFavorite}
            accessibilityRole="button"
            accessibilityLabel={
              song?.isFavorite
                ? t('contextMenu.removeFromFavorites')
                : t('contextMenu.addToFavorites')
            }
          >
            <Heart
              size={22}
              color={primaryFg}
              fill={song?.isFavorite ? primaryFg : 'none'}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleAddToQueue}
            accessibilityRole="button"
            accessibilityLabel={t('contextMenu.addToQueue')}
          >
            <MoreHorizontal size={22} color={primaryFg} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    height: 190,
  },
  artwork: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '45%',
  },
  blend: {
    ...StyleSheet.absoluteFill,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 20,
  },
  textContainer: {
    flex: 1,
    justifyContent: 'flex-start',
    maxWidth: '62%',
    gap: 6,
    marginTop: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  playButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
});
