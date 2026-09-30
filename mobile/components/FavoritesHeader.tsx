import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, Search } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/components/ui/back-button';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';

interface FavoritesHeaderProps {
  /** Number of saved songs — shown in the subtitle line. */
  count: number;
  /** Floating back button (the screen can be pushed with history). */
  showBack?: boolean;
  onBack?: () => void;
}

/**
 * Parallax hero header for the Favorites tab: saffron wash fading into the
 * page, a soft heart watermark for depth, glass back/search controls on the
 * first row, then the large title + count. Rendered inside
 * `ParallaxScrollView`, so it scales/translates on scroll like the home,
 * album and artist heroes.
 */
export function FavoritesHeader({ count, showBack = true, onBack }: FavoritesHeaderProps) {
  const insets = useSafeAreaInsets();
  const primary = useColor('primary');
  const { t } = useTranslation();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
      {/* Saffron wash that dissolves into the page background */}
      <LinearGradient
        colors={[primary, `${primary}B3`, 'transparent']}
        locations={[0, 0.5, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Watermark — gives the parallax scale something to move against */}
      <Heart
        size={210}
        strokeWidth={1}
        color="rgba(255,255,255,0.16)"
        fill="rgba(255,255,255,0.08)"
        style={styles.watermark}
      />

      <View style={[styles.topRow, !showBack && styles.topRowEnd]}>
        {showBack && (
          <BackButton
            color="#FFFFFF"
            onPress={() => onBack?.()}
            accessibilityLabel={t('common.back')}
          />
        )}
        <TouchableOpacity
          style={styles.iconButton}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('search.title')}
          onPress={() => {
            triggerHaptic('impact-light');
            router.push('/(tabs)/search');
          }}
        >
          <Search size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.titleBlock}>
        <View style={[styles.badge, { backgroundColor: 'rgba(255,255,255,0.92)' }]}>
          <Heart size={16} color={primary} fill={primary} />
        </View>
        <Text variant="title" style={styles.title} numberOfLines={1}>
          {t('favorites.title')}
        </Text>
        <Text variant="caption" style={styles.subtitle} numberOfLines={1}>
          {count > 0
            ? `${count} ${t('common.songs')} · ${t('favorites.subtitle')}`
            : t('favorites.subtitle')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 16,
    justifyContent: 'space-between',
  },
  watermark: {
    position: 'absolute',
    right: -46,
    bottom: -34,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topRowEnd: {
    justifyContent: 'flex-end',
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  titleBlock: {
    gap: 4,
  },
  badge: {
    alignSelf: 'flex-start',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.85)',
  },
});
