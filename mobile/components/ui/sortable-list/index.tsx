import { useCallback } from 'react';
import { View } from 'react-native';

import Animated, {
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SortableItem } from './SortableItem';

import type { Positions } from './types';
import type { ReactNode } from 'react';
import type { ScrollViewProps } from 'react-native';

type SortableListProps<T> = {
  listItemHeight: number;
  data: T[];
  renderItem?: (_: { item: T; index: number }) => ReactNode;
  onAnimatedIndexChange?: (index: number | null) => void;
  onDragEnd?: (positions: Positions) => void;
  backgroundItem?: ReactNode;
  /** Extra trailing space after the drag headroom (sheet safe-area clearance). */
  bottomPadding?: number;
  /** Visible list height for edge auto-scroll; defaults to window height. */
  viewportHeight?: number;
} & ScrollViewProps;

/**
 * Long-press-to-sort list: rows are absolutely positioned from a shared
 * `positions` map and animate back into rank order on release.
 * Ported from enzomanuelmangano/demos `drag-to-sort`.
 *
 * Unlike the demo, content height comes from an explicit spacer view (the
 * absolutely positioned rows contribute nothing), so trailing padding behaves
 * predictably: `listItemHeight * 2` of drag headroom plus `bottomPadding`.
 */
function SortableList<T>({
  renderItem: renderItemProp,
  data,
  listItemHeight,
  onAnimatedIndexChange,
  onDragEnd,
  backgroundItem,
  bottomPadding = 0,
  viewportHeight,
  ...rest
}: SortableListProps<T>) {
  const scrollContentOffsetY = useSharedValue(0);
  const scrollView = useAnimatedRef<Animated.ScrollView>();

  const initialPositions = new Array(data?.length)
    .fill(0)
    .map((_, index) => index * listItemHeight)
    .reduce(
      (acc, curr, index) => {
        acc[index] = curr;
        return acc;
      },
      {} as Positions,
    );

  const positions = useSharedValue<Positions>(initialPositions);

  const animatedIndex = useSharedValue<number | null>(null);

  const onScroll = useAnimatedScrollHandler({
    onScroll: ({ contentOffset: { y } }) => {
      scrollContentOffsetY.set(y);
    },
  });

  useAnimatedReaction(
    () => animatedIndex.get(),
    (currentIndex) => {
      if (onAnimatedIndexChange) scheduleOnRN(onAnimatedIndexChange, currentIndex);
    },
  );

  const renderItem = useCallback(
    (params: { item: T; index: number }) => {
      return (
        <SortableItem
          itemHeight={listItemHeight}
          positions={positions}
          index={params.index}
          animatedIndex={animatedIndex}
          onDragEnd={onDragEnd}
          backgroundItem={backgroundItem}
          scrollViewRef={scrollView}
          scrollContentOffsetY={scrollContentOffsetY}
          viewportHeight={viewportHeight}
          key={params.index}>
          {renderItemProp?.(params)}
        </SortableItem>
      );
    },
    [
      animatedIndex,
      backgroundItem,
      listItemHeight,
      onDragEnd,
      positions,
      renderItemProp,
      scrollContentOffsetY,
      scrollView,
      viewportHeight,
    ],
  );

  return (
    <Animated.ScrollView
      {...rest}
      onScroll={onScroll}
      ref={scrollView}
      contentContainerStyle={[
        rest.contentContainerStyle,
        {
          paddingBottom: listItemHeight * 2 + bottomPadding,
        },
      ]}>
      {/* Spacer: the absolute rows don't contribute to content height. */}
      <View
        pointerEvents="none"
        style={{ height: listItemHeight * data.length }}
      />
      {data.map((item, index) =>
        renderItem({
          item,
          index,
        }),
      )}
    </Animated.ScrollView>
  );
}

export { SortableList };
