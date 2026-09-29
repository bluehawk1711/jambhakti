import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

interface CategoryTabsProps {
  categories: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}

/**
 * Mockup-style filter pills: the selected tab is a filled accent pill, the
 * rest are quiet outlined chips. Keep one row, horizontally scrollable.
 */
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
          onPress={() => {
            triggerHaptic('selection');
            onSelect(index);
          }}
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
  const primaryFg = useColor('primaryForeground');
  const foreground = useColor('foreground');
  const { t } = useTranslation();

  // Press handlers are declared before useAnimatedStyle so the shared value is
  // still mutable where the animation writes happen (react-hooks/immutability).
  const handlePressIn = () => {
    scale.value = withTiming(0.95, { duration: 120 });
  };

  const handlePressOut = () => {
    scale.value = withTiming(1, { duration: 140 });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <TouchableOpacity
        style={[
          styles.tab,
          { backgroundColor: card, borderColor: border },
          isSelected && { backgroundColor: primary, borderColor: primary },
        ]}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.8}
        accessibilityRole="tab"
        accessibilityState={{ selected: isSelected }}
        accessibilityLabel={t('a11y.selectCategory').replace('{name}', title)}
      >
        <Text
          variant="body"
          style={[
            styles.tabText,
            { color: foreground },
            isSelected && { color: primaryFg, fontWeight: '700' },
          ]}
        >
          {title}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 10,
    paddingVertical: 6,
  },
  tab: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 22,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
