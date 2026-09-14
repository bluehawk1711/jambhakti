import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';

interface MenuItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  subtext: string;
  onPress: () => void;
  last?: boolean;
}

export function MenuItem({ icon, color, label, subtext, onPress, last }: MenuItemProps) {
  const border = useColor('border');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');

  const [pressed, setPressed] = useState(false);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withSpring(pressed ? 0.98 : 1, { damping: 15, stiffness: 400 }) },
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
      >
        <View style={[styles.menuIcon, { backgroundColor: `${color}20` }]}>
          <Ionicons name={icon} size={20} color={color} />
        </View>
        <View style={styles.menuTextWrap}>
          <Text style={[styles.menuLabel, { color: foreground }]}>{label}</Text>
          <Text style={[styles.menuSubtext, { color: muted }]}>{subtext}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={muted} />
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
