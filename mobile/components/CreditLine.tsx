import React from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';

/** Every credit line in the app opens this portfolio. */
export const AUTHOR_URL = 'https://gaurav-dadhich-portfolio.vercel.app/';
export const AUTHOR_NAME = 'Gaurav Dadhich';

interface CreditLineProps {
  /** Prefix — "Made by" on auth screens, "Developed by" in app footers. */
  label?: string;
  /** Font size in dp. Defaults to a quiet caption size. */
  size?: number;
  color?: string;
  accent?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Small tappable credit line ("Made by Gaurav Dadhich") that opens the
 * author's portfolio in the system browser. Shared by the auth screens and
 * the Profile / Settings footers so the link only ever lives in one place.
 */
export function CreditLine({
  label,
  size = 12,
  color,
  accent,
  style,
}: CreditLineProps) {
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');

  const open = () => {
    triggerHaptic('impact-light');
    Linking.openURL(AUTHOR_URL).catch(() => {});
  };

  return (
    <TouchableOpacity
      onPress={open}
      activeOpacity={0.7}
      hitSlop={10}
      accessibilityRole="link"
      accessibilityLabel={`${label ?? ''} ${AUTHOR_NAME}`.trim()}
      style={style}
    >
      <Text style={[styles.text, { fontSize: size, color: color ?? muted }]}>
        {label ? `${label} ` : ''}
        <Text style={{ color: accent ?? primary, fontWeight: '700' }}>
          {AUTHOR_NAME}
        </Text>
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  text: {
    textAlign: 'center',
    fontWeight: '500',
  },
});
