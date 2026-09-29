import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import {
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react-native';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/lib/i18n';
import { SPACING, TOUCH_TARGET } from '@/theme/globals';

interface ControlRowProps {
  isPlaying: boolean;
  isBuffering: boolean;
  onPlayPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
}

/**
 * Mockup control row: shuffle · prev · PLAY · next · repeat. Shuffle/repeat
 * are mutually exclusive (enforced by the store) and confirm with a
 * bottom-positioned toast.
 */
export function ControlRow({
  isPlaying,
  isBuffering,
  onPlayPause,
  onPrevious,
  onNext,
}: ControlRowProps) {
  const toast = useToast();
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const { t } = useTranslation();

  const shuffle = usePlayerStore((s) => s.settings.shuffle);
  const repeatMode = usePlayerStore((s) => s.settings.repeatMode);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const toggleRepeat = usePlayerStore((s) => s.toggleRepeat);

  const repeatOn = repeatMode !== 'off';

  // Mode toasts sit low (80% down) so they don't fight the header, and
  // always state the resulting mode — the store guarantees the two modes
  // are never on together.
  const handleShuffle = () => {
    triggerHaptic('selection');
    toggleShuffle();
    const on = usePlayerStore.getState().settings.shuffle;
    toast.toast({
      title: on
        ? t('player.shuffleOn', 'Shuffle on')
        : t('player.shuffleOff', 'Shuffle off'),
      position: 'bottom',
      duration: 1500,
    });
  };

  const handleRepeat = () => {
    triggerHaptic('selection');
    toggleRepeat();
    const mode = usePlayerStore.getState().settings.repeatMode;
    toast.toast({
      title:
        mode === 'one'
          ? t('player.repeatOne', 'Repeat one')
          : mode === 'all'
            ? t('player.repeatAll', 'Repeat all')
            : t('player.repeatOff', 'Repeat off'),
      position: 'bottom',
      duration: 1500,
    });
  };

  return (
    <View style={styles.controlsRow}>
      <Pressable
        onPress={handleShuffle}
        style={styles.controlButton}
        accessibilityRole="button"
        accessibilityLabel={t('player.shuffle')}
        accessibilityState={{ selected: shuffle }}
      >
        <Shuffle size={22} color={shuffle ? primary : foreground} />
      </Pressable>

      <Pressable
        onPress={onPrevious}
        style={styles.controlButton}
        accessibilityRole="button"
        accessibilityLabel={t('player.previous')}
      >
        <SkipBack size={26} color={foreground} fill={foreground} />
      </Pressable>

      <Pressable
        onPress={onPlayPause}
        style={[styles.playButton, { backgroundColor: primary, shadowColor: primary }]}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? t('player.pause') : t('player.play')}
        accessibilityState={{ busy: isBuffering }}
      >
        {isBuffering ? (
          <ActivityIndicator color={primaryForeground} />
        ) : isPlaying ? (
          <Pause size={30} color={primaryForeground} fill={primaryForeground} />
        ) : (
          <Play size={30} color={primaryForeground} fill={primaryForeground} />
        )}
      </Pressable>

      <Pressable
        onPress={onNext}
        style={styles.controlButton}
        accessibilityRole="button"
        accessibilityLabel={t('player.next')}
      >
        <SkipForward size={26} color={foreground} fill={foreground} />
      </Pressable>

      <Pressable
        onPress={handleRepeat}
        style={styles.controlButton}
        accessibilityRole="button"
        accessibilityLabel={t('player.repeat')}
        accessibilityState={{ selected: repeatOn }}
      >
        {repeatMode === 'one' ? (
          <Repeat1 size={22} color={repeatOn ? primary : foreground} />
        ) : (
          <Repeat size={22} color={repeatOn ? primary : foreground} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.lg - 6,
    marginTop: SPACING.lg,
  },
  controlButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
});
