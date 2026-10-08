import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';

interface SettingRowProps {
  icon: LucideIcon;
  /** Accent color for the icon chip (e.g. `useColor('primary')` or a palette token). */
  color: string;
  label: string;
  value: string;
  onPress?: () => void;
  chevron?: boolean;
  /** Renders without the bottom divider (last row of a card). */
  last?: boolean;
}

/**
 * Standard settings row: icon chip + label + value (+ optional chevron).
 * Reads its theme colors via `useColor` — callers only pass content props.
 */
export function SettingRow({
  icon: Icon,
  color,
  label,
  value,
  onPress,
  chevron,
  last,
}: SettingRowProps) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const border = useColor('border');

  return (
    <TouchableOpacity
      style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: border }]}
      onPress={
        onPress
          ? () => {
              triggerHaptic('impact-light');
              onPress();
            }
          : undefined
      }
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
    >
      <View style={[styles.rowIcon, { backgroundColor: `${color}20` }]}>
        <Icon size={20} color={color} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: foreground }]}>{label}</Text>
      </View>
      <Text style={[styles.rowValue, { color: muted }]} numberOfLines={1}>
        {value}
      </Text>
      {chevron && <ChevronRight size={16} color={muted} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 14,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowValue: { fontSize: 13, maxWidth: 140, textAlign: 'right' },
});
