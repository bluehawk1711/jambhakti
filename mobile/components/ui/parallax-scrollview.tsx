import { View } from '@/components/ui/view';
import { useBottomTabOverflow } from '@/hooks/useBottomTabOverflow';
import { useColor } from '@/hooks/useColor';
import type { PropsWithChildren, ReactElement } from 'react';
import type { RefreshControlProps, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useScrollViewOffset,
} from 'react-native-reanimated';

type Props = PropsWithChildren<{
  headerHeight?: number;
  headerImage: ReactElement;
  refreshControl?: ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** Extra native scroll handler (e.g. useTabBarScrollSync for the tab bar). */
  onScrollHandler?: (event: { contentOffset: { y: number } }) => void;
}>;

export function ParallaxScrollView({
  children,
  headerHeight = 250,
  headerImage,
  refreshControl,
  contentStyle,
  contentContainerStyle,
  onScrollHandler,
}: Props) {
  const backgroundColor = useColor('background');
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollOffset = useScrollViewOffset(scrollRef);
  // Compose the internal parallax tracking with any caller-supplied handler
  // (both run on the UI thread per scroll frame).
  const scrollHandler = useAnimatedScrollHandler((event) => {
    onScrollHandler?.(event);
  });
  const bottom = useBottomTabOverflow();
  const reduceMotion = useReducedMotion();
  const headerAnimatedStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return { transform: [{ translateY: 0 }, { scale: 1 }] };
    }

    return {
      transform: [
        {
          translateY: interpolate(
            scrollOffset.value,
            [-headerHeight, 0, headerHeight],
            [-headerHeight / 2, 0, headerHeight * 0.75]
          ),
        },
        {
          scale: interpolate(
            scrollOffset.value,
            [-headerHeight, 0, headerHeight],
            [2, 1, 1]
          ),
        },
      ],
    };
  });

  return (
    <View style={{ flex: 1 }}>
      <Animated.ScrollView
        ref={scrollRef}
        scrollEventThrottle={16}
        onScroll={scrollHandler}
        scrollIndicatorInsets={{ bottom }}
        contentContainerStyle={[{ paddingBottom: bottom }, contentContainerStyle]}
        refreshControl={refreshControl}
      >
        <Animated.View
          style={[
            {
              backgroundColor,
              overflow: 'hidden',
              height: headerHeight,
            },
            headerAnimatedStyle,
          ]}
        >
          {headerImage}
        </Animated.View>
        <View
          style={[
            {
              flex: 1,
              padding: 32,
              gap: 16,
              overflow: 'hidden',
              backgroundColor,
            },
            contentStyle,
          ]}
        >
          {children}
        </View>
      </Animated.ScrollView>
    </View>
  );
}
