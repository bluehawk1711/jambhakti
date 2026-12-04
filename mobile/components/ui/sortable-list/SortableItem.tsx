import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  measure,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';
import { scheduleOnRN } from 'react-native-worklets';
import type { ReactNode } from 'react';

import { triggerHaptic } from '@/hooks/useHaptics';

import type { Positions } from './types';

export interface ActiveDrag {
  index: number;
  startY: number;
  fingerY: number;
  startScroll: number;
  viewportTop: number;
  viewportHeight: number;
}

interface SortableItemProps {
  children?: ReactNode;
  itemHeight: number;
  index: number;
  count: number;
  disabled: boolean;
  drag: SharedValue<ActiveDrag | null>;
  scrollOffset: SharedValue<number>;
  scrollView: AnimatedRef<Animated.ScrollView>;
  onDragEnd?: (positions: Positions) => void;
  backgroundItem?: ReactNode;
  viewportHeight?: number;
}

function dragTop(drag: ActiveDrag, scrollOffset: number, itemHeight: number) {
  'worklet';
  return drag.index * itemHeight + drag.fingerY - drag.startY + scrollOffset - drag.startScroll;
}

function dragTarget(top: number, itemHeight: number, count: number) {
  'worklet';
  return Math.max(0, Math.min(count - 1, Math.round(top / itemHeight)));
}

function shiftedIndex(index: number, from: number, to: number) {
  'worklet';
  if (index === from) return to;
  if (from < index && index <= to) return index - 1;
  if (to <= index && index < from) return index + 1;
  return index;
}

export function SortableItem({
  children, itemHeight, index, count, disabled, drag, scrollOffset, scrollView,
  onDragEnd, backgroundItem, viewportHeight,
}: SortableItemProps) {
  const gesture = Gesture.Pan()
    .enabled(!disabled)
    .activateAfterLongPress(300)
    .onStart(({ absoluteY }) => {
      if (drag.get()) return;
      const viewport = measure(scrollView);
      if (!viewport) return;
      drag.set({
        index,
        startY: absoluteY,
        fingerY: absoluteY,
        startScroll: scrollOffset.get(),
        viewportTop: viewport.pageY,
        viewportHeight: Math.min(viewport.height, viewportHeight ?? viewport.height),
      });
      scheduleOnRN(triggerHaptic, 'impact-light');
    })
    .onUpdate(({ absoluteY }) => {
      const active = drag.get();
      if (active?.index === index) drag.set({ ...active, fingerY: absoluteY });
    })
    .onEnd(({ absoluteY }, success) => {
      const active = drag.get();
      if (!success || active?.index !== index || !onDragEnd) return;
      const top = dragTop({ ...active, fingerY: absoluteY }, scrollOffset.get(), itemHeight);
      const target = dragTarget(top, itemHeight, count);
      if (target === index) return;

      const positions: Positions = {};
      for (let i = 0; i < count; i++) {
        positions[i] = shiftedIndex(i, index, target) * itemHeight;
      }
      scheduleOnRN(onDragEnd, positions);
    })
    .onFinalize(() => {
      if (drag.get()?.index === index) drag.set(null);
    });

  const offset = useDerivedValue(() => {
    const active = drag.get();
    if (!active) return 0;
    const top = dragTop(active, scrollOffset.get(), itemHeight);
    if (active.index === index) return top - index * itemHeight;
    const target = dragTarget(top, itemHeight, count);
    return withTiming((shiftedIndex(index, active.index, target) - index) * itemHeight, {
      duration: 160,
    });
  });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.get() }],
    zIndex: drag.get()?.index === index ? 100 : 0,
  }));

  const slot = { top: index * itemHeight, height: itemHeight };
  return (
    <>
      <View pointerEvents="none" style={[styles.slot, styles.background, slot]}>{backgroundItem}</View>
      <GestureDetector gesture={gesture}>
        <Animated.View style={[styles.slot, slot, animatedStyle]}>{children}</Animated.View>
      </GestureDetector>
    </>
  );
}

const styles = StyleSheet.create({
  background: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: -1,
  },
  slot: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
});
