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
  /** Autoplay wraps back to the first card at the end. */
  loop?: boolean;
  style?: ViewStyle;
};

/**
 * Parallax carousel adapted from arunabhverma/expo-parallax-carousel: a
 * paging horizontal FlatList whose card images translate sideways inside a
 * clipped, rounded card as you swipe — the classic cover-flow parallax.
 *
 * Adapted for this project: theme tokens, timing curves only (no springs),
 * typed generics, press handling, dot indicators and an optional autoplay
 * loop that pauses while the user drags.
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
  loop = true,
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

  const renderEntry = ({ item, index }: { item: T; index: number }) => {
    const content = renderItem({ item, index, offsetX });
    if (!onItemPress) {
      return <View style={[styles.cell, { height }]}>{content}</View>;
    }
    return (
      <Pressable
        style={[styles.cell, { height }]}
        onPress={() => onItemPress(item, index)}
        accessibilityRole="button"
      >
        {content}
      </Pressable>
    );
  };

  return (
    <View style={style}>
      <Animated.FlatList
        ref={listRef}
        data={data}
        keyExtractor={keyExtractor}
        renderItem={renderEntry}
        horizontal
        pagingEnabled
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
        <View style={styles.indicators} pointerEvents="none">
          {data.map((_, index) => (
            <View
              key={index}
              style={[
                styles.indicator,
                index === activeIndex && { backgroundColor: primary, opacity: 1 },
              ]}
            />
          ))}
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
  indicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(128,128,128,0.55)',
  },
});
