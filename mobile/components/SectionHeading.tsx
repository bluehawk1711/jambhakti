import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColor } from '@/hooks/useColor';
import { Text } from '@/components/ui/text';

interface SectionHeadingProps {
  label: string;
  /**
   * Horizontal inset in dp. Defaults to 24 (screens whose ScrollView has no
   * horizontal padding). Pass 0 when the scroll container already pads —
   * otherwise the heading drifts away from the cards beneath it.
   */
  inset?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Uppercase section label with a small primary-colored bullet, matching the
 * Profile / Settings mockups ("• MY MUSIC"). One shared component so the
 * bullet size, spacing and casing stay identical across both screens.
 */
export function SectionHeading({ label, inset, style }: SectionHeadingProps) {
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');

  return (
    <View style={[styles.wrap, { marginHorizontal: inset ?? 24 }, style]}>
      <View style={[styles.bullet, { backgroundColor: primary }]} />
      <Text
        variant="caption"
        style={[styles.label, { color: muted }]}
        accessibilityRole="header"
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    marginBottom: 10,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 2,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
