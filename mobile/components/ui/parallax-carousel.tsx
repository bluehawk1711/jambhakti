
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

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

// Pagination configuration
const DOT_SIZE = 6;
const DOT_SPACING = 16;
const VISIBLE_DOTS = 5;
const PAGINATION_WIDTH = DOT_SPACING * VISIBLE_DOTS;
const PAGINATION_HEIGHT = 28;

type ParallaxCarouselItemInfo<T> = {
  item: T;
  index: number;
  offsetX: SharedValue<number>;
  itemWidth: number;
};

type ParallaxCarouselProps<T> = {
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  renderItem: (
    info: ParallaxCarouselItemInfo<T>,
  ) => React.ReactNode;
  onItemPress?: (item: T, index: number) => void;
  height?: number;
  autoPlay?: boolean;
  autoPlayInterval?: number;
  showIndicators?: boolean;
  indicatorLabel?: (index: number) => string;
  loop?: boolean;
  inactiveScale?: number;
  style?: ViewStyle;
};

// --------------------------------------------------
// Carousel Cell
// --------------------------------------------------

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
    const distance =
      Math.abs(offsetX.value - index * itemWidth) /
      itemWidth;

    return {
      opacity: reducedMotion
        ? 1
        : interpolate(
          distance,
          [0, 1],
          [1, 0.7],
          Extrapolation.CLAMP,
        ),

      transform: [
        {
          scale: reducedMotion
            ? 1
            : interpolate(
              distance,
              [0, 1],
              [1, inactiveScale],
              Extrapolation.CLAMP,
            ),
        },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.cell,
        {
          height,
          width: itemWidth,
        },
        scaleStyle,
      ]}
    >
      {onPress ? (
        <Pressable
          style={styles.cellInner}
          onPress={onPress}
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

// --------------------------------------------------
// Individual Pagination Dot
// --------------------------------------------------

function PageIndicator({
  index,
  active,
  offsetX,
  itemWidth,
  total,
  color,
  onPress,
  label,
}: {
  index: number;
  active: boolean;
  offsetX: SharedValue<number>;
  itemWidth: number;
  total: number;
  color: string;
  onPress: () => void;
  label: string;
}) {
  const reducedMotion = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => {
    const rawProgress = offsetX.value / itemWidth;

    const clampedProgress = Math.max(
      0,
      Math.min(rawProgress, total - 1),
    );

    const progress = reducedMotion
      ? Math.round(clampedProgress)
      : clampedProgress;

    const distance = Math.abs(progress - index);

    return {
      opacity: interpolate(
        distance,
        [0, 1, 2, 2.5],
        [1, 0.45, 0.25, 0],
        Extrapolation.CLAMP,
      ),

      transform: [
        {
          scale: interpolate(
            distance,
            [0, 1, 2, 2.5],
            [1.65, 1, 0.65, 0.4],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });

  return (
    <Pressable
      onPress={onPress}
      style={styles.indicatorTap}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        selected: active,
      }}
    >
      <Animated.View
        style={[
          styles.indicator,
          {
            backgroundColor: color,
          },
          animatedStyle,
        ]}
      />
    </Pressable>
  );
}

// --------------------------------------------------
// Center-Focused Pagination
// --------------------------------------------------

function CarouselPagination({
  count,
  activeIndex,
  offsetX,
  itemWidth,
  color,
  onPagePress,
  indicatorLabel,
}: {
  count: number;
  activeIndex: number;
  offsetX: SharedValue<number>;
  itemWidth: number;
  color: string;
  onPagePress: (index: number) => void;
  indicatorLabel?: (index: number) => string;
}) {
  const reducedMotion = useReducedMotion();

  const trackStyle = useAnimatedStyle(() => {
    const rawProgress = offsetX.value / itemWidth;

    const clampedProgress = Math.max(
      0,
      Math.min(rawProgress, count - 1),
    );

    const progress = reducedMotion
      ? Math.round(clampedProgress)
      : clampedProgress;

    return {
      transform: [
        {
          translateX: -progress * DOT_SPACING,
        },
      ],
    };
  });

  if (count <= 1) {
    return null;
  }

  return (
    <View style={styles.indicators}>
      <Animated.View
        style={[
          styles.indicatorTrack,
          {
            width: count * DOT_SPACING,
          },
          trackStyle,
        ]}
      >
        {Array.from({ length: count }, (_, index) => (
          <PageIndicator
            key={index}
            index={index}
            active={index === activeIndex}
            offsetX={offsetX}
            itemWidth={itemWidth}
            total={count}
            color={color}
            onPress={() => onPagePress(index)}
            label={
              indicatorLabel
                ? indicatorLabel(index)
                : `Go to slide ${index + 1}`
            }
          />
        ))}
      </Animated.View>
    </View>
  );
}

// --------------------------------------------------
// Main Parallax Carousel
// --------------------------------------------------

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

  const [appActive, setAppActive] = useState(
    AppState.currentState === 'active',
  );

  const listRef = useRef<Animated.FlatList<T> | null>(
    null,
  );

  const offsetX = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const activePage = useSharedValue(0);

  const [activeIndex, setActiveIndex] = useState(0);

  const itemWidth = Math.max(
    1,
    viewportWidth || windowWidth,
  );

  // Pause autoplay when the screen loses focus.

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);

      return () => {
        setIsFocused(false);
      };
    }, []),
  );

  // Pause autoplay when the app enters the background.

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (state) => {
        setAppActive(state === 'active');
      },
    );

    return () => subscription.remove();
  }, []);

  // Track the carousel's live scroll position.

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      offsetX.value = event.contentOffset.x;

      const index = Math.round(
        offsetX.value / itemWidth,
      );

      const clamped = Math.max(
        0,
        Math.min(index, data.length - 1),
      );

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

    onMomentumBegin: () => {
      isDragging.value = true;
    },

    onMomentumEnd: () => {
      isDragging.value = false;
    },
  });

  // Navigate to a specific carousel page.

  const scrollToIndex = useCallback(
    (index: number) => {
      if (data.length === 0) return;

      const clamped = Math.max(
        0,
        Math.min(index, data.length - 1),
      );

      listRef.current?.scrollToOffset({
        offset: clamped * itemWidth,
        animated: !reducedMotion,
      });
    },
    [itemWidth, reducedMotion, data.length],
  );

  // Keep the active page valid when data changes.

  useEffect(() => {
    const lastIndex = Math.max(0, data.length - 1);

    if (activeIndex > lastIndex) {
      setActiveIndex(lastIndex);
      activePage.value = lastIndex;
      offsetX.value = lastIndex * itemWidth;

      listRef.current?.scrollToOffset({
        offset: lastIndex * itemWidth,
        animated: false,
      });
    }
  }, [
    data.length,
    activeIndex,
    activePage,
    offsetX,
    itemWidth,
  ]);

  // Autoplay

  useEffect(() => {
    if (
      !autoPlay ||
      !appActive ||
      !isFocused ||
      reducedMotion ||
      data.length < 2
    ) {
      return;
    }

    const interval = setInterval(() => {
      if (isDragging.value) return;

      const next = activeIndex + 1;

      if (next >= data.length) {
        if (loop) {
          scrollToIndex(0);
        }

        return;
      }

      scrollToIndex(next);
    }, autoPlayInterval);

    return () => clearInterval(interval);
  }, [
    autoPlay,
    autoPlayInterval,
    activeIndex,
    data.length,
    loop,
    appActive,
    isFocused,
    reducedMotion,
    isDragging,
    scrollToIndex,
  ]);

  // Render carousel cards.

  const renderEntry = ({
    item,
    index,
  }: {
    item: T;
    index: number;
  }) => (
    <CarouselCell
      index={index}
      offsetX={offsetX}
      itemWidth={itemWidth}
      height={height}
      inactiveScale={
        reducedMotion ? 1 : inactiveScale
      }
      onPress={
        onItemPress
          ? () => onItemPress(item, index)
          : undefined
      }
    >
      {renderItem({
        item,
        index,
        offsetX,
        itemWidth,
      })}
    </CarouselCell>
  );

  return (
    <View
      style={style}
      onLayout={(event) => {
        setViewportWidth(
          event.nativeEvent.layout.width,
        );
      }}
    >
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
        <CarouselPagination
          count={data.length}
          activeIndex={activeIndex}
          offsetX={offsetX}
          itemWidth={itemWidth}
          color={primary}
          onPagePress={scrollToIndex}
          indicatorLabel={indicatorLabel}
        />
      ) : null}
    </View>
  );
}

