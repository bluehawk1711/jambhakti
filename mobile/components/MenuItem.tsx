import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';
import { Text } from '@/components/ui/text';

interface MenuItemProps {
  icon: LucideIcon;
  color: string;
  label: string;
  subtext: string;
  onPress: () => void;
  last?: boolean;
}

export function MenuItem({ icon: Icon, color, label, subtext, onPress, last }: MenuItemProps) {
  const border = useColor('border');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');

  const [pressed, setPressed] = useState(false);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withTiming(pressed ? 0.98 : 1, { duration: 130 }) },
    ],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <TouchableOpacity
        style={[styles.menuItem, !last && { borderBottomWidth: 1, borderBottomColor: border }]}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View style={[styles.menuIcon, { backgroundColor: `${color}20` }]}>
          <Icon size={20} color={color} />
        </View>
        <View style={styles.menuTextWrap}>
          <Text variant="body" style={[styles.menuLabel, { color: foreground }]}>
            {label}
          </Text>
          <Text variant="caption" style={[styles.menuSubtext, { color: muted }]}>
            {subtext}
          </Text>
        </View>
        <ChevronRight size={18} color={muted} />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
    gap: 12,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextWrap: {
    flex: 1,
    gap: 2,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  menuSubtext: {
    fontSize: 12,
  },
});
