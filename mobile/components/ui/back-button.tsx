import React from 'react';
import { StyleSheet, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { useColorScheme } from '@/hooks/useColorScheme';
import { triggerHaptic } from '@/hooks/useHaptics';

/**
 * Small translucent glass circle button used for back / header actions on
 * every pushed screen (default icon: chevron-left).
 *
 * Visual size stays below the 44pt floor (34pt) for a lighter look while
 * `hitSlop` keeps the tappable area at ~50pt so it still meets the touch
 * target guidelines. Every press fires a light haptic tick.
 */
interface BackButtonProps {
  onPress?: () => void;
  icon?: LucideIcon;
  /** Visual diameter in points. Default 34. */
  size?: number;
  /** Overrides the default foreground icon color. */
  color?: string;
  /** Lucide fill color (e.g. a filled heart). */
  fill?: string;
  accessibilityLabel?: string;
  accessibilitySelected?: boolean;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_SIZE = 34;

export function BackButton({
  onPress,
  icon: Icon = ChevronLeft,
  size = DEFAULT_SIZE,
  color,
  fill,
  accessibilityLabel = 'Go back',
  accessibilitySelected,
  style,
}: BackButtonProps) {
  const scheme = useColorScheme();
  const foreground = useColor('foreground');

  const handlePress = () => {
    triggerHaptic('impact-light');
    onPress?.();
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilitySelected !== undefined ? { selected: accessibilitySelected } : undefined}
      hitSlop={8}
      activeOpacity={0.7}
      style={[
        styles.glass,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
        style,
      ]}
    >
      <BlurView
        intensity={30}
        tint={scheme === 'dark' ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />
      <Icon
        size={Math.round(size * 0.53)}
        color={color ?? foreground}
        fill={fill ?? 'none'}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  glass: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    // Translucent surface reads as glass even where the blur is weak
    // (Android / reduced transparency), plus a hairline rim.
    backgroundColor: 'rgba(128,128,128,0.18)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128,128,128,0.35)',
  },
});
