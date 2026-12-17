import React from 'react';
import {
  StyleProp,
  StyleSheet,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Extrapolation, interpolate, type SharedValue, useAnimatedScrollHandler,
  useAnimatedStyle, useReducedMotion, useSharedValue,
} from 'react-native-reanimated';

interface SnapShelfProps {
  children: React.ReactNode;
  /** Width of one card — the shelf pages card-by-card. */
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  /** Accessibility label for the rail itself. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

function ShelfItem({ children, index, itemWidth, gap, viewportWidth, offsetX }: {
  children: React.ReactNode;
  index: number;
  itemWidth: number;
  gap: number;
  viewportWidth: number;
  offsetX: SharedValue<number>;
}) {
  const reducedMotion = useReducedMotion();
  const animatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    const left = index * (itemWidth + gap) - offsetX.value;
    const range = [-itemWidth, 0, Math.max(1, viewportWidth - itemWidth), viewportWidth];
    return {
      opacity: interpolate(left, range, [0.65, 1, 1, 0.65], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(left, range, [0.94, 1, 1, 0.94], Extrapolation.CLAMP) }],
    };
  });
  return <Animated.View style={[{ width: itemWidth }, animatedStyle]}>{children}</Animated.View>;
}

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
  const { width } = useWindowDimensions();
  const [viewportWidth, setViewportWidth] = React.useState(width);
  const offsetX = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    offsetX.value = event.contentOffset.x;
  });
  return (
    <Animated.ScrollView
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
      onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
      onScroll={scrollHandler}
      scrollEventThrottle={16}
    >
      {React.Children.toArray(children).map((child, index) => (
        <ShelfItem key={React.isValidElement(child) ? child.key : index}
          index={index} itemWidth={itemWidth} gap={gap}
          viewportWidth={Math.max(itemWidth + 1, viewportWidth - paddingHorizontal * 2)} offsetX={offsetX}>
          {child}
        </ShelfItem>
      ))}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'flex-start',
  },
});
