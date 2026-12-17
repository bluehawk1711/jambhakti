import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Pressable,
  StyleSheet,
  View,
  ViewStyle,
  useWindowDimensions,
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
  useReducedMotion,
} from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { RADIUS } from '@/theme/globals';

const AnimatedExpoImage = Animated.createAnimatedComponent(Image);

type ParallaxCarouselItemInfo<T> = {
  item: T;
  index: number;
  /** Live horizontal scroll offset — drives the inner-image parallax. */
  offsetX: SharedValue<number>;
  itemWidth: number;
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
  const reducedMotion = useReducedMotion();
  const scaleStyle = useAnimatedStyle(() => {
    // Distance from centre in page units: 0 = active, 1 = one page away.
    const distance = Math.abs(offsetX.value - index * itemWidth) / itemWidth;
    return {
      opacity: reducedMotion ? 1 : interpolate(distance, [0, 1], [1, 0.7], Extrapolation.CLAMP),
      transform: [
        {
          scale: interpolate(distance, [0, 1], [1, inactiveScale], Extrapolation.CLAMP),
        },
      ],
    };
  });

  return (
    <Animated.View style={[styles.cell, { height, width: itemWidth }, scaleStyle]}>
      {onPress ? (
        <Pressable
          style={styles.cellInner}
          onPress={onPress}
          // Give the horizontal list time to claim swipe gestures before the
          // card press activates, especially inside Home's vertical scroll.
          unstable_pressDelay={120}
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

function PageIndicator({ index, active, offsetX, itemWidth, color, onPress, label }: {
  index: number;
  active: boolean;
  offsetX: SharedValue<number>;
  itemWidth: number;
  color: string;
  onPress: () => void;
  label: string;
}) {
  const reducedMotion = useReducedMotion();
  const animatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: active ? 1 : 0.3, transform: [{ scaleX: active ? 2.5 : 1 }] };
    const distance = Math.abs(offsetX.value / itemWidth - index);
    return {
      opacity: interpolate(distance, [0, 1], [1, 0.3], Extrapolation.CLAMP),
      transform: [{ scaleX: interpolate(distance, [0, 1], [2.5, 1], Extrapolation.CLAMP) }],
    };
  });
  return (
    <Pressable onPress={onPress} style={styles.indicatorTap} accessibilityRole="button"
      accessibilityLabel={label} accessibilityState={{ selected: active }}>
      <Animated.View style={[styles.indicator, { backgroundColor: color }, animatedStyle]} />
    </Pressable>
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
  const { width: windowWidth } = useWindowDimensions();
  const [viewportWidth, setViewportWidth] = useState(0);
  const reducedMotion = useReducedMotion();
  const [isFocused, setIsFocused] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const listRef = useRef<Animated.FlatList<T> | null>(null);
  const offsetX = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const activePage = useSharedValue(0);

  const itemWidth = viewportWidth || windowWidth;

  useFocusEffect(useCallback(() => {
    setIsFocused(true);
    return () => setIsFocused(false);
  }, []));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      offsetX.value = event.contentOffset.x;
      const index = Math.round(offsetX.value / itemWidth);
      const clamped = Math.max(0, Math.min(index, data.length - 1));
      if (activePage.value !== clamped) {
        activePage.value = clamped;
        runOnJS(setActiveIndex)(clamped);
      }
    },
    onBeginDrag: () => {
      isDragging.value = true;
    },
    onEndDrag: () => {
      isDragging.value = false;
    },
    onMomentumBegin: () => { isDragging.value = true; },
    onMomentumEnd: () => { isDragging.value = false; },
  });

  const scrollToIndex = useCallback((index: number) => {
    listRef.current?.scrollToOffset({
      offset: index * itemWidth,
      animated: !reducedMotion,
    });
  }, [itemWidth, reducedMotion]);

  // Autoplay: advance every interval, pausing while the user is dragging.
  // Keyed on activeIndex so each tick targets the fresh position.
  useEffect(() => {
    if (!autoPlay || !appActive || !isFocused || reducedMotion || data.length < 2) return undefined;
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
  }, [autoPlay, autoPlayInterval, activeIndex, data.length, loop, appActive, isFocused, reducedMotion, isDragging, scrollToIndex]);

  const renderEntry = ({ item, index }: { item: T; index: number }) => (
    <CarouselCell
      index={index}
      offsetX={offsetX}
      itemWidth={itemWidth}
      height={height}
      inactiveScale={reducedMotion ? 1 : inactiveScale}
      onPress={onItemPress ? () => onItemPress(item, index) : undefined}
    >
      {renderItem({ item, index, offsetX, itemWidth })}
    </CarouselCell>
  );

  return (
    <View style={style} onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}>
      <Animated.FlatList
        ref={listRef}
        data={data}
        keyExtractor={keyExtractor}
        renderItem={renderEntry}
        horizontal
        extraData={itemWidth}
        pagingEnabled
        disableIntervalMomentum
        directionalLockEnabled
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
              <PageIndicator
                key={index}
                onPress={() => scrollToIndex(index)}
                index={index}
                active={active}
                offsetX={offsetX}
                itemWidth={itemWidth}
                color={primary}
                label={
                  indicatorLabel ? indicatorLabel(index) : `Go to slide ${index + 1}`
                }
              />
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
  pageWidth,
  style,
}: {
  offsetX: SharedValue<number>;
  index: number;
  uri?: string;
  pageWidth?: number;
  style?: ViewStyle;
}) {
  const card = useColor('card');
  const { width } = useWindowDimensions();
  const itemWidth = pageWidth ?? width;
  const reducedMotion = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          offsetX.value,
          [(index - 1) * itemWidth, index * itemWidth, (index + 1) * itemWidth],
          // Amplitude stays inside the 15% overscan so no edge ever shows.
          reducedMotion ? [0, 0, 0] : [-itemWidth * 0.1, 0, itemWidth * 0.1],
          Extrapolation.CLAMP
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
    paddingHorizontal: 20,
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
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
    marginTop: 6,
  },
  indicatorTap: {
    width: 18,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: {
    width: 5,
    height: 5,
    borderRadius: RADIUS.pill,
  },
});
