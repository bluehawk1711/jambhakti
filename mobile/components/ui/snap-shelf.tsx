import React from 'react';
import {
  ScrollView,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';

type SnapShelfProps = {
  children: React.ReactNode;
  /** Width of one card — the shelf pages card-by-card. */
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  /** Accessibility label for the rail itself. */
  label?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Horizontal shelf that snaps one card per swipe.
 *
 * Plain `horizontal` ScrollViews drift between cards and a flick can fly past
 * several items, which made the home shelves awkward to browse by touch.
 * `snapToInterval` + `decelerationRate="fast"` + `disableIntervalMomentum`
 * give it the same one-page-at-a-time feel as the banner carousel, while
 * keeping the native scroll (no gesture-handler dependency) and the
 * neighbouring cards peeking in for affordance.
 */
export function SnapShelf({
  children,
  itemWidth,
  gap = 16,
  paddingHorizontal = 20,
  label,
  style,
}: SnapShelfProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={itemWidth + gap}
      snapToAlignment="start"
      disableIntervalMomentum
      nestedScrollEnabled
      accessibilityLabel={label}
      contentContainerStyle={[styles.content, { paddingHorizontal, gap }]}
      style={style}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'flex-start',
  },
});
