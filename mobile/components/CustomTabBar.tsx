import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

interface TabItem {
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconFocused: keyof typeof Ionicons.glyphMap;
  route: string;
}

const TABS: TabItem[] = [
  { name: 'home', icon: 'home-outline', iconFocused: 'home', route: '/(tabs)/(home)' },
  { name: 'library', icon: 'library-outline', iconFocused: 'library', route: '/(tabs)/library' },
  { name: 'search', icon: 'search-outline', iconFocused: 'search', route: '/(tabs)/search' },
  { name: 'settings', icon: 'settings-outline', iconFocused: 'settings', route: '/(tabs)/settings' },
];

export function CustomTabBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const muted = useColor('mutedForeground');
  const foreground = useColor('foreground');

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom > 0 ? insets.bottom : 8 }]}>
      <View style={[styles.tabBar, { backgroundColor: card, borderColor: border }]}>
        {TABS.map((tab) => {
          const isActive = pathname === tab.route || pathname.startsWith(tab.route);
          return (
            <TabButton
              key={tab.name}
              tab={tab}
              isActive={isActive}
              onPress={() => router.push(tab.route as any)}
              activeColor={primary}
              inactiveColor={muted}
              activeBg={primary}
            />
          );
        })}
      </View>
    </View>
  );
}

interface TabButtonProps {
  tab: TabItem;
  isActive: boolean;
  onPress: () => void;
  activeColor: string;
  inactiveColor: string;
  activeBg: string;
}

function TabButton({ tab, isActive, onPress, activeColor, inactiveColor, activeBg }: TabButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.85, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  return (
    <AnimatedTouchable
      style={[styles.tabButton, animatedStyle]}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={0.7}
    >
      <View style={[styles.iconContainer, isActive && { backgroundColor: activeBg }]}>
        <Ionicons
          name={isActive ? tab.iconFocused : tab.icon}
          size={24}
          color={isActive ? '#FFFFFF' : inactiveColor}
        />
      </View>
    </AnimatedTouchable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderRadius: 28,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
