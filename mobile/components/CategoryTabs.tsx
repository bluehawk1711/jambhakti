import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

interface CategoryTabsProps {
  categories: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}

export function CategoryTabs({ categories, selectedIndex, onSelect }: CategoryTabsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {categories.map((category, index) => (
        <TabItem
          key={category}
          title={category}
          isSelected={index === selectedIndex}
          onPress={() => onSelect(index)}
        />
      ))}
    </ScrollView>
  );
}

interface TabItemProps {
  title: string;
  isSelected: boolean;
  onPress: () => void;
}

function TabItem({ title, isSelected, onPress }: TabItemProps) {
  const scale = useSharedValue(1);
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const muted = useColor('mutedForeground');
  const foreground = useColor('foreground');

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.95, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  return (
    <AnimatedTouchable
      style={[
        styles.tab,
        { backgroundColor: card, borderColor: border },
        isSelected && { backgroundColor: primary, borderColor: primary },
        animatedStyle,
      ]}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={0.8}
    >
      <Text
        style={[
          styles.tabText,
          { color: muted },
          isSelected && styles.tabTextSelected,
        ]}
      >
        {title}
      </Text>
    </AnimatedTouchable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 12,
    paddingVertical: 8,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  tabTextSelected: {
    color: '#FFFFFF',
  },
});
