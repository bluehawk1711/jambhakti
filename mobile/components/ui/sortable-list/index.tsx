import { View, type ScrollViewProps } from 'react-native';
import Animated, {
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';
import { useEffect, type ReactNode } from 'react';

import { SortableItem, type ActiveDrag } from './SortableItem';
import type { Positions } from './types';

interface SortableListProps<T> extends ScrollViewProps {
  listItemHeight: number;
  data: T[];
  renderItem: (params: { item: T; index: number }) => ReactNode;
  onDragEnd?: (positions: Positions) => void;
  backgroundItem?: ReactNode;
  bottomPadding?: number;
  viewportHeight?: number;
  disabled?: boolean;
}

export function SortableList<T>({
  renderItem,
  data,
  listItemHeight,
  onDragEnd,
  backgroundItem,
  bottomPadding = 0,
  viewportHeight,
  disabled = false,
  contentContainerStyle,
  ...rest
}: SortableListProps<T>) {
  const scrollOffset = useSharedValue(0);
  const drag = useSharedValue<ActiveDrag | null>(null);
  const scrollView = useAnimatedRef<Animated.ScrollView>();
  const contentHeight = listItemHeight * data.length;
  const trailingSpace = listItemHeight * 2 + bottomPadding;
  useEffect(() => {
    drag.set(null);
  }, [data, drag]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: ({ contentOffset }) => scrollOffset.set(contentOffset.y),
  });

  useFrameCallback(({ timeSincePreviousFrame }) => {
    const active = drag.get();
    if (!active || !timeSincePreviousFrame) return;
    const y = active.fingerY - active.viewportTop;
    const edge = Math.min(listItemHeight * 0.75, active.viewportHeight / 3);
    if (edge <= 0) return;
    const strength = y < edge
      ? Math.max(-1, (y - edge) / edge)
      : Math.max(0, Math.min(1, (y - (active.viewportHeight - edge)) / edge));
    if (strength === 0) return;

    const offset = scrollOffset.get();
    const maxOffset = Math.max(0, contentHeight + trailingSpace - active.viewportHeight);
    const next = Math.max(0, Math.min(maxOffset, offset + strength * timeSincePreviousFrame * 0.55));
    if (Math.abs(next - offset) >= 0.5) scrollTo(scrollView, 0, next, false);
  });

  return (
    <Animated.ScrollView
      {...rest}
      ref={scrollView}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={[contentContainerStyle, { paddingBottom: trailingSpace }]}
    >
      <View style={{ height: contentHeight }}>
        {data.map((item, index) => (
          <SortableItem
            key={index}
            index={index}
            count={data.length}
            itemHeight={listItemHeight}
            disabled={disabled}
            drag={drag}
            scrollOffset={scrollOffset}
            scrollView={scrollView}
            onDragEnd={onDragEnd}
            backgroundItem={backgroundItem}
            viewportHeight={viewportHeight}
          >
            {renderItem({ item, index })}
          </SortableItem>
        ))}
      </View>
    </Animated.ScrollView>
  );
}
