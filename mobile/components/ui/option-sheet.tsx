import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { CircleCheck } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { useColor } from '@/hooks/useColor';
import { useHaptics } from '@/hooks/useHaptics';
import { SPACING, RADIUS, TOUCH_TARGET } from '@/theme/globals';

export interface OptionSheetOption<T extends string | number> {
  value: T;
  label: string;
  sublabel?: string;
}

interface OptionSheetProps<T extends string | number> {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** Optional muted line under the title (e.g. live sleep-timer countdown). */
  sublabel?: string;
  options: OptionSheetOption<T>[];
  /** Currently selected value — shown with a check. */
  value: T | null;
  onSelect: (value: T) => void;
  /** Optional destructive tint for an option (e.g. turning the timer off). */
  destructiveValues?: T[];
}

/**
 * Reusable bottom-sheet option picker (radio-list style). One implementation
 * backing playback speed, sleep timer, report reasons, and any future
 * single-choice pickers — no per-screen duplicates. Renders inside the shared
 * gesture-driven BottomSheet (drag handle or tap backdrop to dismiss).
 */
export function OptionSheet<T extends string | number>({
  visible,
  onClose,
  title,
  sublabel,
  options,
  value,
  onSelect,
  destructiveValues = [],
}: OptionSheetProps<T>) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const destructive = useColor('destructive');
  const feedback = useHaptics();

  const [lastSelected, setLastSelected] = useState<T | null>(value);

  // Keep the check mark in sync while closed (callers often reset `value`).
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setLastSelected(value);
  }

  const handleSelect = (option: T) => {
    feedback('selection');
    setLastSelected(option);
    onSelect(option);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeightRatio={0.7}>
      <Text variant="subtitle" style={[styles.title, { color: foreground }]}>
        {title}
      </Text>
      {sublabel ? (
        <Text variant="caption" style={{ color: muted, marginBottom: SPACING.md }}>
          {sublabel}
        </Text>
      ) : null}

      {options.map((option, index) => {
        const selected = option.value === (visible ? value : lastSelected);
        const isDestructive = destructiveValues.includes(option.value);
        const itemColor = isDestructive ? destructive : selected ? primary : foreground;
        return (
          <TouchableOpacity
            key={String(option.value)}
            style={[
              styles.option,
              index === options.length - 1 && styles.lastOption,
              selected && { backgroundColor: `${primary}14` },
            ]}
            onPress={() => handleSelect(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
          >
            <View style={styles.optionText}>
              <Text
                variant="body"
                style={{ color: itemColor, fontWeight: selected ? '700' : '500' }}
                numberOfLines={1}
              >
                {option.label}
              </Text>
              {option.sublabel ? (
                <Text variant="caption" style={{ color: muted }} numberOfLines={1}>
                  {option.sublabel}
                </Text>
              ) : null}
            </View>
            {selected && <CircleCheck size={20} color={primary} />}
          </TouchableOpacity>
        );
      })}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: TOUCH_TARGET + 4,
    paddingHorizontal: SPACING.md,
    marginHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    borderRadius: RADIUS.md,
    gap: SPACING.sm,
  },
  lastOption: {
    marginBottom: 0,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
});
