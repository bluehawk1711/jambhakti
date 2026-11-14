import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Pressable,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useColor } from '@/hooks/useColor';
import { RADIUS } from '@/theme/globals';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const AnimatedExpoImage = Animated.createAnimatedComponent(Image);

type ParallaxCarouselItemInfo<T> = {
  item: T;
  index: number;
  /** Live horizontal scroll offset — drives the inner-image parallax. */
  offsetX: SharedValue<number>;
};

type ParallaxCarouselProps<T> = {
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  renderItem: (info: ParallaxCarouselItemInfo<T>) => React.ReactNode;
  onItemPress?: (item: T, index: number) => void;
  /** Card height in points. */
  height?: number;
  autoPlay?: boolean;
  autoPlayInterval?: number;
  showIndicators?: boolean;
  /** Accessibility label for a page dot, e.g. (i) => `Go to slide ${i + 1}`. */
  indicatorLabel?: (index: number) => string;
  /** Autoplay wraps back to the first card at the end. */
  loop?: boolean;
  /**
   * Off-centre cards rest at this scale and grow to 1 as they reach the
   * viewport centre (1 = disabled). ~0.94 gives a subtle depth read on the
   * paging transition without moving layout.
   */
  inactiveScale?: number;
  style?: ViewStyle;
};

/**
 * One paged cell. Hooks need a component boundary (render callbacks are
 * plain functions), so the off-centre depth scale lives here: the cell
 * shrinks to `inactiveScale` one page away from centre and grows back to 1
 * as it slides into the viewport — the movement is a transform, so paging
 * layout and hit-testing stay put.
 */
function CarouselCell({
  index,
  offsetX,
  itemWidth,
  height,
  inactiveScale,
  onPress,
  children,
}: {
  index: number;
  offsetX: SharedValue<number>;
  itemWidth: number;
  height: number;
  inactiveScale: number;
  onPress?: () => void;
  children: React.ReactNode;
}) {
  const scaleStyle = useAnimatedStyle(() => {
    // Distance from centre in page units: 0 = active, 1 = one page away.
    const distance = Math.abs(offsetX.value - index * itemWidth) / itemWidth;
    return {
      transform: [
        {
          scale: interpolate(distance, [0, 1], [1, inactiveScale], Extrapolation.CLAMP),
        },
      ],
    };
  });

  return (
    <Animated.View style={[styles.cell, { height }, scaleStyle]}>
      {onPress ? (
        <Pressable
          style={styles.cellInner}
          onPress={onPress}
          accessibilityRole="button"
        >
          {children}
        </Pressable>
      ) : (
        children
      )}
    </Animated.View>
  );
}

/**
 * Parallax carousel adapted from arunabhverma/expo-parallax-carousel: a
 * paging horizontal FlatList whose card images translate sideways inside a
 * clipped, rounded card as you swipe — the classic cover-flow parallax.
 *
 * Adapted for this project: theme tokens, timing curves only (no springs),
 * typed generics, press handling, dot indicators, an optional autoplay
 * loop that pauses while the user drags, and an opt-in depth scale that
 * keeps off-centre cards slightly smaller until they reach the middle.
 */
export function ParallaxCarousel<T>({
  data,
  keyExtractor,
  renderItem,
  onItemPress,
  height = 190,
  autoPlay = false,
  autoPlayInterval = 4500,
  showIndicators = true,
  indicatorLabel,
  loop = true,
  inactiveScale = 1,
  style,
}: ParallaxCarouselProps<T>) {
  const primary = useColor('primary');

  const listRef = useRef<Animated.FlatList<T> | null>(null);
  const offsetX = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const itemWidth = SCREEN_WIDTH;

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      offsetX.value = event.contentOffset.x;
      const index = Math.round(offsetX.value / itemWidth);
      const clamped = Math.max(0, Math.min(index, data.length - 1));
      runOnJS(setActiveIndex)(clamped);
    },
    onBeginDrag: () => {
      isDragging.value = true;
    },
    onEndDrag: () => {
      isDragging.value = false;
    },
  });

  const scrollToIndex = (index: number) => {
    listRef.current?.scrollToOffset({
      offset: index * itemWidth,
      animated: true,
    });
  };

  // Autoplay: advance every interval, pausing while the user is dragging.
  // Keyed on activeIndex so each tick targets the fresh position.
  useEffect(() => {
    if (!autoPlay || data.length < 2) return undefined;
    const interval = setInterval(() => {
      if (isDragging.value) return;
      const next = activeIndex + 1;
      if (next >= data.length) {
        if (loop) scrollToIndex(0);
        return;
      }
      scrollToIndex(next);
    }, autoPlayInterval);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, autoPlayInterval, activeIndex, data.length, loop]);

  const renderEntry = ({ item, index }: { item: T; index: number }) => (
    <CarouselCell
      index={index}
      offsetX={offsetX}
      itemWidth={itemWidth}
      height={height}
      inactiveScale={inactiveScale}
      onPress={onItemPress ? () => onItemPress(item, index) : undefined}
    >
      {renderItem({ item, index, offsetX })}
    </CarouselCell>
  );

  return (
    <View style={style}>
      <Animated.FlatList
        ref={listRef}
        data={data}
        keyExtractor={keyExtractor}
        renderItem={renderEntry}
        horizontal
        pagingEnabled
        decelerationRate="fast"
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        getItemLayout={(_, index) => ({
          length: itemWidth,
          offset: itemWidth * index,
          index,
        })}
      />
      {showIndicators && data.length > 1 ? (
        <View style={styles.indicators}>
          {data.map((_, index) => {
            const active = index === activeIndex;
            return (
              <Pressable
                key={index}
                onPress={() => scrollToIndex(index)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={
                  indicatorLabel ? indicatorLabel(index) : `Go to slide ${index + 1}`
                }
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.indicatorTap,
                  pressed && { opacity: 0.6 },
                ]}
              >
                <View
                  style={[
                    styles.indicator,
                    active && { backgroundColor: primary, opacity: 1 },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Inner parallax image for a carousel card: the image is wider than its
 * clipped frame (percentage overscan) and translates opposite to the swipe,
 * so the art "looks around" inside the card. The frame's size comes from the
 * `style` prop; pass explicit width/height.
 */
export function ParallaxCarouselImage({
  offsetX,
  index,
  uri,
  style,
}: {
  offsetX: SharedValue<number>;
  index: number;
  uri?: string;
  style?: ViewStyle;
}) {
  const card = useColor('card');

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          offsetX.value,
          [(index - 1) * SCREEN_WIDTH, index * SCREEN_WIDTH, (index + 1) * SCREEN_WIDTH],
          // Amplitude stays inside the 15% overscan so no edge ever shows.
          [-SCREEN_WIDTH * 0.1, 0, SCREEN_WIDTH * 0.1]
        ),
      },
    ],
  }));

  return (
    <View style={[styles.clip, style, !uri && { backgroundColor: card }]}>
      {uri ? (
        <AnimatedExpoImage
          source={{ uri }}
          cachePolicy="memory-disk"
          transition={250}
          contentFit="cover"
          style={[
            StyleSheet.absoluteFill,
            { width: '130%', left: '-15%' },
            animatedStyle,
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    width: SCREEN_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clip: {
    overflow: 'hidden',
    borderRadius: RADIUS.xl,
    backgroundColor: 'rgba(128,128,128,0.12)',
  },
  indicators: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  indicatorTap: {
    // 6px dots remain the visual; padding + hitSlop give a ~26px target.
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  indicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(128,128,128,0.55)',
  },
});