// --------------------------------------------------
// Parallax Carousel Image
// --------------------------------------------------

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
          [
            (index - 1) * itemWidth,
            index * itemWidth,
            (index + 1) * itemWidth,
          ],
          reducedMotion
            ? [0, 0, 0]
            : [
              -itemWidth * 0.1,
              0,
              itemWidth * 0.1,
            ],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  return (
    <View
      style={[
        styles.clip,
        style,
        !uri && {
          backgroundColor: card,
        },
      ]}
    >
      {uri ? (
        <AnimatedExpoImage
          source={{ uri }}
          cachePolicy="memory-disk"
          transition={250}
          contentFit="cover"
          style={[
            StyleSheet.absoluteFill,
            {
              width: '130%',
              left: '-15%',
            },
            animatedStyle,
          ]}
        />
      ) : null}
    </View>
  );
}

// --------------------------------------------------
// Styles
// --------------------------------------------------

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
    width: PAGINATION_WIDTH,
    height: PAGINATION_HEIGHT,
    overflow: 'hidden',
    justifyContent: 'center',
    marginTop: 6,
  },

  indicatorTrack: {
    position: 'absolute',
    left: (PAGINATION_WIDTH - DOT_SPACING) / 2,
    height: PAGINATION_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
  },

  indicatorTap: {
    width: DOT_SPACING,
    height: PAGINATION_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },

  indicator: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
  },
});
