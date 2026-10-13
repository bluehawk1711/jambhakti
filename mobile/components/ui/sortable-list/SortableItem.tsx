import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { type FC, type ReactNode, useCallback } from 'react';

import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  type AnimatedRef,
  type SharedValue,
  scrollTo,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { triggerHaptic } from '@/hooks/useHaptics';

import type { Positions } from './types';

type SortableListItemProps = {
  children?: ReactNode;
  itemHeight: number;
  positions: SharedValue<Positions>;
  index: number;
  animatedIndex: SharedValue<number | null>;
  onDragEnd?: (data: Positions) => void;
  backgroundItem?: ReactNode;
  scrollContentOffsetY: SharedValue<number>;
  scrollViewRef: AnimatedRef<Animated.ScrollView>;
  /** Visible height of the list — drives the edge auto-scroll bounds. */
  viewportHeight?: number;
};

/**
 * One draggable row. Long-press (500ms) starts the drag; taps pass through to
 * the row's own press handlers until the pan gesture activates.
 *
 * Ported from enzomanuelmangano/demos `drag-to-sort` with two changes:
 * project haptics (`triggerHaptic` on the JS thread via scheduleOnRN) and an
 * injectable viewport height so the sheet's partial detents auto-scroll at the
 * real edges instead of the window edges.
 */
const SortableItem: FC<SortableListItemProps> = ({
  children,
  itemHeight,
  positions,
  index,
  animatedIndex,
  onDragEnd,
  backgroundItem,
  scrollContentOffsetY,
  scrollViewRef,
  viewportHeight,
}) => {
  const inset = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const containerHeight = viewportHeight ?? windowHeight - inset.top;

  const contextY = useSharedValue(0);
  const translateX = useSharedValue(0);

  const wasLastActiveIndex = useSharedValue(false);

  useAnimatedReaction(
    () => animatedIndex.get(),
    (currentActiveIndex) => {
      // `!== null` — index 0 is a valid dragged index (the demo's truthy check
      // dropped the zIndex bump for the first row).
      if (currentActiveIndex !== null) {
        wasLastActiveIndex.set(currentActiveIndex === index);
      }
    },
  );

  const isGestureActive = useDerivedValue(() => {
    return animatedIndex.get() === index;
  }, [index]);

  // Slot the item animates back to when released: its rank in the sorted
  // positions map, multiplied by the row height. The active item is skipped so
  // it can keep the finger's position mid-drag.
  const getPosition = useCallback(
    (itemIndex: number) => {
      'worklet';
      const itemPosition = positions.get()[itemIndex];
      const indexInOrderedPositions = Object.values(positions.get())
        .sort((a, b) => a - b)
        .indexOf(itemPosition);

      return indexInOrderedPositions * itemHeight;
    },
    [itemHeight, positions],
  );

  // Auto-scroll while dragging near the top/bottom edge of the viewport.
  // Scroll speed scales with the row height (taller rows scroll faster).
  const scrollLogic = useCallback(
    ({ absoluteY }: { absoluteY: number }) => {
      'worklet';
      const lowerBound = 1.5 * itemHeight;
      const upperBound = scrollContentOffsetY.get() + containerHeight;

      const scrollSpeed = itemHeight * 0.1;

      if (absoluteY <= lowerBound) {
        const nextPosition = scrollContentOffsetY.get() - scrollSpeed;
        scrollTo(scrollViewRef, 0, Math.max(nextPosition, 0), false);
      } else if (absoluteY + scrollContentOffsetY.get() >= upperBound) {
        const nextPosition = scrollContentOffsetY.get() + scrollSpeed;
        scrollTo(scrollViewRef, 0, Math.max(nextPosition, 0), false);
      }
    },
    [containerHeight, itemHeight, scrollContentOffsetY, scrollViewRef],
  );

  const prevPositions = useSharedValue<Positions>({});

  const panGesture = Gesture.Pan()
    // 300ms (was 500): half a second felt like "drag doesn't work" — the row
    // has to be held noticeably still before the pan arms. Taps still pass
    // through to the row's press handlers because the gesture needs the hold
    // first.
    .activateAfterLongPress(300)
    .onStart(({ translationX }) => {
      prevPositions.set({ ...positions.get() });

      animatedIndex.set(index);
      // Subtract the current scroll offset so translation math stays in
      // content coordinates while the list auto-scrolls mid-drag.
      contextY.set(positions.get()[index] - scrollContentOffsetY.get());

      translateX.set(translationX);
      scheduleOnRN(triggerHaptic, 'impact-light');
    })
    .onUpdate(({ translationY, translationX, absoluteY }) => {
      translateX.set(translationX);

      const translateY = contextY.get() + translationY;

      // Build the next positions immutably — mutating the object returned by
      // get() modifies a value already shared with the worklet runtime.
      positions.set({
        ...positions.get(),
        [index]: translateY + scrollContentOffsetY.get(),
      });

      scrollLogic({ absoluteY });
    })
    .onFinalize(() => {
      translateX.set(
        withTiming(0, undefined, (isFinished) => {
          const positionsHaveChanged = Object.entries(prevPositions.get()).some(
            ([key, value]) => positions.get()[+key] !== value,
          );

          if (isFinished && onDragEnd && positionsHaveChanged) {
            scheduleOnRN(onDragEnd, positions.get());
          }
        }),
      );
      wasLastActiveIndex.set(true);
      animatedIndex.set(null);
    });

  const top = useDerivedValue(() => {
    if (isGestureActive.get()) return positions.get()[index];

    const nextPosition = getPosition(index);
    positions.set({ ...positions.get(), [index]: nextPosition });

    return withTiming(nextPosition, {
      duration: 200,
    });
  }, [itemHeight, index]);

  const getZIndex = useCallback(() => {
    'worklet';
    if (isGestureActive.get()) return 100;
    // Keep the released item on top until its snap animation finishes so the
    // row does not flicker under its neighbours.
    if (wasLastActiveIndex.get()) return 50;

    return 0;
  }, [isGestureActive, wasLastActiveIndex]);

  const rStyle = useAnimatedStyle(() => {
    const zIndex = getZIndex();

    return {
      top: top.get(),
      transform: [{ translateX: translateX.get() }],
      zIndex,
      borderRadius: withTiming(isGestureActive.get() ? 16 : 0, {
        duration: 200,
      }),
    };
  }, []);

  return (
    <>
      <View
        style={[
          {
            top: index * itemHeight,
            height: itemHeight,
          },
          styles.backgroundItem,
        ]}>
        {backgroundItem}
      </View>
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.item,
            {
              height: itemHeight,
            },
            rStyle,
          ]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </>
  );
};

const styles = StyleSheet.create({
  backgroundItem: {
    alignItems: 'center',
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    zIndex: -50,
  },
  item: {
    left: 0,
    position: 'absolute',
    right: 0,
  },
});

export { SortableItem };
