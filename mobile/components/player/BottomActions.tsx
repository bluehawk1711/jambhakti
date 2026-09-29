import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gauge, ListMusic, MicVocal, Moon } from 'lucide-react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShareButton } from '@/components/ui/share';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { SPACING, TOUCH_TARGET } from '@/theme/globals';

interface BottomActionsProps {
  rate: number;
  sleepEnabled: boolean;
  hasLyrics: boolean;
  trackTitle: string;
  trackArtist: string;
  onSpeedPress: () => void;
  onSleepPress: () => void;
  onLyricsPress: () => void;
}

/** Secondary utilities: speed · sleep · lyrics · queue · share. */
export function BottomActions({
  rate,
  sleepEnabled,
  hasLyrics,
  trackTitle,
  trackArtist,
  onSpeedPress,
  onSleepPress,
  onLyricsPress,
}: BottomActionsProps) {
  const insets = useSafeAreaInsets();
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const { t } = useTranslation();

  return (
    <View style={[styles.bottomActions, { marginBottom: insets.bottom + SPACING.md }]}>
      <Pressable
        style={styles.bottomButton}
        onPress={onSpeedPress}
        accessibilityRole="button"
        accessibilityLabel={t('player.speed')}
        accessibilityState={{ selected: rate !== 1 }}
      >
        <Gauge size={22} color={rate !== 1 ? primary : muted} />
        {rate !== 1 && <Text style={[styles.bottomBadge, { color: primary }]}>{rate}×</Text>}
      </Pressable>
      <Pressable
        style={styles.bottomButton}
        onPress={onSleepPress}
        accessibilityRole="button"
        accessibilityLabel={t('player.sleepTimer')}
        accessibilityState={{ selected: sleepEnabled }}
      >
        <Moon size={22} color={sleepEnabled ? primary : muted} />
      </Pressable>
      <Pressable
        style={styles.bottomButton}
        onPress={onLyricsPress}
        accessibilityRole="button"
        accessibilityLabel={t('player.lyrics')}
        accessibilityState={{ selected: hasLyrics }}
      >
        <MicVocal size={22} color={hasLyrics ? primary : muted} />
      </Pressable>
      <Pressable
        style={styles.bottomButton}
        onPress={() => router.push('/sheet')}
        accessibilityRole="button"
        accessibilityLabel={t('queue.title')}
      >
        <ListMusic size={22} color={muted} />
      </Pressable>
      <ShareButton
        content={{
          title: trackTitle,
          message: `Listen to "${trackTitle}" by ${trackArtist} on Jambhakti`,
        }}
        label={t('contextMenu.share')}
        variant="ghost"
        size="icon"
        iconSize={22}
        showIcon
        fallbackMessage={`Listen to "${trackTitle}" on Jambhakti`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bottomActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.xl - SPACING.xs,
    marginTop: SPACING.lg,
    // Bottom margin is inline (insets.bottom + SPACING.md): the home-indicator
    // inset varies per device, so it can't live in the static stylesheet.
  },
  bottomButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bottomBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    fontSize: 10,
    fontWeight: '700',
  },
});
