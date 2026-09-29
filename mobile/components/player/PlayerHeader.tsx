import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronDown, Heart } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { SPACING, TOUCH_TARGET } from '@/theme/globals';
import { withOpacity } from '@/theme/colors';

interface PlayerHeaderProps {
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: () => void;
}

/** Now-playing bar: collapse (chevron down) · title · favorite heart. */
export function PlayerHeader({ isFavorite, onClose, onToggleFavorite }: PlayerHeaderProps) {
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const { t } = useTranslation();

  return (
    <View style={styles.header}>
      <Pressable
        onPress={onClose}
        style={[styles.headerButton, { backgroundColor: withOpacity(foreground, 0.08) }]}
        accessibilityRole="button"
        accessibilityLabel={t('player.close')}
      >
        <ChevronDown size={24} color={foreground} />
      </Pressable>
      <Text variant="body" style={{ color: foreground, fontWeight: '700' }}>
        {t('player.nowPlaying')}
      </Text>
      <Pressable
        onPress={onToggleFavorite}
        style={[styles.headerButton, { backgroundColor: withOpacity(foreground, 0.08) }]}
        accessibilityRole="button"
        accessibilityLabel={
          isFavorite ? t('player.removeFavorite') : t('player.addFavorite')
        }
        accessibilityState={{ selected: isFavorite }}
      >
        <Heart
          size={20}
          color={isFavorite ? primary : foreground}
          fill={isFavorite ? primary : 'none'}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md + SPACING.xs,
    paddingVertical: SPACING.sm,
    zIndex: 10,
  },
  headerButton: {
    width: TOUCH_TARGET - 2,
    height: TOUCH_TARGET - 2,
    borderRadius: (TOUCH_TARGET - 2) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
