import { useCallback, useEffect, useRef } from 'react';
import { runOnJS, useSharedValue } from 'react-native-reanimated';
import { useTabBarVisibility } from '@/providers/tabbar-visibility';

const DIRECTION_THRESHOLD = 12;
/** Below this offset the bar always stays visible (top of lists). */
const TOP_OFFSET = 24;
/** Fire `onEndReached` when the scroll comes within this many px of the bottom. */
const END_REACHED_THRESHOLD = 600;

type ScrollOffsetEvent = {
  contentOffset: { y: number };
  /** Present on native scroll events; optional so any handler shape stays assignable. */
  contentSize?: { height: number };
  layoutMeasurement?: { height: number };
};

interface UseTabBarScrollSyncOptions {
  /**
   * Automatic pagination for lists nested in a ScrollView — a FlatList's own
   * `onEndReached` never fires there. Fires once each time the scroll comes
   * within `END_REACHED_THRESHOLD` px of the bottom, and re-arms as soon as
   * the scroll (or a freshly loaded page) moves away again, so pages chain
   * while the user keeps scrolling. The callback must guard with
   * `hasNextPage && !isFetchingNextPage` (repeat fires while fetching are
   * expected and cheap).
   */
  onEndReached?: () => void;
}

/**
 * Scroll sync for the collapsible tab bar. Pass the returned worklet to the
 * screen's scroll container via `onScrollHandler` (ParallaxScrollView) or
 * inside your own `useAnimatedScrollHandler`:
 *
 *   const { onScrollWorklet } = useTabBarScrollSync();
 *   <ParallaxScrollView onScrollHandler={onScrollWorklet} ...>
 *
 * The bar hides while scrolling down, reappears when scrolling up, and always
 * returns at the top of a list. The whole chain runs on the UI thread — no
 * JS re-renders while scrolling.
 *
 * Optionally accepts `onEndReached` for automatic infinite loading (see
 * `UseTabBarScrollSyncOptions`).
 */
export function useTabBarScrollSync(options?: UseTabBarScrollSyncOptions) {
  const { visible, show, hide } = useTabBarVisibility();
  const lastOffset = useSharedValue(0);
  const endReachedArmed = useSharedValue(true);

  // The worklet must never capture a stale callback (pagination callbacks are
  // recreated whenever the query changes), so it only ever calls this stable
  // bridge, which reads the latest callback from a ref on the JS thread.
  const onEndReachedRef = useRef(options?.onEndReached);
  // Written in an effect (react-hooks/refs forbids render-time writes) —
  // always current before any scroll event can dispatch.
  useEffect(() => {
    onEndReachedRef.current = options?.onEndReached;
  });
  const dispatchEndReached = useCallback(() => {
    onEndReachedRef.current?.();
  }, []);

  const onScrollWorklet = (event: ScrollOffsetEvent) => {
    'worklet';
    const y = event.contentOffset.y;
    const diff = y - lastOffset.value;
    lastOffset.value = y;

    // Auto-pagination — evaluated before the early returns so short content
    // (which can sit "at the bottom" even with y ≈ 0) still triggers.
    const { contentSize, layoutMeasurement } = event;
    if (contentSize && layoutMeasurement) {
      const distanceFromBottom =
        contentSize.height - layoutMeasurement.height - y;
      if (distanceFromBottom < END_REACHED_THRESHOLD) {
        if (endReachedArmed.value) {
          endReachedArmed.value = false;
          runOnJS(dispatchEndReached)();
        }
      } else {
        endReachedArmed.value = true;
      }
    }

    if (y <= TOP_OFFSET) {
      if (visible.value !== 1) show();
      return;
    }
    // Only decisive direction moves flip the bar — jitter stays ignored.
    if (diff > DIRECTION_THRESHOLD && visible.value !== 0) {
      hide();
    } else if (diff < -DIRECTION_THRESHOLD && visible.value !== 1) {
      show();
    }
  };

  return { onScrollWorklet };
}
